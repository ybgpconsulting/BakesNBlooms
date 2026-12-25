/// <reference types="@cloudflare/workers-types" />
/**
 * Data the page would otherwise fetch right after loading, sent inside the HTML. The app starts with the
 * live catalogue instead of showing built-in sample products while four API requests run.
 * src/services/serverData.ts reads it.
 */

import { INITIAL_CATEGORIES, INITIAL_DELIVERY_SETTINGS, INITIAL_HOMEPAGE_CONFIG, INITIAL_SETTINGS } from '../../src/data/initialData';
import type { Env } from '../config';
import { currentGoogleRating } from '../google-rating';
import { categoryFromRow, productFromRow, setting } from '../store';

/** Pages that show products. Others skip the catalogue to stay small. */
const CATALOGUE_PAGES = /^\/(?:$|shop$|cart$|about$|category\/|product\/)/;
/** A catalogue bigger than this is left to the API so it cannot slow the first paint. */
const MAX_CATALOGUE_CHARS = 600_000;

/** Returns null when the live data cannot be read; the app then loads it from the API as usual. */
export async function buildPageData(env: Env, pathname: string): Promise<string | null> {
  try {
    const [settings, delivery, homepage, categoryRows, productRows, rating] = await Promise.all([
      setting(env, 'store', INITIAL_SETTINGS),
      setting(env, 'delivery', INITIAL_DELIVERY_SETTINGS),
      setting(env, 'homepage', INITIAL_HOMEPAGE_CONFIG),
      env.DB.prepare('SELECT * FROM categories ORDER BY display_order ASC, name ASC').all<Record<string, unknown>>(),
      CATALOGUE_PAGES.test(pathname)
        ? env.DB.prepare('SELECT * FROM products ORDER BY display_order ASC, name ASC').all<Record<string, unknown>>()
        : null,
      currentGoogleRating(env),
    ]);
    // An empty table means the starter catalogue has not been added yet; the API adds it on first use.
    const products = productRows?.results.length ? JSON.stringify(productRows.results.map(productFromRow)) : null;
    const shared = JSON.stringify({
      settings,
      delivery,
      homepage,
      rating,
      categories: categoryRows.results.length ? categoryRows.results.map(categoryFromRow) : INITIAL_CATEGORIES,
    });
    const json = products && products.length <= MAX_CATALOGUE_CHARS ? `${shared.slice(0, -1)},"products":${products}}` : shared;
    return json.replace(/</g, '\\u003c');
  } catch (err) {
    console.warn('Page data lookup failed; the browser will use the API.', err instanceof Error ? err.message : err);
    return null;
  }
}

export function injectPageData(html: string, json: string): string {
  return html.replace('</body>', () => `<script type="application/json" id="bnb-page-data">${json}</script>\n  </body>`);
}

/** Which page component a path loads; keys match the route-chunk list written by vite.config.ts. */
function pageName(pathname: string): string {
  if (pathname === '/') return 'HomePage';
  if (pathname === '/shop') return 'ShopPage';
  if (pathname === '/cart') return 'CartPage';
  if (pathname === '/about') return 'AboutPage';
  if (pathname === '/contact') return 'ContactPage';
  if (pathname === '/links') return 'LinksPage';
  if (pathname.startsWith('/category/')) return 'CategoryPage';
  if (pathname.startsWith('/product/')) return 'ProductDetailPage';
  if (/^\/(privacy-policy|terms-and-conditions|shipping-and-delivery|returns-policy|refund-policy|cancellation-and-refund-policy)$/.test(pathname)) return 'LegalPage';
  return '';
}

/** Swaps the build's route-chunk list for preload links, so the page's code downloads alongside the main bundle. */
export function injectRoutePreloads(html: string, pathname: string): string {
  return html.replace(/\s*<script type="application\/json" id="bnb-route-chunks">([\s\S]*?)<\/script>/, (_match, json: string) => {
    try {
      const files = (JSON.parse(json) as Record<string, string[]>)[pageName(pathname)] ?? [];
      return files
        .filter((file) => /^\/assets\/[\w.-]+\.js$/.test(file))
        .map((file) => `\n    <link rel="modulepreload" crossorigin href="${file}" />`)
        .join('');
    } catch {
      return '';
    }
  });
}
