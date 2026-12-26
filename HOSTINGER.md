# Launching on Hostinger

The website runs on Hostinger as one Express Node.js app: `dist-server/server.mjs` serves the pages, the admin panel and the API. Production uses Hostinger MySQL when its connection variables are configured; local development uses SQLite. Photos remain ordinary files in the app's persistent data folder.

You need a Hostinger plan with **Node.js web apps** (Business web hosting or any Cloud plan).

## 1. Prepare the admin sign-in

On your computer, in the project folder:

```bash
npm install
npm run hash-password
```

Type the admin password you want (12+ characters). Keep the two lines it prints, `ADMIN_PASSWORD_HASH=…` and `SESSION_SECRET=…`, for step 3. Do not put them in any file in the project.

## 2. Bring over the current catalogue (skip for a fresh start)

A new install starts with the small built-in sample catalogue. To move the real products, settings, orders and photos from Cloudflare:

```bash
npm run wrangler -- login
npm run data:pull -- --out hostinger-data
```

This only reads from Cloudflare. It creates the folder `hostinger-data/` with `bakesnblooms.sqlite` and `media/`. It is ignored by git because it contains orders and customer requests.

When the app starts with MySQL configured, it imports the existing SQLite tables once, if `bakesnblooms.sqlite` is present in the data folder. The original SQLite file is left untouched. Copy the database and media folder into the persistent data folder before the first MySQL-backed start.

## 3. Create the app in hPanel

1. **Websites → Add website → Node.js web app**, and pick the domain `bakesnblooms.in` (or the free temporary address first: search engines are told to ignore it).
2. Connect the GitHub repository, or upload the project as a zip **without** `node_modules`, `dist`, `dist-server`, `.dev.vars` and `hostinger-data`.
3. Use these settings:

| Setting | Value |
|---|---|
| Framework | Express |
| Node version | 24 |
| Install command | `npm install` |
| Build command | `npm run build` |
| Output directory | leave empty |
| Entry file | `dist-server/server.mjs` |

4. Add the environment variables:

| Name | Value |
|---|---|
| `ADMIN_EMAIL` | the email you will sign in with |
| `ADMIN_PASSWORD_HASH` | from step 1 |
| `SESSION_SECRET` | from step 1 |
| `VITE_GTM_CONTAINER_ID` | Optional override; defaults to `GTM-KBSQNSSX`, the shop's Google Tag Manager container, which includes Google Analytics |
| `INDEXNOW_KEY` | your IndexNow key |
| `VITE_CLARITY_PROJECT_ID` | optional, project ID from Microsoft Clarity |

Create a MySQL database and user in hPanel, then add all five database settings as app environment variables: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` and `DB_PASSWORD`. Use the database connection details shown by Hostinger; `localhost` is accepted and is connected over IPv4. Keep these credentials out of Git. If all database settings are absent, the app uses SQLite instead; partial MySQL settings stop startup with a clear error.

The Google Tag Manager container defaults to `GTM-KBSQNSSX`; it loads only after a visitor accepts analytics in the cookie banner and is not loaded on admin pages. Set `VITE_GTM_CONTAINER_ID` only to override or disable it; changing that build-time setting requires a redeploy.

Do **not** set `NODE_ENV=production`: the install would skip the tools the build needs. Do not set `PORT`; Hostinger does.

5. Deploy. Then open `/healthz`: it should answer `{"ok":true}`. If not, read the deployment's logs in hPanel.

## 4. Upload the initial data

The persistent data folder is printed in the Node.js runtime startup log. For the current live site it is `/home/u561603848/domains/bakesnblooms.in/bakesnblooms-data`, outside the replaced `public_html` app folder. Hostinger replaces the app folder on every deploy, and the server refuses to start if its data is in there.

1. Before the first deployment with MySQL credentials, take a Hostinger backup.
2. For a fresh install, leave the data folder empty; the app seeds its built-in catalogue. To migrate existing data, upload `bakesnblooms.sqlite` and `media/` from `hostinger-data/` into `bakesnblooms-data`.
3. Start the app. It applies the MySQL schema and imports the existing SQLite records once. It will refuse to import over non-empty MySQL tables. Keep the SQLite file as a source backup until the imported catalogue and orders are verified.
4. Check `/healthz` and `/shop`.

The import happens only once, and only into empty MySQL tables. After the site has started with the sample catalogue, uploading a `bakesnblooms.sqlite` does nothing if an import was already recorded; if none was, the app refuses to start until the file is removed.

## 5. Point the domain

At the registrar (GoDaddy), either change the nameservers to the two Hostinger shows for the domain, or keep GoDaddy's and set the A record it shows. If email for the domain is already set up, copy its MX and TXT records first when changing nameservers. DNS can take up to a day. Then make sure the SSL certificate is active in hPanel.

`http://`, `www.` and addresses with a trailing slash all redirect to `https://bakesnblooms.in/…`.

## 6. Check before announcing

- The home page, `/shop`, a category and a product open, on a phone too.
- `/admin` sign-in works, and a test photo uploads and shows.
- A test order opens WhatsApp and appears under **Admin → Orders**.
- `https://bakesnblooms.in/sitemap.xml` lists your products, and `/robots.txt` names the sitemap.
- The phone number, address, opening hours and search description in **Admin → Settings** are right. They appear in search results. The rating and review count are there too, under **Google rating**.

## 7. Get found

1. [Google Search Console](https://search.google.com/search-console): add `bakesnblooms.in` as a domain property, then submit `https://bakesnblooms.in/sitemap.xml`.
2. [Bing Webmaster Tools](https://www.bing.com/webmasters): import the site from Search Console.
3. Google Business Profile: set the website to `https://bakesnblooms.in/`, with the same name, address and phone as the site. For a local shop this matters more than anything on the page.
4. Google Merchant Center (free listings): add the feed `https://bakesnblooms.in/feeds/google-shopping.xml`.
5. IndexNow: with `INDEXNOW_KEY` set, Bing hears about product changes at once. The site serves the key file itself, so do not upload the `.txt`. Check that `https://bakesnblooms.in/<your key>.txt` shows the key.

Products need a description, a photo and a price above zero to be indexed and listed in the sitemap.

Agent discovery is available at `https://bakesnblooms.in/.well-known/mcp/server-card.json`. Its read-only Streamable HTTP endpoint is `/api/mcp`, with `get_store_info` and `list_products` tools; it cannot change the catalogue or place orders. The homepage also negotiates Markdown for `Accept: text/markdown`, links to `/llms.txt` and the Markdown alternate via its `Link` header, and declares `Content-Signal: search=yes, ai-train=no` in `robots.txt`.

## 8. Connect the live Google rating (optional)

Once a day the site can fetch the shop's rating and review count from Google and use them on every page and in the search description. Until this is set up, it shows the figures saved under **Admin → Settings → Google rating**.

It uses Google's Business Profile API, which is meant for a shop's own listing. (The better-known Places API does not allow websites to store ratings.) Google must approve access first, so do this after the site is live: the profile has to be verified and active for 60+ days, and list the website.

1. In [Google Cloud Console](https://console.cloud.google.com), create a project and note its project number.
2. Request access with the form linked from [Google's prerequisites page](https://developers.google.com/my-business/content/prereqs), choosing **Application for Basic API Access**. Google replies by email. The project is approved once its Business Profile quota shows 300 requests a minute instead of 0.
3. In the project, enable **Google My Business API**, **My Business Account Management API** and **My Business Business Information API**.
4. Set up the OAuth consent screen as **External**, then **publish it to production**. Left in "Testing", the connection stops working after 7 days. Google will show an "unverified app" warning when you sign in; that is expected for an app only you use.
5. Create an OAuth client ID of type **Desktop app**.
6. On your computer, run `npm run google:connect`, paste the client ID and secret, and sign in with the Google account that manages the profile. It prints four `GOOGLE_BUSINESS_…` settings.
7. Add those four to the environment variables in hPanel. They are secrets: never put them in the project.
8. Open **Admin → Settings → Google rating** and press **Sync now**.

If a sync fails, that page says why. The last figures from Google are kept for up to 30 days, the longest Google allows, and then the saved ones return.

## Running it

- **Updates:** push to the connected branch or redeploy. The data folder is untouched, and database changes are applied when the app starts. Hostinger can roll back to an earlier build.
- **Backups:** use hPanel's database backup/restore for MySQL. SQLite fallback keeps one copy a day in `bakesnblooms-data/backups` (last seven kept). Photos are not included; back up the whole data folder separately.
- **Restore:** restore MySQL from hPanel. For SQLite, stop the app, remove its `-wal` and `-shm` files, copy the backup over `bakesnblooms.sqlite`, then start the app.
- **New password:** repeat step 1 and replace `ADMIN_PASSWORD_HASH`. Changing `SESSION_SECRET` signs out every device.
- **"Too many requests" for ordinary visitors:** if Hostinger's CDN is on, there may be a second proxy in front of the app. Set `TRUSTED_PROXY_HOPS=2`.

To try the same server on your computer: `npm run build`, then `FORCE_HTTPS=false npm start` (PowerShell: `$env:FORCE_HTTPS='false'; npm start`) and open <http://localhost:3000>. Its data goes in `.data/`.
