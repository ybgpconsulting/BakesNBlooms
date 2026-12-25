import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INDEXNOW_ENDPOINT,
  extractIndexNowSitemapUrls,
  handleIndexNowKeyRequest,
  isAllowedIndexNowUrl,
  isValidIndexNowKey,
  submitIndexNowUrls,
} from '../worker/indexnow.ts';

const KEY = '0123456789abcdef';
const PRODUCT_URL = 'https://bakesnblooms.in/product/chocolate-cake';

class MemoryCache {
  entries = new Map();

  async match(request) {
    return this.entries.get(request.url)?.clone();
  }

  async put(request, response) {
    this.entries.set(request.url, response.clone());
  }

  async delete(request) {
    return this.entries.delete(request.url);
  }
}

test('IndexNow keys follow the protocol format and key responses contain plain text only', async () => {
  assert.equal(isValidIndexNowKey(KEY), true);
  assert.equal(isValidIndexNowKey('short'), false);
  assert.equal(isValidIndexNowKey('bad_key_with_underscores'), false);

  const response = handleIndexNowKeyRequest(`/${KEY}.txt`, 'GET', KEY);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(await response.text(), KEY);
  assert.equal(handleIndexNowKeyRequest(`/${KEY}.txt`, 'GET', 'different-key-value'), null);
});

test('IndexNow URL validation only allows canonical public sitemap page routes', () => {
  for (const url of [
    'https://bakesnblooms.in/',
    'https://bakesnblooms.in/shop',
    'https://bakesnblooms.in/category/cakes',
    PRODUCT_URL,
    'https://bakesnblooms.in/privacy-policy',
  ]) {
    assert.equal(isAllowedIndexNowUrl(url), true, url);
  }

  for (const url of [
    'http://bakesnblooms.in/product/cake',
    'https://www.bakesnblooms.in/product/cake',
    'https://bakesnblooms.in/admin/settings',
    'https://bakesnblooms.in/api/products',
    'https://bakesnblooms.in/auth/login',
    'https://bakesnblooms.in/data-request',
    'https://bakesnblooms.in/showroom',
    'https://bakesnblooms.in/product/cake?preview=true',
    'https://bakesnblooms.in/product/cake#details',
    'https://bakesnblooms-staging.workers.dev/product/cake',
    'https://example.com/product/cake',
  ]) {
    assert.equal(isAllowedIndexNowUrl(url), false, url);
  }
});

test('sitemap parsing deduplicates entries and ignores non-indexable URLs', () => {
  const xml = `<urlset>
    <url><loc>https://bakesnblooms.in/</loc></url>
    <url><loc>https://bakesnblooms.in/product/chocolate-cake</loc></url>
    <url><loc>https://bakesnblooms.in/product/chocolate-cake</loc></url>
    <url><loc>https://bakesnblooms.in/admin</loc></url>
    <url><loc>https://bakesnblooms-staging.workers.dev/product/cake</loc></url>
  </urlset>`;
  assert.deepEqual(extractIndexNowSitemapUrls(xml), [
    'https://bakesnblooms.in/',
    PRODUCT_URL,
  ]);
});

test('successful submissions use the IndexNow JSON POST format', async () => {
  let submittedUrl;
  let submittedRequest;
  const result = await submitIndexNowUrls([PRODUCT_URL], KEY, {
    fetcher: async (url, init) => {
      submittedUrl = url;
      submittedRequest = init;
      return new Response(null, { status: 200 });
    },
  });

  assert.equal(submittedUrl, INDEXNOW_ENDPOINT);
  assert.equal(submittedRequest.method, 'POST');
  assert.equal(submittedRequest.headers['content-type'], 'application/json; charset=utf-8');
  assert.deepEqual(JSON.parse(submittedRequest.body), {
    host: 'bakesnblooms.in',
    key: KEY,
    keyLocation: `https://bakesnblooms.in/${KEY}.txt`,
    urlList: [PRODUCT_URL],
  });
  assert.deepEqual(result, { acceptedUrlCount: 1, duplicateUrlCount: 0, failedUrlCount: 0 });
});

test('failed submissions retry once, release dedupe reservations, and never log the key', async () => {
  const cache = new MemoryCache();
  const logged = [];
  let attempts = 0;
  const fetcher = async () => {
    attempts++;
    if (attempts <= 2) throw new Error(KEY);
    return new Response(null, { status: 200 });
  };
  const options = {
    cache,
    fetcher,
    retryDelayMs: 0,
    logger: { error: (entry) => logged.push(entry) },
  };

  const failed = await submitIndexNowUrls([PRODUCT_URL], KEY, options);
  assert.deepEqual(failed, { acceptedUrlCount: 0, duplicateUrlCount: 0, failedUrlCount: 1 });
  assert.equal(attempts, 2);
  assert.equal(cache.entries.size, 0);
  assert.equal(logged.length, 1);
  assert.doesNotMatch(logged.join('\n'), new RegExp(KEY));

  const retried = await submitIndexNowUrls([PRODUCT_URL], KEY, options);
  assert.equal(retried.acceptedUrlCount, 1);
  assert.equal(attempts, 3);
});

test('submission timeouts retry and log only a safe failure reason', async () => {
  const logged = [];
  let attempts = 0;
  const result = await submitIndexNowUrls([PRODUCT_URL], KEY, {
    timeoutMs: 5,
    retryDelayMs: 0,
    logger: { error: (entry) => logged.push(entry) },
    fetcher: async (_url, init) => {
      attempts++;
      await new Promise((resolve, reject) => {
        init.signal.addEventListener('abort', () => {
          const error = new Error(KEY);
          error.name = 'AbortError';
          reject(error);
        });
      });
    },
  });

  assert.equal(attempts, 2);
  assert.equal(result.failedUrlCount, 1);
  assert.match(logged[0], /"reason":"timeout"/);
  assert.doesNotMatch(logged.join('\n'), new RegExp(KEY));
});

test('successful URLs are deduplicated briefly by the Worker cache', async () => {
  const cache = new MemoryCache();
  let attempts = 0;
  const options = {
    cache,
    fetcher: async () => {
      attempts++;
      return new Response(null, { status: 202 });
    },
  };

  const first = await submitIndexNowUrls([PRODUCT_URL, PRODUCT_URL], KEY, options);
  const second = await submitIndexNowUrls([PRODUCT_URL], KEY, options);

  assert.equal(first.acceptedUrlCount, 1);
  assert.equal(first.duplicateUrlCount, 0);
  assert.equal(second.acceptedUrlCount, 0);
  assert.equal(second.duplicateUrlCount, 1);
  assert.equal(attempts, 1);
});

test('invalid and private URLs are never submitted', async () => {
  let attempts = 0;
  const result = await submitIndexNowUrls(
    ['https://bakesnblooms.in/api/products', 'https://evil.example/product/cake'],
    KEY,
    { fetcher: async () => { attempts++; return new Response(null, { status: 200 }); } }
  );
  assert.deepEqual(result, { acceptedUrlCount: 0, duplicateUrlCount: 0, failedUrlCount: 0 });
  assert.equal(attempts, 0);
});
