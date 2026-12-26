/// <reference types="@cloudflare/workers-types" />
/** Worker entry point: routes each request to feeds, API, media or SSR HTML. */

import { applyPublicWriteRateLimit, error, hasAllowedRequestOrigin, withCors, withLongCacheForVersionedAssets, withSecurityHeaders } from './http';
import { buildArdManifest, buildGoogleShoppingFeed, buildLlms, buildSitemap, robotsResponse } from './feeds';
import { handleApi } from './api';
import { handleMedia } from './media';
import { handleHtmlWithSsrSeo } from './ssr';
import { handleIndexNowKeyRequest } from './indexnow';
import { handleMcpRequest, mcpServerCardResponse } from './mcp';
import { syncGoogleRatingIfDue } from './google-rating';
import { seedIfEmpty } from './store';
import { type Env, PRODUCTION_ORIGIN, workerPublicOrigin } from './config';

export default { async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  try {
    if (env.GOOGLE_BUSINESS_LOCATION) ctx.waitUntil(syncGoogleRatingIfDue(env));
    const publicOrigin = workerPublicOrigin(env);
    const isStaging = Boolean(env.PUBLIC_ORIGIN);
    if (url.pathname === '/.well-known/mcp/server-card.json') {
      return withSecurityHeaders(mcpServerCardResponse(request, env), url);
    }
    if (url.pathname === '/api/mcp') {
      return withSecurityHeaders(await handleMcpRequest(request, env), url);
    }
    if (/^\/[A-Za-z0-9-]{8,128}\.txt$/.test(url.pathname)) {
      const keyResponse = !isStaging && url.origin === PRODUCTION_ORIGIN
        ? handleIndexNowKeyRequest(url.pathname, request.method, env.INDEXNOW_KEY)
        : null;
      return withSecurityHeaders(keyResponse || error('Not found', 404), url);
    }
    if (url.pathname === '/.well-known/ard.json') {
      if (!['GET', 'HEAD'].includes(request.method)) {
        return withSecurityHeaders(
          new Response(null, { status: 405, headers: { allow: 'GET, HEAD', 'cache-control': 'no-store' } }),
          url
        );
      }
      const response = buildArdManifest(env);
      return withSecurityHeaders(
        request.method === 'HEAD'
          ? new Response(null, { status: response.status, headers: response.headers })
          : response,
        url
      );
    }
    if (url.pathname === '/feeds/google-shopping.xml') {
      const response = request.method === 'GET'
        ? await buildGoogleShoppingFeed(env)
        : new Response(null, {
          status: 405,
          headers: { allow: 'GET', 'cache-control': 'no-store' },
        });
      return withSecurityHeaders(response, url);
    }
    if (
      url.pathname === '/sitemap.xml'
      && (request.method === 'GET' || (isStaging && request.method === 'HEAD'))
    ) {
      const response = await buildSitemap(env);
      return withSecurityHeaders(
        request.method === 'HEAD' ? new Response(null, { status: response.status, headers: response.headers }) : response,
        url
      );
    }
    if (
      url.pathname === '/robots.txt'
      && (request.method === 'GET' || (isStaging && request.method === 'HEAD'))
    ) {
      const response = robotsResponse(publicOrigin, isStaging);
      return withSecurityHeaders(
        request.method === 'HEAD' ? new Response(null, { status: response.status, headers: response.headers }) : response,
        url
      );
    }
    if (url.pathname === '/llms.txt' && request.method === 'GET') return withSecurityHeaders(await buildLlms(env), url);
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/') || url.pathname === '/api') {
      if (request.method === 'OPTIONS') return withSecurityHeaders(withCors(new Response(null, { status: 204 }), request, env), url);
      if (
        url.pathname.startsWith('/api')
        && !['GET', 'HEAD'].includes(request.method)
        && !hasAllowedRequestOrigin(request, env, url)
      ) {
        return withSecurityHeaders(withCors(error('Request origin is not allowed.', 403), request, env), url);
      }
      const normalizedPath = url.pathname.replace(/\/+$/, '') || '/';
      if (
        request.method === 'POST'
        && ['/api/privacy/data-request', '/api/marketing/unsubscribe', '/api/orders'].includes(normalizedPath)
      ) {
        const rateLimitResponse = await applyPublicWriteRateLimit(request, env, normalizedPath);
        if (rateLimitResponse) return withSecurityHeaders(withCors(rateLimitResponse, request, env), url);
      }
      const isIndexNowSubmission = normalizedPath === '/api/admin/indexnow/submit';
      if ((url.pathname.startsWith('/api/') || url.pathname === '/api') && !isIndexNowSubmission) {
        await seedIfEmpty(env);
      }
      const isMedia = url.pathname.startsWith('/media/') || normalizedPath === '/api/media' || normalizedPath === '/api/media/upload';
      const response = isMedia
        ? await handleMedia(request, env, url, ctx)
        : await handleApi(request, env, url, ctx);
      return withSecurityHeaders(withCors(response, request, env), url);
    }
    const isStaticAsset = /\.(?:js|css|png|jpg|jpeg|gif|svg|ico|webp|avif|woff|woff2|ttf|eot|json|map|txt|xml)$/i.test(url.pathname);
    if (!isStaticAsset && request.method === 'GET') {
      return withSecurityHeaders(await handleHtmlWithSsrSeo(request, env, url), url);
    }
    const assetResponse = await env.ASSETS.fetch(request);
    // The single-page fallback answers unknown paths with index.html. For a missing script or image
    // that would be a broken 200 (cached for a year under /assets/), so report it as missing.
    if (isStaticAsset && assetResponse.ok && assetResponse.headers.get('content-type')?.includes('text/html')) {
      return withSecurityHeaders(new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } }), url);
    }
    return withSecurityHeaders(withLongCacheForVersionedAssets(assetResponse, url), url);
  } catch (err) {
    console.error(err);
    return withSecurityHeaders(error('Internal server error', 500), url);
  }
} };
