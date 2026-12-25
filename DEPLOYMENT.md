# Cloudflare Deployment Guide

For Hostinger, see [HOSTINGER.md](HOSTINGER.md). This guide covers running the same site on Cloudflare instead.

The application is a Cloudflare Worker serving the Vite SPA, a D1 database for catalogue/content, and an R2 bucket for images. No Firebase credentials are used by the frontend or Worker.

## Prerequisites

Install and authenticate Wrangler:

```bash
npm install
npm run wrangler -- login
```

On Windows paths containing `&`, use the repository scripts (`npm run deploy`, `npm run db:migrate`) because they invoke Wrangler through Node directly.

## Create Cloudflare resources

```bash
npm run wrangler -- d1 create bakesnblooms
npm run wrangler -- r2 bucket create bakesnblooms
```

Copy the D1 database ID into `wrangler.toml` in place of `REPLACE_WITH_D1_DATABASE_ID`.

Apply the schema locally or remotely:

```bash
npm run db:migrate
npm run db:migrate -- --remote
```

The first public API request seeds products, categories, store settings, delivery settings, and homepage content from the existing catalogue defaults if the products table is empty.

## Configure admin authentication

The Worker never receives Firebase credentials and never exposes R2 credentials. Set a strong password hash and signing secret as Wrangler secrets.

Generate a PBKDF2 hash:

```bash
npm run hash-password -- --cloudflare
```

Then configure the Worker:

```bash
npm run wrangler -- secret put ADMIN_PASSWORD_HASH
npm run wrangler -- secret put SESSION_SECRET
```

`ADMIN_EMAIL` is a non-secret variable in `wrangler.toml`; edit it before deployment if needed. The browser receives only an HttpOnly, Secure, SameSite session cookie after login.
Each session carries a random session ID. Logging out records that ID in the `admin_session_revocations` table (migration `0009`), so a copied cookie stops working immediately rather than at its 12-hour expiry. To sign out every device at once, rotate `SESSION_SECRET`.

**Apply migration `0009` (`npm run db:migrate -- --remote`) before deploying this Worker version.** Admin access fails closed if the revocation table cannot be read, and sessions issued before this version (which have no session ID) are rejected, so the administrator must sign in once more after the deploy.

## Orders and customer requests

When a customer taps “Continue to WhatsApp”, the cart sends a background `POST /api/orders` and the WhatsApp draft includes the same reference (e.g. `BNB-3F9A12C4`). The Worker stores only the reference, items, catalogue prices (recomputed server-side), subtotal, optional delivery pincode and status in the `orders` table (migration `0010`). No name, phone number, address or cake message is stored. The endpoint is idempotent per order key, origin-checked and uses the same `PUBLIC_WRITE_RATE_LIMITER` as the privacy forms. Admins see checkouts at `/admin/orders` and can set each one to confirmed, delivered or cancelled.

`/admin/requests` lists privacy data requests (with status and resolution date) and marketing opt-outs; migration `0011` adds `handled_at` so the store can record when an opt-out was applied to its WhatsApp or email lists. Recording it here does not change those external lists.

**Apply migrations `0010` and `0011` (`npm run db:migrate -- --remote`) before deploying this Worker version.** Checkout recording returns 503 until the `orders` table exists (customers can still send the WhatsApp draft).

**Apply migration `0012` (`npm run db:migrate -- --remote`) before deploying this Worker version.** It adds the product `sku` column; saving a product fails without it.

`SESSION_SECRET` must be at least 32 characters. Login attempts are limited to five per client IP and admin account in a 15-minute window; additional attempts receive `429`. The Worker requires an allowed `Origin` on browser login/logout and admin write requests.

## HTTPS and HSTS

The Worker requires HTTPS for production administrator login and requests, and marks production session cookies `Secure`. In Cloudflare, open **SSL/TLS → Edge Certificates → HTTP Strict Transport Security (HSTS)** and enable HSTS with a 12-month max age. Leave **Apply HSTS policy to subdomains** and **Preload** disabled unless every subdomain is HTTPS-ready and the domain is intentionally being submitted for preload. Verify the live `Strict-Transport-Security` header is nonzero; an edge setting with max age `0` overrides the Worker header.

## Images, fonts and caching

- Product photos are resized on request: the storefront asks for `/media/<key>?w=240|360|480|720|960|1440` and the Worker uses the `IMAGES` binding (declared in `wrangler.toml`) to return AVIF or WebP at that width, cached at the edge. Images Free covers 5,000 unique variants a month and is never billed; if the binding is missing or the quota is reached, the original photo is served instead.
- Fonts (Instrument Sans, League Gothic, Bagel Fat One, DM Mono) are self-hosted from `public/fonts/` under the SIL Open Font License; there is no Google Fonts request.
- `/assets/*` (content-hashed by Vite) and `/fonts/*` are sent with `Cache-Control: public, max-age=31536000, immutable`. Leave Cloudflare's Browser Cache TTL on "Respect existing headers" so HTML keeps revalidating.
- The Organization/Bakery JSON-LD on every page is built from the saved store settings (name, phone, email, opening hours, map link, profile links). Keep opening hours in the admin in the form `Mon - Sun: 10:00 AM - 10:00 PM`; any other format publishes no hours rather than guessed ones.

## Build and deploy

```bash
npm run lint
npm run build
npm run deploy
```

`wrangler.toml` maps `dist/` to Worker static assets, configures SPA fallback, runs the dynamic `/sitemap.xml`, `/robots.txt`, and `/feeds/google-shopping.xml` routes through the Worker, binds D1 as `DB`, and binds R2 as `MEDIA`. The Google Merchant Center feed reads the live D1 product catalogue, including unavailable products and separately priced sizes, and is not cached. Public reads are available under `/api/products`, `/api/categories`, `/api/settings/store`, `/api/settings/delivery`, and `/api/homepage/config`. Admin writes and media operations require the admin session.

The public privacy-request and marketing-unsubscribe endpoints use the `PUBLIC_WRITE_RATE_LIMITER` binding (10 requests per client IP and endpoint per 60 seconds). Cloudflare's Worker Rate Limiting API is approximate per Cloudflare location, not a strict global cap. Confirm the namespace ID is unique in the account before deployment; use Cloudflare WAF rate-limiting rules as an additional control if stronger global enforcement is required.

## IndexNow

The Worker serves the IndexNow verification file dynamically at `/<INDEXNOW_KEY>.txt`, with the response body containing only the configured key. The key must remain a Cloudflare Worker secret; do not put it in `wrangler.toml`, source files, or a committed `public/` file. Configure or rotate it interactively with:

```bash
npm run wrangler -- secret put INDEXNOW_KEY
```

The secret is already configured for production. For local testing only, add `INDEXNOW_KEY=<your key>` to the ignored `.dev.vars` file and never commit that file.

After deploying the Worker, submit the current sitemap once from a browser session signed in as the site administrator. Repeat this for later deployments that change static public page content. Open the production site, then run this same-origin request in the browser developer console:

```js
await fetch('/api/admin/indexnow/submit', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: '{}',
}).then((response) => response.json());
```

The admin-only endpoint reads the live sitemap and accepts only canonical production URLs for the sitemap's public pages. It excludes admin, authentication, API, private, and staging URLs. A `202` response means the URLs were scheduled for background submission. The Worker also notifies IndexNow after successful product or category creates, updates, deletes, and relevant public store, delivery, and homepage setting changes. Normal site requests do not wait for IndexNow; network failures, timeouts, `429`, and server errors are retried once. Successful submissions are deduplicated for five minutes per Cloudflare data center; this lightweight cache is best-effort, not a durable queue. Failed submissions are not cached, so they can be retried by repeating the admin sitemap request or by a later content update.

The request uses the IndexNow JSON POST format at `https://api.indexnow.org/indexnow`; see the [IndexNow protocol documentation](https://www.indexnow.org/documentation). To verify ownership, open `https://bakesnblooms.in/<INDEXNOW_KEY>.txt` and confirm it returns the key as plain text with no extra content. Worker logs record only safe failure metadata (such as HTTP status and URL count), never the key or submitted URLs.

Troubleshooting:

- A `404` from the key URL usually means the secret is missing, malformed, or the URL does not match the configured key.
- A `401` from the admin submission endpoint means the browser session is not signed in as an administrator. The endpoint returns `403` outside production and `503` when the secret is not configured.
- IndexNow `403` or `422` responses indicate a key/verification or URL/host mismatch. Check the key URL and confirm the sitemap contains canonical `https://bakesnblooms.in` URLs.
- On `429`, wait before retrying. Check Worker logs for the safe `indexnow_submission_failed` event; response bodies and credentials are intentionally not logged.

## Isolated staging configuration

Copy `wrangler.staging.example.toml` to the ignored local file `wrangler.staging.toml`, then replace every `REPLACE_WITH_STAGING_...` value with owner-provisioned staging values and replace the example admin email. Set `STAGING_WORKERS_DEV_ORIGIN` to the full HTTPS URL shown by Cloudflare for that staging Worker; the script requires it to exactly match `CORS_ORIGIN`. The `deploy:staging` script requires the config structure to match the reviewed template exactly, rejects remaining placeholders and production resource IDs/namespaces, and validates the full staging origin before building or invoking Wrangler. Do not copy production resource IDs or secrets into the staging environment.

| Worker binding / setting | Required staging value |
|---|---|
| Worker name and route | A staging-only Worker name and staging hostname; do not attach the production hostname. The template uses a `bakesnblooms-staging-...` Worker name. |
| `ASSETS` | The built `dist/` assets, with SPA fallback and Worker-first routing matching the application. |
| `DB` | A dedicated staging D1 database and its staging database ID. Never point it at the production database. |
| `MEDIA` | A dedicated staging R2 bucket. Never point it at the production bucket. |
| `PUBLIC_WRITE_RATE_LIMITER` | A Cloudflare rate-limit namespace provisioned for staging, with an ID unique to the Cloudflare account and distinct from production; configure `limit = 10` and `period = 60`. |
| `ADMIN_EMAIL` | A staging administrator identity, not the production administrator identity. The template uses an invalid example address that must be replaced. |
| `CORS_ORIGIN` | The exact HTTPS `workers.dev` origin returned for this staging Worker. Set the same value in the local `STAGING_WORKERS_DEV_ORIGIN` environment variable before the deploy command; do not allow the production origin. |
| `ADMIN_PASSWORD_HASH`, `SESSION_SECRET` | Staging-only secrets, set through the approved Cloudflare secret workflow. Do not reuse production secrets; the session secret must be at least 32 characters. |

The staging config explicitly binds those staging resources (`DB`, `MEDIA`, and `PUBLIC_WRITE_RATE_LIMITER`) and the staging assets. Confirm the resolved binding names and resource IDs with the Cloudflare owner before running any staging operation. Configure `ADMIN_PASSWORD_HASH` and `SESSION_SECRET` through the approved Cloudflare secret workflow for the staging Worker only; do not add them to either Wrangler file. Migration tests must use a disposable local database or the dedicated staging D1 database only, never production D1. The template is not deployable until all placeholders are replaced and the owner has verified the resource IDs. No staging resources or Cloudflare settings were changed.

After staging resources and secrets are provisioned and reviewed, set the staging secrets using `npm run wrangler -- secret put ADMIN_PASSWORD_HASH --config wrangler.staging.toml` and `npm run wrangler -- secret put SESSION_SECRET --config wrangler.staging.toml`, set `STAGING_WORKERS_DEV_ORIGIN` from the exact Cloudflare-provided staging URL, then run `npm run deploy:staging` to build and deploy using only `wrangler.staging.toml`. Do not use `npm run deploy` for staging; that command uses the default production configuration.

## Local development

Build first, then run the Worker with bindings:

```bash
npm run build
npm run dev:worker
```

The Vite-only command (`npm run dev`) is still available for UI work and uses cached public data when the Worker API is not running. The showroom shows that cached catalogue with a connection warning and keeps retrying; run `npm run dev:worker` as well to load the current D1 catalogue locally. To use a separately hosted API, set `VITE_API_BASE_URL` in `.env` and configure the Worker's `CORS_ORIGIN` variable with the exact frontend origin. Multiple origins may be comma-separated.

## Custom domain and verification

Attach the Worker to the production domain in Cloudflare Workers & Pages. Confirm:

- `/`, `/shop`, and `/admin/login` load through SPA fallback.
- Public catalogue and category reads return data from D1.
- Admin login creates a session and unauthorized write/upload requests return `401`.
- Product image upload, gallery deletion, and `/media/...` delivery work through R2.
- Delivery-radius settings save and are reflected on the storefront.
- WhatsApp links, sitemap, robots file, and SEO metadata point to the production domain.
- `/feeds/google-shopping.xml` returns the current Google Merchant Center product feed with canonical product and image URLs.
