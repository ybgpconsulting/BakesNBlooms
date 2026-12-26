/// <reference types="@cloudflare/workers-types" />
/** Server-side SEO entry point: picks the per-route renderer in ./ssr/ and applies staging noindex rewriting. */

import { type Env, PRODUCTION_ORIGIN, workerPublicOrigin } from './config';
import { buildHomeMarkdown } from './feeds';
import { type SsrContext, htmlResponse } from './ssr/html';
import { buildPageData, injectPageData, injectRoutePreloads } from './ssr/page-data';
import { renderCategoryPage } from './ssr/category';
import { renderCartPage, renderHomePage } from './ssr/home';
import { renderProductPage } from './ssr/product';
import { renderStaticOrNotFoundPage } from './ssr/static-pages';
import { buildSiteGraph, replaceSiteGraph } from './ssr/site-schema';
import { setting } from './store';
import { INITIAL_DELIVERY_SETTINGS, INITIAL_SETTINGS } from '../src/data/initialData';
import { normalizeStoreSeoSettings } from '../src/utils/localSeo';

export { escapeHtml, htmlResponse, injectSsrMeta, replaceRootContent } from './ssr/html';

export async function handleHtmlWithSsrSeo(request: Request, env: Env, url: URL): Promise<Response> {
  if (url.pathname === '/' && acceptsMarkdown(request.headers.get('accept'))) {
    return buildHomeMarkdown(env);
  }
  const assetRes = await env.ASSETS.fetch(request);
  const contentType = assetRes.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) {
    return assetRes;
  }

  let response: Response;
  try {
    const html = await assetRes.clone().text();
    response = await renderHtmlWithSsrSeo(assetRes, html, env, url);
  } catch (err) {
    console.error(`SSR SEO rendering failed for ${url.pathname}; returning the original asset response.`, err);
    response = assetRes;
  }
  if (!env.PUBLIC_ORIGIN) return response;

  const publicOrigin = workerPublicOrigin(env);
  const html = (await response.text()).split(PRODUCTION_ORIGIN).join(publicOrigin);
  const robotsMetaPattern = /<meta\s+name=["'](robots|googlebot|bingbot)["']\s+content=["'][^"']*["']\s*\/?>/gi;
  let replacedRobotsMeta = false;
  let stagingHtml = html.replace(robotsMetaPattern, (_match, name: string) => {
    replacedRobotsMeta = true;
    return `<meta name="${name.toLowerCase()}" content="noindex,nofollow" />`;
  });
  if (!replacedRobotsMeta) {
    stagingHtml = stagingHtml.replace('</head>', '<meta name="robots" content="noindex,nofollow" /></head>');
  }
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  headers.delete('content-encoding');
  headers.delete('etag');
  headers.set('x-robots-tag', 'noindex, nofollow');
  return new Response(stagingHtml, { status: response.status, statusText: response.statusText, headers });
}

function acceptsMarkdown(accept: string | null): boolean {
  return Boolean(accept?.split(',').some((mediaType) => {
    const [type, ...parameters] = mediaType.trim().split(';');
    return type.trim().toLowerCase() === 'text/markdown'
      && !parameters.some((parameter) => /^\s*q\s*=\s*0(?:\.0*)?\s*$/i.test(parameter));
  }));
}

export async function renderHtmlWithSsrSeo(assetRes: Response, sourceHtml: string, env: Env, url: URL): Promise<Response> {
  const publicOrigin = workerPublicOrigin(env);
  let html = sourceHtml;
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const ctx = (): SsrContext => ({ assetRes, html, env, url, pathname, publicOrigin });

  // Admin routes: enforce noindex, nofollow
  if (pathname.startsWith('/admin')) {
    html = injectRoutePreloads(html, pathname);
    html = html.replace(/<meta\s+name=["'](?:googlebot|bingbot)["'][^>]*>\s*/gi, '');
    html = html.replace(
      /<meta\s+name=["']robots["']\s+content=["'][^"']*["']\s*\/?>/i,
      '<meta name="robots" content="noindex,nofollow" />'
    );
    return htmlResponse(assetRes, html, assetRes.status, assetRes.statusText, url);
  }

  // Site-wide business schema from the saved settings (falls back to index.html's static copy).
  try {
    const [store, delivery] = await Promise.all([
      setting(env, 'store', INITIAL_SETTINGS),
      setting(env, 'delivery', INITIAL_DELIVERY_SETTINGS),
    ]);
    html = replaceSiteGraph(html, buildSiteGraph(normalizeStoreSeoSettings(store), delivery, publicOrigin));
  } catch (err) {
    console.warn('Site schema lookup failed; keeping the static fallback.', err);
  }

  html = injectRoutePreloads(html, pathname);
  const pageData = await buildPageData(env, pathname);
  if (pageData) html = injectPageData(html, pageData);

  // Product detail pages
  if (pathname.startsWith('/product/')) {
    const response = await renderProductPage(ctx());
    if (response) return response;
  }

  // Category pages
  if (pathname.startsWith('/category/')) {
    const response = await renderCategoryPage(ctx());
    if (response) return response;
  }

  if (pathname === '/') return renderHomePage(ctx());
  if (pathname === '/cart') return renderCartPage(ctx());
  return renderStaticOrNotFoundPage(ctx());
}
