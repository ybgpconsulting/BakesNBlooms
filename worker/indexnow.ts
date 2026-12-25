import { PRODUCTION_ORIGIN } from '../src/utils/seo';

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
export const INDEXNOW_MAX_URLS_PER_REQUEST = 10000;

const INDEXNOW_KEY_PATTERN = /^[A-Za-z0-9-]{8,128}$/;
const PENDING_CACHE_SECONDS = 30;
const SUCCESS_CACHE_SECONDS = 300;
const REQUEST_TIMEOUT_MS = 5000;
const MAX_ATTEMPTS = 2;
const RETRY_DELAY_MS = 200;
const STATIC_PUBLIC_PATHS = new Set([
  '/',
  '/shop',
  '/about',
  '/contact',
  '/links',
  '/shipping-and-delivery',
  '/returns-policy',
  '/terms-and-conditions',
  '/privacy-policy',
]);

interface IndexNowCache {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
  delete(request: Request): Promise<boolean>;
}

interface IndexNowOptions {
  cache?: IndexNowCache;
  fetcher?: typeof fetch;
  logger?: Pick<Console, 'error'>;
  timeoutMs?: number;
  retryDelayMs?: number;
}

export interface IndexNowSubmissionResult {
  acceptedUrlCount: number;
  duplicateUrlCount: number;
  failedUrlCount: number;
}

export function isValidIndexNowKey(key: string | undefined): key is string {
  return typeof key === 'string' && INDEXNOW_KEY_PATTERN.test(key);
}

export function handleIndexNowKeyRequest(
  pathname: string,
  method: string,
  key: string | undefined
): Response | null {
  if (!isValidIndexNowKey(key) || pathname !== `/${key}.txt`) return null;

  const headers = {
    'cache-control': 'no-store',
    'content-type': 'text/plain; charset=utf-8',
    'x-content-type-options': 'nosniff',
  };
  if (method === 'HEAD') return new Response(null, { headers });
  if (method === 'GET') return new Response(key, { headers });
  return new Response(null, { status: 405, headers: { ...headers, allow: 'GET, HEAD' } });
}

export function isAllowedIndexNowUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }

  if (
    url.origin !== PRODUCTION_ORIGIN
    || url.username
    || url.password
    || url.search
    || url.hash
  ) {
    return false;
  }

  return STATIC_PUBLIC_PATHS.has(url.pathname)
    || /^\/category\/[^/]+$/.test(url.pathname)
    || /^\/product\/[^/]+$/.test(url.pathname);
}

export function extractIndexNowSitemapUrls(xml: string): string[] {
  const urls: string[] = [];
  for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const url = match[1]
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
    if (isAllowedIndexNowUrl(url)) urls.push(url);
  }
  return [...new Set(urls)];
}

function logFailure(logger: Pick<Console, 'error'>, fields: Record<string, string | number>): void {
  logger.error(JSON.stringify({ event: 'indexnow_submission_failed', ...fields }));
}

async function cacheKeyRequest(url: string): Promise<Request> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url));
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return new Request(`${PRODUCTION_ORIGIN}/__indexnow-dedupe/${hash}`);
}

async function setCacheEntry(
  cache: IndexNowCache,
  request: Request,
  seconds: number,
  logger: Pick<Console, 'error'>
): Promise<void> {
  try {
    await cache.put(
      request,
      new Response('1', { headers: { 'cache-control': `public, max-age=${seconds}` } })
    );
  } catch {
    logFailure(logger, { stage: 'dedupe_cache_write' });
  }
}

async function deleteCacheEntry(
  cache: IndexNowCache,
  request: Request,
  logger: Pick<Console, 'error'>
): Promise<void> {
  try {
    await cache.delete(request);
  } catch {
    logFailure(logger, { stage: 'dedupe_cache_delete' });
  }
}

async function postUrlBatch(
  key: string,
  urls: string[],
  fetcher: typeof fetch,
  logger: Pick<Console, 'error'>,
  timeoutMs: number,
  retryDelayMs: number
): Promise<boolean> {
  let lastStatus: number | undefined;
  let failureReason = 'network_error';
  let attemptsMade = 0;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    attemptsMade = attempt;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetcher(INDEXNOW_ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json; charset=utf-8' },
        body: JSON.stringify({
          host: new URL(PRODUCTION_ORIGIN).hostname,
          key,
          keyLocation: `${PRODUCTION_ORIGIN}/${key}.txt`,
          urlList: urls,
        }),
        signal: controller.signal,
      });
      lastStatus = response.status;
      if (response.status === 200 || response.status === 202) return true;
      failureReason = 'http_error';
      if (response.status !== 429 && response.status < 500) break;
    } catch (error) {
      failureReason = error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError')
        ? 'timeout'
        : 'network_error';
    } finally {
      clearTimeout(timeout);
    }

    if (attempt < MAX_ATTEMPTS) {
      await new Promise<void>((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }

  logFailure(logger, {
    attempts: attemptsMade,
    ...(lastStatus === undefined ? {} : { status: lastStatus }),
    reason: failureReason,
    urlCount: urls.length,
  });
  return false;
}

export async function submitIndexNowUrls(
  candidates: Iterable<string>,
  key: string | undefined,
  options: IndexNowOptions = {}
): Promise<IndexNowSubmissionResult> {
  const logger = options.logger || console;
  const fetcher = options.fetcher || fetch;
  const urls = [...new Set(Array.from(candidates).filter(isAllowedIndexNowUrl))];
  const result: IndexNowSubmissionResult = {
    acceptedUrlCount: 0,
    duplicateUrlCount: 0,
    failedUrlCount: 0,
  };

  if (urls.length === 0) return result;
  if (!isValidIndexNowKey(key)) {
    logFailure(logger, { reason: 'key_not_configured', urlCount: urls.length });
    result.failedUrlCount = urls.length;
    return result;
  }

  const cache = options.cache;
  const cacheRequests = new Map<string, Request>();
  const urlsToSubmit: string[] = [];
  for (const url of urls) {
    if (!cache) {
      urlsToSubmit.push(url);
      continue;
    }

    try {
      const request = await cacheKeyRequest(url);
      if (await cache.match(request)) {
        result.duplicateUrlCount++;
        continue;
      }
      cacheRequests.set(url, request);
      await setCacheEntry(cache, request, PENDING_CACHE_SECONDS, logger);
      urlsToSubmit.push(url);
    } catch {
      logFailure(logger, { stage: 'dedupe_cache_read' });
      urlsToSubmit.push(url);
    }
  }

  for (let offset = 0; offset < urlsToSubmit.length; offset += INDEXNOW_MAX_URLS_PER_REQUEST) {
    const batch = urlsToSubmit.slice(offset, offset + INDEXNOW_MAX_URLS_PER_REQUEST);
    const accepted = await postUrlBatch(
      key,
      batch,
      fetcher,
      logger,
      options.timeoutMs ?? REQUEST_TIMEOUT_MS,
      options.retryDelayMs ?? RETRY_DELAY_MS
    );
    if (accepted) {
      result.acceptedUrlCount += batch.length;
      if (cache) {
        await Promise.all(batch.flatMap((url) => {
          const request = cacheRequests.get(url);
          return request ? [setCacheEntry(cache, request, SUCCESS_CACHE_SECONDS, logger)] : [];
        }));
      }
    } else {
      result.failedUrlCount += batch.length;
      if (cache) {
        await Promise.all(batch.flatMap((url) => {
          const request = cacheRequests.get(url);
          return request ? [deleteCacheEntry(cache, request, logger)] : [];
        }));
      }
    }
  }

  return result;
}
