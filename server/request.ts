/** Turns a Node request into the Fetch request the backend expects, using only proxy headers that can be trusted. */

import type { IncomingMessage } from 'node:http';
import { isIP } from 'node:net';
import { Readable } from 'node:stream';

/** Loopback, private and link-local peers are the host's own proxy; anything else is a direct visitor. */
export function isInternalAddress(address: string | undefined): boolean {
  if (!address) return true; // Unix sockets have no address and are only reachable from the same machine.
  const ip = address.replace(/^::ffff:/i, '').toLowerCase();
  return ip === '::1' || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip) || /^(f[cd]|fe80:)/.test(ip);
}

function headerValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value.join(',') : value ?? '';
}

/**
 * The visitor's address for rate limits. X-Forwarded-For is read from the right, because a visitor
 * can put anything at the left end.
 */
export function clientAddress(req: IncomingMessage, trustedProxyHops: number): string {
  const peer = req.socket.remoteAddress?.replace(/^::ffff:/i, '');
  if (!isInternalAddress(peer)) return peer!;
  const forwarded = headerValue(req.headers['x-forwarded-for']).split(',').map((part) => part.trim()).filter(Boolean);
  const candidate = forwarded[Math.max(0, forwarded.length - trustedProxyHops)] ?? headerValue(req.headers['x-real-ip']).trim();
  return candidate && isIP(candidate) ? candidate : peer || 'unknown';
}

/** Null when the Host header is missing or malformed. */
export function requestUrl(req: IncomingMessage, productionHostname: string): URL | null {
  const behindProxy = isInternalAddress(req.socket.remoteAddress);
  let host = headerValue(req.headers.host).trim().toLowerCase();
  const forwardedHost = headerValue(req.headers['x-forwarded-host']).split(',')[0].trim().toLowerCase();
  if (behindProxy && forwardedHost && /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host)) host = forwardedHost;
  if (!/^(\[[0-9a-f:]+\]|[a-z0-9.-]+)(:\d{1,5})?$/.test(host)) return null;
  const forwardedProto = behindProxy ? headerValue(req.headers['x-forwarded-proto']).split(',')[0].trim().toLowerCase() : '';
  const hostname = host.replace(/:\d+$/, '');
  // A proxy that says nothing about the scheme is assumed to terminate HTTPS for the live domain.
  const isLiveDomain = hostname === productionHostname || hostname === `www.${productionHostname}`;
  const protocol = forwardedProto === 'https' || forwardedProto === 'http' ? forwardedProto : isLiveDomain ? 'https' : 'http';
  try {
    const target = req.url?.startsWith('/') ? req.url : '/';
    // Built from a fixed origin so a path such as "//evil.example" stays a path.
    const url = new URL(`${protocol}://${host}`);
    const [pathname, ...query] = target.split('?');
    url.pathname = pathname;
    url.search = query.length ? `?${query.join('?')}` : '';
    return url;
  } catch {
    return null;
  }
}

const DROPPED_HEADERS = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'expect', 'te', 'trailer', 'host', 'cf-connecting-ip']);

export function toFetchRequest(req: IncomingMessage, url: URL, clientIp: string, method = req.method ?? 'GET'): Request {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined || DROPPED_HEADERS.has(name)) continue;
    headers.set(name, headerValue(value));
  }
  // The backend reads the visitor address from this header; the visitor's own copy was dropped above.
  headers.set('CF-Connecting-IP', clientIp);
  const hasBody = method !== 'GET' && method !== 'HEAD';
  return new Request(url, {
    method,
    headers,
    ...(hasBody ? { body: Readable.toWeb(req) as ReadableStream<Uint8Array>, duplex: 'half' } : {}),
  } as RequestInit);
}
