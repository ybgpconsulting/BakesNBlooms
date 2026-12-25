/// <reference types="@cloudflare/workers-types" />
/** Admin catalogue routes: products, categories, store/delivery/homepage settings, and IndexNow pings. */

import { buildSitemap } from '../feeds';
import { serializeWeightOptions } from '../store';
import { decodeURIComponentSafe, error, json } from '../http';
import { validateCategory, validateDelivery, validateHomepage, validateProduct, validateStore } from '../validation';
import { extractIndexNowSitemapUrls, isValidIndexNowKey, submitIndexNowUrls } from '../indexnow';
import { type Env, PRODUCTION_ORIGIN } from '../config';
import type { AdminRouteContext } from './context';

export function canSubmitIndexNow(env: Env, requestUrl: URL): boolean {
  return isValidIndexNowKey(env.INDEXNOW_KEY)
    && !env.PUBLIC_ORIGIN
    && requestUrl.origin === PRODUCTION_ORIGIN;
}

export function hasCloudflareDefaultCache(
  cacheStorage: CacheStorage
): cacheStorage is CacheStorage & { readonly default: Cache } {
  return 'default' in cacheStorage;
}

export function indexNowPageUrl(path: string): string {
  return new URL(path, PRODUCTION_ORIGIN).toString();
}

function isMysqlSlugConflict(err: unknown, index: string): boolean {
  if (typeof err !== 'object' || err === null || !('code' in err) || !('message' in err)) return false;
  const message = String(err.message);
  return (err.code === 'ER_DUP_ENTRY' && message.includes(index))
    || (err.code === 'ER_BAD_NULL_ERROR' && /column 'id' cannot be null/i.test(message));
}

export function scheduleIndexNowSubmission(
  requestUrl: URL,
  env: Env,
  ctx: ExecutionContext | undefined,
  urls: string[]
): void {
  if (!ctx || !canSubmitIndexNow(env, requestUrl) || urls.length === 0) return;
  const cache = typeof caches === 'undefined' || !hasCloudflareDefaultCache(caches)
    ? undefined
    : caches.default;
  const submission = submitIndexNowUrls(urls, env.INDEXNOW_KEY, { cache }).catch(() => {
    console.error(JSON.stringify({ event: 'indexnow_submission_failed', reason: 'unexpected_error' }));
  });
  try {
    ctx.waitUntil(submission);
  } catch {
    console.error(JSON.stringify({ event: 'indexnow_submission_failed', reason: 'background_task_unavailable' }));
  }
}

export async function saveSetting(env: Env, key: string, value: unknown): Promise<Response> {
  await env.DB.prepare('INSERT OR REPLACE INTO settings (`key`,value_json,updated_at) VALUES (?,?,?)').bind(key, JSON.stringify(value), new Date().toISOString()).run();
  return json({ ok: true });
}

/** Returns null when the path is not a catalogue route. */
export async function handleCatalogAdmin(route: AdminRouteContext): Promise<Response | null> {
  const { env, url, path, method, body, now, ctx } = route;
  if (path === 'admin/indexnow/submit' && method === 'POST') {
    if (env.PUBLIC_ORIGIN || url.origin !== PRODUCTION_ORIGIN) {
      return error('IndexNow submissions are disabled outside production.', 403);
    }
    if (!isValidIndexNowKey(env.INDEXNOW_KEY)) {
      return error('IndexNow is not configured.', 503);
    }
    const sitemapResponse = await buildSitemap(env, { seedIfEmpty: false });
    const sitemapUrls = extractIndexNowSitemapUrls(await sitemapResponse.text());
    if (sitemapUrls.length === 0) return error('No eligible public sitemap URLs were found.', 503);
    scheduleIndexNowSubmission(url, env, ctx, sitemapUrls);
    return json(
      { ok: true, scheduledUrlCount: sitemapUrls.length },
      202,
      { 'cache-control': 'no-store' }
    );
  }

  if (path === 'products' && method === 'PUT' && body) {
    const item = validateProduct(body);
    if (!item) return error('Invalid product payload.', 422);
    let previousSlug: string | undefined;
    if (canSubmitIndexNow(env, url)) {
      try {
        const existing = await env.DB.prepare('SELECT slug FROM products WHERE id = ?')
          .bind(item.id)
          .first<{ slug: string }>();
        if (typeof existing?.slug === 'string') previousSlug = existing.slug;
      } catch {
        console.error(JSON.stringify({ event: 'indexnow_previous_url_lookup_failed', entity: 'product' }));
      }
    }
    try {
      await env.DB.prepare(
        `INSERT INTO products (id,name,slug,description,price,old_price,category_id,category_name,category_slug,images_json,featured,bestseller,available,display_order,weight_options_json,selected_weight,allow_flavour_selection,allow_custom_message,custom_message_placeholder,created_at,updated_at,sku)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
         ON CONFLICT(id) DO UPDATE SET
           name=excluded.name,
           slug=excluded.slug,
           description=excluded.description,
           price=excluded.price,
           old_price=excluded.old_price,
           category_id=excluded.category_id,
           category_name=excluded.category_name,
           category_slug=excluded.category_slug,
           images_json=excluded.images_json,
           featured=excluded.featured,
           bestseller=excluded.bestseller,
           available=excluded.available,
           display_order=excluded.display_order,
           weight_options_json=excluded.weight_options_json,
           selected_weight=excluded.selected_weight,
           allow_flavour_selection=excluded.allow_flavour_selection,
           allow_custom_message=excluded.allow_custom_message,
           custom_message_placeholder=excluded.custom_message_placeholder,
           updated_at=excluded.updated_at,
           sku=COALESCE(excluded.sku, products.sku)`
      ).bind(item.id, item.name, item.slug, item.description, item.price, item.oldPrice ?? null, item.categoryId, item.categoryName ?? null, item.categorySlug ?? null, JSON.stringify(item.images), item.featured ? 1 : 0, item.bestseller ? 1 : 0, item.available ? 1 : 0, item.displayOrder, serializeWeightOptions(item), item.selectedWeight ?? null, item.allowFlavourSelection == null ? null : item.allowFlavourSelection ? 1 : 0, item.allowCustomMessage == null ? null : item.allowCustomMessage ? 1 : 0, item.customMessagePlaceholder ?? null, item.createdAt || now, now, item.sku || null).run();
    } catch (err) {
      console.error('Product save failed.', { productId: item.id }, err);
      const diagnostic = err instanceof Error ? `${err.message} ${String(err.cause ?? '')}` : String(err);
      if (/no column named allow_flavour_selection/i.test(diagnostic)) {
        return error('Product storage needs a database migration. Please contact the administrator.', 503);
      }
      if (/unique constraint failed:\s*products\.slug/i.test(diagnostic)
        || isMysqlSlugConflict(err, 'products_slug_unique')) {
        return error('Another product already uses this URL slug. Change the product slug and try again.', 409);
      }
      return error('Product could not be saved. No changes were made. Please try again.', 500);
    }
    scheduleIndexNowSubmission(url, env, ctx, [
      ...(previousSlug ? [indexNowPageUrl(`/product/${encodeURIComponent(previousSlug)}`)] : []),
      indexNowPageUrl(`/product/${encodeURIComponent(item.slug)}`),
    ]);
    return json({ ok: true });
  }
  if (path.startsWith('products/') && method === 'DELETE') {
    const id = decodeURIComponentSafe(path.slice(9));
    if (!id) return error('Product not found.', 404);
    let previousSlug: string | undefined;
    if (canSubmitIndexNow(env, url)) {
      try {
        const existing = await env.DB.prepare('SELECT slug FROM products WHERE id = ?')
          .bind(id)
          .first<{ slug: string }>();
        if (typeof existing?.slug === 'string') previousSlug = existing.slug;
      } catch {
        console.error(JSON.stringify({ event: 'indexnow_previous_url_lookup_failed', entity: 'product' }));
      }
    }
    const result = await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
    if (result.success && previousSlug) {
      scheduleIndexNowSubmission(url, env, ctx, [
        indexNowPageUrl(`/product/${encodeURIComponent(previousSlug)}`),
      ]);
    }
    return json({ ok: true });
  }
  if (path === 'categories' && method === 'PUT' && body) {
    const item = validateCategory(body);
    if (!item) return error('Invalid category payload.', 422);
    let previousCategory: { slug: string; active?: number } | undefined;
    if (canSubmitIndexNow(env, url)) {
      try {
        const existing = await env.DB.prepare('SELECT slug, active FROM categories WHERE id = ?')
          .bind(item.id)
          .first<{ slug: string; active: number }>();
        if (typeof existing?.slug === 'string') {
          previousCategory = { slug: existing.slug, active: Number(existing.active) };
        }
      } catch {
        console.error(JSON.stringify({ event: 'indexnow_previous_url_lookup_failed', entity: 'category' }));
      }
    }
    try {
      // Never INSERT OR REPLACE here: a slug clash would silently delete the other category.
      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO categories (id,name,slug,description,image,active,display_order) VALUES (?,?,?,?,?,?,?)
           ON CONFLICT(id) DO UPDATE SET name=excluded.name, slug=excluded.slug, description=excluded.description,
             image=excluded.image, active=excluded.active, display_order=excluded.display_order`
        ).bind(item.id, item.name, item.slug, item.description, item.image, item.active ? 1 : 0, item.displayOrder),
        // Products keep a copy of the name and slug for their category links; a rename must reach them.
        env.DB.prepare('UPDATE products SET category_name = ?, category_slug = ? WHERE category_id = ?')
          .bind(item.name, item.slug, item.id),
      ]);
    } catch (err) {
      const diagnostic = err instanceof Error ? err.message : String(err);
      console.error('category_save_failed', diagnostic);
      if (/unique constraint failed:\s*categories\.slug/i.test(diagnostic)
        || isMysqlSlugConflict(err, 'categories_slug_unique')) {
        return error('Another category already uses this URL slug. Change the category slug and try again.', 409);
      }
      return error('Category could not be saved. No changes were made. Please try again.', 500);
    }
    scheduleIndexNowSubmission(url, env, ctx, [
      ...(previousCategory?.active ? [indexNowPageUrl(`/category/${encodeURIComponent(previousCategory.slug)}`)] : []),
      ...(item.active ? [indexNowPageUrl(`/category/${encodeURIComponent(item.slug)}`)] : []),
    ]);
    return json({ ok: true });
  }
  if (path.startsWith('categories/') && method === 'DELETE') {
    const id = decodeURIComponentSafe(path.slice(11));
    if (!id) return error('Category not found.', 404);
    let previousCategory: { slug: string; active?: number } | undefined;
    if (canSubmitIndexNow(env, url)) {
      try {
        const existing = await env.DB.prepare('SELECT slug, active FROM categories WHERE id = ?')
          .bind(id)
          .first<{ slug: string; active: number }>();
        if (typeof existing?.slug === 'string') {
          previousCategory = { slug: existing.slug, active: Number(existing.active) };
        }
      } catch {
        console.error(JSON.stringify({ event: 'indexnow_previous_url_lookup_failed', entity: 'category' }));
      }
    }
    const result = await env.DB.prepare('DELETE FROM categories WHERE id = ?').bind(id).run();
    if (result.success && previousCategory?.active) {
      scheduleIndexNowSubmission(url, env, ctx, [
        indexNowPageUrl(`/category/${encodeURIComponent(previousCategory.slug)}`),
      ]);
    }
    return json({ ok: true });
  }
  if (path === 'settings/store' && method === 'PUT' && body) {
    const item = validateStore(body);
    if (!item) return error('Invalid store settings payload.', 422);
    const response = await saveSetting(env, 'store', item);
    if (response.ok) {
      scheduleIndexNowSubmission(url, env, ctx, [
        indexNowPageUrl('/'),
        indexNowPageUrl('/about'),
        indexNowPageUrl('/contact'),
        indexNowPageUrl('/links'),
      ]);
    }
    return response;
  }
  if (path === 'settings/delivery' && method === 'PUT' && body) {
    const item = validateDelivery(body);
    if (!item) return error('Invalid delivery settings payload.', 422);
    const response = await saveSetting(env, 'delivery', item);
    if (response.ok) {
      scheduleIndexNowSubmission(url, env, ctx, [
        indexNowPageUrl('/contact'),
        indexNowPageUrl('/shipping-and-delivery'),
      ]);
    }
    return response;
  }
  if (path === 'homepage/config' && method === 'PUT' && body) {
    const item = validateHomepage(body);
    if (!item) return error('Invalid homepage payload.', 422);
    const response = await saveSetting(env, 'homepage', item);
    if (response.ok) scheduleIndexNowSubmission(url, env, ctx, [indexNowPageUrl('/')]);
    return response;
  }

  return null;
}
