/// <reference types="@cloudflare/workers-types" />
/** HTTP helpers: JSON responses, body limits, CORS/Origin checks, rate limiting and security headers. */

import { isRecord, mediaKey } from './validation';
import { type Env, MAX_JSON_BYTES, PRODUCTION_HOSTNAME, UUID_PATTERN } from './config';

export class RequestBodyError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  });
}

export function error(message: string, status = 400): Response {
  return json({ error: message }, status);
}


export function allowedOrigin(request: Request, env: Env): string | null {
  const origin = request.headers.get('Origin');
  if (!origin) return null;
  if (env.CORS_ORIGIN) {
    const configuredOrigins = env.CORS_ORIGIN.split(',').map((value) => value.trim()).filter(Boolean);
    return configuredOrigins.includes(origin) ? origin : null;
  }
  const hostname = new URL(request.url).hostname;
  if (hostname !== 'localhost' && hostname !== '127.0.0.1') return null;
  const devOrigins = ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:5173', 'http://127.0.0.1:5173'];
  return devOrigins.includes(origin) ? origin : null;
}

export function hasAllowedRequestOrigin(request: Request, env: Env, url: URL): boolean {
  const origin = request.headers.get('Origin');
  return !origin || origin === url.origin || allowedOrigin(request, env) === origin;
}

export function hasAllowedAdminRequestOrigin(request: Request, env: Env, url: URL): boolean {
  return request.headers.has('Origin') && hasAllowedRequestOrigin(request, env, url);
}

export function withCors(response: Response, request: Request, env: Env): Response {
  const origin = allowedOrigin(request, env);
  if (!origin) return response;
  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Access-Control-Allow-Credentials', 'true');
  headers.set('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type');
  headers.append('Vary', 'Origin');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export async function readBodyBytes(request: Request, maxBytes: number): Promise<Uint8Array> {
  const contentLength = request.headers.get('content-length');
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) throw new RequestBodyError('Invalid content length.', 400);
    const declaredLength = Number(contentLength);
    if (!Number.isSafeInteger(declaredLength)) throw new RequestBodyError('Invalid content length.', 400);
    if (declaredLength > maxBytes) throw new RequestBodyError('Payload too large.', 413);
  }

  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new RequestBodyError('Payload too large.', 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export async function readJson<T>(request: Request): Promise<T> {
  const bytes = await readBodyBytes(request, MAX_JSON_BYTES);
  try {
    const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!isRecord(value)) throw new RequestBodyError('A JSON object is required.', 400);
    return value as T;
  } catch (err) {
    if (err instanceof RequestBodyError) throw err;
    throw new RequestBodyError('Invalid JSON payload.', 400);
  }
}

export function invalidBodyResponse(err: unknown, message: string): Response {
  return error(message, err instanceof RequestBodyError ? err.status : 400);
}

export function resolveIdempotencyKey(value: unknown): string | null {
  if (value === undefined) return crypto.randomUUID();
  return typeof value === 'string' && UUID_PATTERN.test(value) ? value.toLowerCase() : null;
}

export async function applyPublicWriteRateLimit(request: Request, env: Env, route: string): Promise<Response | null> {
  const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
  const result = await env.PUBLIC_WRITE_RATE_LIMITER.limit({ key: `${route}:${clientIp}`.slice(0, 350) });
  return result.success ? null : error('Too many requests. Please try again later.', 429);
}


/** Rows per page of the admin queues (orders, privacy requests, opt-outs). */
export const ADMIN_PAGE_SIZE = 200;

/** Reads ?offset= for the admin queues; anything invalid means the first page. */
export function adminPageOffset(url: URL): number {
  const offset = Number(url.searchParams.get('offset') || 0);
  return Number.isSafeInteger(offset) && offset > 0 && offset <= 1_000_000 ? offset : 0;
}

export function noStore(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set('cache-control', 'no-store');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/**
 * Vite puts a content hash in every /assets/ file name and /fonts/ files never change in place,
 * so browsers can keep them for a year instead of revalidating on every visit.
 */
export function withLongCacheForVersionedAssets(response: Response, url: URL): Response {
  const isVersioned = url.pathname.startsWith('/assets/') || url.pathname.startsWith('/fonts/');
  if (!isVersioned || !response.ok) return response;
  const headers = new Headers(response.headers);
  headers.set('cache-control', 'public, max-age=31536000, immutable');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export function withSecurityHeaders(response: Response, url: URL): Response {
  const headers = new Headers(response.headers);
  headers.set('x-content-type-options', 'nosniff');
  headers.set('x-frame-options', 'SAMEORIGIN');
  headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=(self)');
  if (url.hostname === PRODUCTION_HOSTNAME && url.protocol === 'https:') {
    headers.set('strict-transport-security', 'max-age=31536000');
  } else {
    headers.delete('strict-transport-security');
  }
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    if (!headers.has('cache-control')) headers.set('cache-control', 'no-store');
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export function decodeURIComponentSafe(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export function mediaKeyFromPath(value: string): string | null {
  const decoded = decodeURIComponentSafe(value);
  return decoded === null ? null : mediaKey(decoded);
}
