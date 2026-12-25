/// <reference types="@cloudflare/workers-types" />
/** JSON API (/api/*): public routes, then the admin gate, then admin route modules. */

import { INITIAL_CATEGORIES, INITIAL_DELIVERY_SETTINGS, INITIAL_HOMEPAGE_CONFIG, INITIAL_PRODUCTS, INITIAL_SETTINGS } from '../src/data/initialData';
import type { Product } from '../src/types';
import { clearLoginFailures, createSession, isAdmin, isLoginBlocked, recordLoginFailure, requestRateKeys, revokeAdminSession, sessionCookie, verifyPassword } from './auth';
import { categoryFromRow, productFromRow, setting } from './store';
import { decodeURIComponentSafe, error, hasAllowedAdminRequestOrigin, invalidBodyResponse, json, noStore, readJson } from './http';
import { googleRatingStatus, syncGoogleRating } from './google-rating';
import { handleAdminOrders, handleCreateOrder } from './orders';
import { handleAdminRequests, handleMarketingUnsubscribe, handlePrivacyDataRequest } from './requests';
import { type Env, type JsonObject, PRODUCTION_HOSTNAME, SESSION_TTL_SECONDS } from './config';
import type { AdminRouteContext } from './routes/context';
import { handleCatalogAdmin } from './routes/catalog';
import { handleMenuImportAdmin } from './routes/menu-import';

/** Public catalogue reads: browsers may keep a copy but must check it is current before using it. */
const REVALIDATE = { 'cache-control': 'no-cache' };

export async function handleApi(
  request: Request,
  env: Env,
  url: URL,
  ctx?: ExecutionContext
): Promise<Response> {
  const path = url.pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
  const method = request.method;
  const isProductionHost = url.hostname === PRODUCTION_HOSTNAME;
  const isSecure = url.protocol === 'https:';
  const secureCookie = isSecure || isProductionHost;
  if (isProductionHost && !isSecure && path.startsWith('auth/')) {
    return error('HTTPS is required for administrator authentication.', 403);
  }

  if (path === 'auth/login' && method === 'POST') {
    if (!hasAllowedAdminRequestOrigin(request, env, url)) {
      return error('Request origin is not allowed.', 403);
    }
    if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD_HASH || typeof env.SESSION_SECRET !== 'string' || env.SESSION_SECRET.length < 32) {
      return error('Administrator authentication is not configured. Please set ADMIN_PASSWORD_HASH and SESSION_SECRET.', 500);
    }
    let body: { email?: string; password?: string };
    try { body = await readJson(request); } catch (err) { return invalidBodyResponse(err, 'Invalid login request.'); }
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    // Rate-limit on the email that was typed, and count only failures, so nobody can lock the
    // owner out simply by sending requests.
    const keys = await requestRateKeys(request, email.slice(0, 320), env.SESSION_SECRET);
    const now = Math.floor(Date.now() / 1000);
    if (await isLoginBlocked(env, keys, now)) {
      return error('Too many unsuccessful login attempts. Please try again later.', 429);
    }
    const candidatePassword = typeof body.password === 'string' && body.password.length <= 1024 ? body.password : '';
    const passwordMatches = await verifyPassword(candidatePassword, env.ADMIN_PASSWORD_HASH);
    if (
      !email
      || email.length > 320
      || email !== env.ADMIN_EMAIL.toLowerCase()
      || typeof body.password !== 'string'
      || body.password.length > 1024
      || !passwordMatches
    ) {
      await recordLoginFailure(env, keys, now);
      return error('Invalid email or password.', 401);
    }
    await Promise.all(keys.map((key) => clearLoginFailures(env, key)));
    const session = await createSession(env, env.ADMIN_EMAIL.toLowerCase());
    return json({ user: { uid: 'cloudflare-admin', email: env.ADMIN_EMAIL, displayName: 'Store Admin', isAdmin: true } }, 200, { 'set-cookie': sessionCookie(session, SESSION_TTL_SECONDS, secureCookie), 'cache-control': 'no-store' });
  }
  if (path === 'auth/logout' && method === 'POST') {
    if (!hasAllowedAdminRequestOrigin(request, env, url)) {
      return error('Request origin is not allowed.', 403);
    }
    try {
      await revokeAdminSession(request, env);
    } catch (err) {
      console.error('admin_session_revocation_failed', err instanceof Error ? err.message : 'unknown error');
      return noStore(error('Could not sign out securely. Please try again.', 503));
    }
    return noStore(json({ ok: true }, 200, { 'set-cookie': sessionCookie('', 0, secureCookie) }));
  }
  if (path === 'auth/me' && method === 'GET') {
    const user = await isAdmin(request, env)
      ? { uid: 'cloudflare-admin', email: env.ADMIN_EMAIL, displayName: 'Store Admin', isAdmin: true }
      : null;
    return noStore(json({ user }));
  }

  if (path === 'showroom/products' && method === 'GET') {
    const requestedPage = Number(url.searchParams.get('page') || 1);
    const requestedPageSize = Number(url.searchParams.get('pageSize') || 100);
    const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 1000000
      ? requestedPage
      : 1;
    const pageSize = Number.isSafeInteger(requestedPageSize)
      ? Math.min(Math.max(requestedPageSize, 1), 100)
      : 100;
    const offset = (page - 1) * pageSize;
    const [count, rows] = await Promise.all([
      env.DB.prepare('SELECT COUNT(*) AS total FROM products WHERE available = 1').first<{ total: number }>(),
      env.DB.prepare(
        'SELECT id, name, description, price, old_price, category_name, category_slug, images_json, available, weight_options_json FROM products WHERE available = 1 ORDER BY display_order ASC, name ASC LIMIT ? OFFSET ?'
      ).bind(pageSize, offset).all(),
    ]);
    const publicProduct = (product: Product) => ({
      id: product.id,
      name: product.name,
      description: product.description,
      price: product.price,
      ...(product.oldPrice !== undefined ? { oldPrice: product.oldPrice } : {}),
      ...(product.categoryName ? { categoryName: product.categoryName } : {}),
      ...(product.categorySlug ? { categorySlug: product.categorySlug } : {}),
      images: product.images,
      available: product.available,
      ...(product.weightOptions ? { weightOptions: product.weightOptions } : {}),
      ...(product.weightPrices ? { weightPrices: product.weightPrices } : {}),
    });
    const databaseTotal = Number(count?.total) || 0;
    const useDatabase = databaseTotal > 0;
    const products = useDatabase
      ? rows.results.map((row) => publicProduct(productFromRow(row)))
      : INITIAL_PRODUCTS.filter((product) => product.available)
        .slice(offset, offset + pageSize)
        .map(publicProduct);
    const total = useDatabase ? databaseTotal : INITIAL_PRODUCTS.filter((product) => product.available).length;
    return json({
      products,
      page,
      pageSize,
      total,
      hasMore: offset + products.length < total,
    }, 200, { 'cache-control': 'public, max-age=60, stale-while-revalidate=300' });
  }

  if (path === 'products' && method === 'GET') {
    const rows = await env.DB.prepare('SELECT * FROM products ORDER BY display_order ASC, name ASC').all();
    return json(rows.results.map(productFromRow), 200, REVALIDATE);
  }
  if (path.startsWith('products/') && method === 'GET') {
    const slug = decodeURIComponentSafe(path.slice(9));
    if (slug === null) return error('Product not found', 404);
    const row = await env.DB.prepare('SELECT * FROM products WHERE slug = ?').bind(slug).first<Record<string, unknown>>();
    return row ? json(productFromRow(row)) : error('Product not found', 404);
  }
  if (path === 'categories' && method === 'GET') {
    const rows = await env.DB.prepare('SELECT * FROM categories ORDER BY display_order ASC, name ASC').all();
    return json(rows.results.length ? rows.results.map(categoryFromRow) : INITIAL_CATEGORIES, 200, REVALIDATE);
  }
  if (path === 'settings/store' && method === 'GET') return json(await setting(env, 'store', INITIAL_SETTINGS), 200, REVALIDATE);
  if (path === 'settings/delivery' && method === 'GET') return json(await setting(env, 'delivery', INITIAL_DELIVERY_SETTINGS), 200, REVALIDATE);
  if (path === 'homepage/config' && method === 'GET') return json(await setting(env, 'homepage', INITIAL_HOMEPAGE_CONFIG), 200, REVALIDATE);

  if (path === 'orders' && method === 'POST') return handleCreateOrder(request, env);

  if (path === 'compliance/consent' && method === 'POST') {
    return error('Consent records are disabled until customer contact verification is available.', 410);
  }

  if (path === 'privacy/data-request' && method === 'POST') return handlePrivacyDataRequest(request, env);
  if (path === 'marketing/unsubscribe' && method === 'POST') return handleMarketingUnsubscribe(request, env);

  if (isProductionHost && !isSecure) return error('HTTPS is required for administrator requests.', 403);
  if (!(await isAdmin(request, env))) return error('Unauthorized', 401);
  if (!['GET', 'HEAD'].includes(method) && !hasAllowedAdminRequestOrigin(request, env, url)) {
    return error('Request origin is not allowed.', 403);
  }
  let body: JsonObject | null = null;
  if (['POST', 'PUT', 'PATCH'].includes(method)) { try { body = await readJson<JsonObject>(request); } catch (err) { return invalidBodyResponse(err, 'Invalid or oversized JSON payload.'); } }
  const now = new Date().toISOString();

  const adminOrdersResponse = await handleAdminOrders(path, method, url, body, env);
  if (adminOrdersResponse) return adminOrdersResponse;
  const adminRequestsResponse = await handleAdminRequests(path, method, url, body, env);
  if (adminRequestsResponse) return adminRequestsResponse;
  if (path === 'admin/google-rating' && method === 'GET') return noStore(json(await googleRatingStatus(env)));
  if (path === 'admin/google-rating/sync' && method === 'POST') {
    const { connected } = await googleRatingStatus(env);
    return noStore(connected ? json(await syncGoogleRating(env)) : error('Google is not connected.', 503));
  }
  const route: AdminRouteContext = { request, env, url, path, method, body, now, ctx };
  return (await handleCatalogAdmin(route)) ?? (await handleMenuImportAdmin(route)) ?? error('Not found', 404);
}
