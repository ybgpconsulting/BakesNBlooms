# Bakes N Blooms

Storefront and admin panel for **Bakes N Blooms** (FNP Flowers, Bakery & Gift Hampers), located at Savitri Market, Jagat Farm, Gamma 1, Greater Noida. Domain: <https://bakesnblooms.in>.

Customers browse the catalogue, check delivery by pincode or map location, build a cart and send the order as a WhatsApp message. The shop owner manages products, categories, homepage content, store settings and delivery zones from `/admin`.

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7, Tailwind CSS 4, Vite 8, `motion`, Leaflet |
| Backend | [`worker/`](worker/index.ts), run by a Node server ([`server/`](server/index.ts)) on Hostinger or as a Cloudflare Worker — JSON API, SSR SEO meta, sitemap, robots, Google Merchant feed, IndexNow |
| Data | SQLite file (Node) or Cloudflare D1 (`DB`) — schema in [`migrations/`](migrations) |
| Media | Files on disk (Node) or Cloudflare R2 (`MEDIA`), served under `/media/...` |
| Auth | Single admin account: PBKDF2 password hash + HMAC-signed HttpOnly session cookie |

## Project layout

```
src/            React app (pages, components, contexts, services, utils)
src/pages/admin Admin panel
server/         Node server for Hostinger: provides the database, photo storage and rate limits worker/ expects
worker/         Backend: index (routing), api (public routes + admin gate), routes/ (catalog, menu-import),
                orders, requests, media, auth, ssr + ssr/ (per-route renderers), feeds, http, validation, store, config, indexnow
migrations/     D1 SQL migrations
public/         Static assets (icons, logos, robots/sitemap fallbacks)
scripts/        Deploy, password-hash and test helper scripts
tests/          Node test runner suites (worker, admin sessions, orders, admin queues, pricing/import, showroom, product detail,
                cart, IndexNow); tests/helpers/d1.mjs runs real SQL against node:sqlite with every migration applied
tests/e2e/      Playwright browser tests (first run: `npx playwright install chromium`)
.github/        CI: lint, tests, build, Worker dry run, audit and browser tests on every PR
```

## Getting started

Prerequisites: Node.js 24.

```bash
npm install
cp .dev.vars.example .dev.vars   # local Worker secrets (never commit .dev.vars)
npm run db:migrate               # apply migrations to the local D1 database
npm run build
npm run dev:worker               # Worker + API on http://127.0.0.1:8787
npm run dev                      # Vite UI on http://localhost:3000 (proxies /api and /media)
```

`npm run dev` alone also works for UI-only work; it falls back to cached catalogue data when the Worker isn't running.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server on port 3000 |
| `npm run dev:worker` | Local Worker with D1/R2 bindings |
| `npm run build` | Production build: pages into `dist/`, Node server into `dist-server/` |
| `npm start` | Run the built Node server |
| `npm run hash-password` | Make the admin password hash and a session secret |
| `npm run google:connect` | Connect the Google Business Profile for the live rating |
| `npm run data:pull` | Copy the catalogue, orders and photos from Cloudflare for the Node server |
| `npm run lint` | oxlint (TypeScript, React, accessibility rules) plus TypeScript type check |
| `npm run typecheck` | TypeScript type check only |
| `npm test` | Unit and Worker test suites (Node test runner) |
| `npm run test:e2e` | Playwright browser tests (desktop + mobile) against a local Worker with its own local D1 state |
| `npm run test:e2e:node` | The same browser tests against the Node server |
| `npm run db:migrate` | Apply D1 migrations (add `-- --remote` for production) |
| `npm run deploy` | Build and deploy to Cloudflare |
| `npm run deploy:staging` | Build and deploy using `wrangler.staging.toml` |

## Deployment and security

- [HOSTINGER.md](HOSTINGER.md) — launch guide for Hostinger.
- [DEPLOYMENT.md](DEPLOYMENT.md) — the Cloudflare alternative: resources, secrets, staging, IndexNow and verification checklist.
- [SHOWROOM.md](SHOWROOM.md) — in-store showroom display.

Secrets (`ADMIN_PASSWORD_HASH`, `SESSION_SECRET`, `INDEXNOW_KEY`) are set in the hosting panel (Hostinger) or with `npm run wrangler -- secret put <NAME>` (Cloudflare) and must never be committed.
