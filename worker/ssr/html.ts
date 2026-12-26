/// <reference types="@cloudflare/workers-types" />
/** HTML helpers for SSR: escaping, meta/JSON-LD injection, and the hardened HTML response. */

import { type Env } from '../config';

export interface SsrContext {
  assetRes: Response;
  html: string;
  env: Env;
  url: URL;
  pathname: string;
  publicOrigin: string;
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function replaceRootContent(html: string, bodyHtml: string): string {
  const rootOpen = /<div\b(?=[^>]*\bid=["']root["'])[^>]*>/i.exec(html);
  if (!rootOpen) return html;

  const contentStart = rootOpen.index + rootOpen[0].length;
  const divTagPattern = /<\/?div\b[^>]*>/gi;
  divTagPattern.lastIndex = contentStart;
  let depth = 1;
  let tag: RegExpExecArray | null;

  while ((tag = divTagPattern.exec(html))) {
    depth += /^<\/div/i.test(tag[0]) ? -1 : 1;
    if (depth === 0) {
      return `${html.slice(0, contentStart)}\n${bodyHtml}\n${html.slice(tag.index)}`;
    }
  }

  return html;
}

export function injectSsrMeta(
  html: string,
  meta: {
    title: string;
    description: string;
    canonical?: string;
    image?: string;
    imageAlt?: string;
    type?: string;
    robots?: string;
    schema?: Record<string, unknown>;
    bodyHtml?: string;
    /** Image to fetch at high priority (the page's LCP). */
    preloadImage?: { href: string; srcset?: string; sizes?: string };
  }
): string {
  let result = html;
  // Replacements go through a function, so "$" sequences in a product name are never treated as patterns.
  const swap = (pattern: RegExp | string, value: string) => {
    result = result.replace(pattern, () => value);
  };

  if (meta.preloadImage) {
    const { href, srcset, sizes } = meta.preloadImage;
    const responsive = srcset ? ` imagesrcset="${escapeHtml(srcset)}"${sizes ? ` imagesizes="${escapeHtml(sizes)}"` : ''}` : '';
    swap('</title>', `</title>\n    <link rel="preload" as="image" href="${escapeHtml(href)}"${responsive} fetchpriority="high" />`);
  }

  swap(/<title>.*?<\/title>/i, `<title>${escapeHtml(meta.title)}</title>`);
  swap(/<meta\s+name=["']description["']\s+content=["'][^"']*["']\s*\/?>/i, `<meta name="description" content="${escapeHtml(meta.description)}" />`);
  swap(/<meta\s+name=["']keywords["'][^>]*\/?>/i, '');
  if (meta.canonical) {
    swap(/<link\s+rel=["']canonical["']\s+href=["'][^"']*["']\s*\/?>/i, `<link rel="canonical" href="${escapeHtml(meta.canonical)}" />`);
  } else {
    swap(/<link\s+rel=["']canonical["'][^>]*\/?>/i, '');
  }
  if (meta.robots) {
    swap(/<meta\s+name=["']robots["']\s+content=["'][^"']*["']\s*\/?>/i, `<meta name="robots" content="${escapeHtml(meta.robots)}" />`);
    // Crawler-specific tags would contradict a page-level rule.
    swap(/<meta\s+name=["']googlebot["'][^>]*>\s*/i, '');
    swap(/<meta\s+name=["']bingbot["'][^>]*>\s*/i, '');
  }

  swap(/<meta\s+property=["']og:title["']\s+content=["'][^"']*["']\s*\/?>/i, `<meta property="og:title" content="${escapeHtml(meta.title)}" />`);
  swap(/<meta\s+property=["']og:description["']\s+content=["'][^"']*["']\s*\/?>/i, `<meta property="og:description" content="${escapeHtml(meta.description)}" />`);
  if (meta.canonical) {
    swap(/<meta\s+property=["']og:url["']\s+content=["'][^"']*["']\s*\/?>/i, `<meta property="og:url" content="${escapeHtml(meta.canonical)}" />`);
  } else {
    swap(/<meta\s+property=["']og:url["'][^>]*\/?>/i, '');
  }
  if (meta.image) {
    swap(/<meta\s+property=["']og:image["']\s+content=["'][^"']*["']\s*\/?>/i, `<meta property="og:image" content="${escapeHtml(meta.image)}" />`);
    swap(/<meta\s+property=["']og:image:secure_url["']\s+content=["'][^"']*["']\s*\/?>/i, `<meta property="og:image:secure_url" content="${escapeHtml(meta.image)}" />`);
  }
  if (meta.image) {
    // The size and type in index.html describe the default share image only.
    swap(/<meta\s+property=["']og:image:type["'][^>]*>\s*/i, '');
    swap(/<meta\s+property=["']og:image:width["'][^>]*>\s*/i, '');
    swap(/<meta\s+property=["']og:image:height["'][^>]*>\s*/i, '');
  }
  if (meta.imageAlt) {
    swap(/<meta\s+property=["']og:image:alt["']\s+content=["'][^"']*["']\s*\/?>/i, `<meta property="og:image:alt" content="${escapeHtml(meta.imageAlt)}" />`);
  }
  if (meta.type) {
    swap(/<meta\s+property=["']og:type["']\s+content=["'][^"']*["']\s*\/?>/i, `<meta property="og:type" content="${escapeHtml(meta.type)}" />`);
  }

  swap(/<meta\s+name=["']twitter:title["']\s+content=["'][^"']*["']\s*\/?>/i, `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`);
  swap(/<meta\s+name=["']twitter:description["']\s+content=["'][^"']*["']\s*\/?>/i, `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`);
  if (meta.image) {
    swap(/<meta\s+name=["']twitter:image["']\s+content=["'][^"']*["']\s*\/?>/i, `<meta name="twitter:image" content="${escapeHtml(meta.image)}" />`);
  }
  if (meta.imageAlt) {
    swap(/<meta\s+name=["']twitter:image:alt["']\s+content=["'][^"']*["']\s*\/?>/i, `<meta name="twitter:image:alt" content="${escapeHtml(meta.imageAlt)}" />`);
  }

  if (meta.schema) {
    const schemaJson = JSON.stringify(meta.schema).replace(/</g, '\\u003c');
    const schemaScript = `\n    <!-- Server-rendered JSON-LD schema for ${escapeHtml(meta.title)} -->\n    <script type="application/ld+json" id="server-page-schema">${schemaJson}</script>\n  `;
    swap('</head>', `${schemaScript}</head>`);
  }

  if (meta.bodyHtml) {
    result = replaceRootContent(result, meta.bodyHtml);
  }

  return result;
}

export function htmlResponse(
  assetRes: Response,
  html: string,
  status = assetRes.status,
  statusText = assetRes.statusText,
  url?: URL
): Response {
  const headers = new Headers(assetRes.headers);
  headers.delete('content-length');
  headers.delete('content-encoding');
  headers.delete('etag');
  headers.set('content-type', 'text/html; charset=utf-8');
  headers.set('x-content-type-options', 'nosniff');
  if (url?.pathname === '/') {
    // "/" answers with Markdown or HTML depending on Accept, so a shared cache must keep them apart.
    headers.append('vary', 'Accept');
    headers.set('link', '</llms.txt>; rel="alternate"; type="text/plain", </>; rel="alternate"; type="text/markdown"');
  }
  headers.set('x-frame-options', 'SAMEORIGIN');
  const qrImageSource = url?.pathname.startsWith('/admin/')
    ? ' https://api.qrserver.com/v1/create-qr-code/'
    : '';
  headers.set('content-security-policy', `default-src 'self'; img-src 'self' data: https://images.unsplash.com https://images.pexels.com https://plus.unsplash.com https://cdn.simpleicons.org${qrImageSource} https://tile.openstreetmap.org https://b.zmtcdn.com https://www.google-analytics.com https://analytics.google.com https://*.clarity.ms https://c.bing.com; script-src 'self' https://static.cloudflareinsights.com https://www.googletagmanager.com https://*.clarity.ms; style-src 'self'; style-src-elem 'self'; style-src-attr 'unsafe-inline'; font-src 'self' data:; connect-src 'self' https://api.whatsapp.com https://cloudflareinsights.com https://www.google-analytics.com https://analytics.google.com https://region1.google-analytics.com https://*.clarity.ms https://c.bing.com; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests`);
  headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=(self)');
  return new Response(html, { status, statusText, headers });
}
