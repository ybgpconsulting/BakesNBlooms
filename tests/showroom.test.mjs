import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../worker/index.ts';
import { INITIAL_PRODUCTS } from '../src/data/initialData.ts';
import {
  fetchShowroomCatalogue,
  getEligibleShowroomProducts,
  getNextSlideIndex,
  getPreviousSlideIndex,
  getShowroomKeyAction,
  getShowroomPrice,
  getShowroomVariants,
  isFullscreen,
  preserveCurrentProduct,
  requestFullscreen,
  SHOWROOM_PAGE_SIZE,
} from '../src/utils/showroom.ts';

function product(overrides = {}) {
  return {
    id: 'product-1',
    name: 'Chocolate Cake',
    description: 'A chocolate cake.',
    price: 800,
    categoryName: 'Cakes',
    images: ['/media/cake.jpg'],
    available: true,
    ...overrides,
  };
}

function response(products, page, total, pageSize = SHOWROOM_PAGE_SIZE) {
  return new Response(JSON.stringify({
    products,
    page,
    pageSize,
    total,
    hasMore: page * pageSize < total,
  }), { headers: { 'content-type': 'application/json' } });
}

function createEnv({ database = {} } = {}) {
  const statement = {
    bind() { return this; },
    async first() { return null; },
    async all() { return { results: [] }; },
    async run() { return { success: true }; },
  };
  return {
    DB: {
      prepare(query) { return database.prepare ? database.prepare(query) : { ...statement }; },
      async batch() { return []; },
    },
    MEDIA: {},
    ASSETS: { async fetch() { return new Response('<html><head><title>Original</title><meta name="robots" content="index,follow" /><link rel="preload" as="image" href="/hero.jpg" /><link rel="canonical" href="https://bakesnblooms.in/" /></head><body><div id="root"></div></body></html>', { headers: { 'content-type': 'text/html' } }); } },
    ADMIN_EMAIL: 'admin@example.com',
    ADMIN_PASSWORD_HASH: '',
    SESSION_SECRET: 'showroom-test-session-secret',
  };
}

async function workerRequest(path, env = createEnv()) {
  return worker.fetch(new Request(`https://bakesnblooms.in${path}`), env);
}

test('catalogue loading requests every page and retains all catalogue categories', async () => {
  const categories = ['Cakes', 'Flowers', 'Gifts', 'Hampers', 'Plants'];
  const entries = Array.from({ length: 205 }, (_, index) => product({
    id: `product-${index}`,
    categoryName: categories[index % categories.length],
  }));
  let calls = 0;
  const loaded = await fetchShowroomCatalogue(async (url) => {
    calls += 1;
    const page = Number(new URL(String(url), 'https://bakesnblooms.in').searchParams.get('page'));
    const offset = (page - 1) * SHOWROOM_PAGE_SIZE;
    return response(entries.slice(offset, offset + SHOWROOM_PAGE_SIZE), page, entries.length);
  });
  assert.equal(calls, 3);
  assert.equal(loaded.length, 205);
  assert.deepEqual([...new Set(loaded.map((item) => item.categoryName))], categories);
});

test('catalogue pagination rejects missing pages and recovers on a later successful request', async () => {
  await assert.rejects(
    fetchShowroomCatalogue(async () => response([product()], 1, 2)),
    /did not include every product/
  );
  const recovered = await fetchShowroomCatalogue(async () => response([product()], 1, 1));
  assert.equal(recovered.length, 1);
});

test('catalogue loading falls back to the existing public products endpoint', async () => {
  const entries = [
    product({ id: 'available' }),
    product({ id: 'unavailable', available: false }),
  ];
  const requests = [];
  const loaded = await fetchShowroomCatalogue(async (url) => {
    requests.push(String(url));
    if (String(url).startsWith('/api/showroom/products')) {
      return new Response('Unauthorized', { status: 401 });
    }
    return new Response(JSON.stringify(entries), { headers: { 'content-type': 'application/json' } });
  });

  assert.deepEqual(requests, [
    '/api/showroom/products?page=1&pageSize=100',
    '/api/products',
  ]);
  assert.deepEqual(loaded.map((item) => item.id), ['available']);
});

test('catalogue loading reports both endpoint failures', async () => {
  await assert.rejects(
    fetchShowroomCatalogue(async (url) => new Response('Unavailable', {
      status: String(url).startsWith('/api/showroom/products') ? 401 : 503,
    })),
    /Catalogue request failed \(401\).*Public catalogue request failed \(503\)/
  );
});

test('an empty available catalogue is a valid slideshow state', async () => {
  const loaded = await fetchShowroomCatalogue(async () => response([], 1, 0));
  assert.deepEqual(loaded, []);
});

test('eligibility excludes unavailable, invalid-price, and duplicate products but keeps products without images', () => {
  const eligible = getEligibleShowroomProducts([
    product({ id: 'available' }),
    product({ id: 'unavailable', available: false }),
    product({ id: 'invalid-price', price: Number.NaN }),
    product({ id: 'no-image', images: [] }),
    product({ id: 'available' }),
  ]);
  assert.deepEqual(eligible.map((item) => item.id), ['available', 'no-image']);
});

test('variant pricing uses the least expensive valid size and only valid original pricing', () => {
  const priced = product({
    price: 950,
    oldPrice: 1200,
    weightPrices: [
      { weight: '1kg', price: 950, oldPrice: 1100 },
      { weight: '500g', price: 500, oldPrice: 700 },
      { weight: 'Invalid', price: -1, oldPrice: 900 },
    ],
  });
  assert.deepEqual(getShowroomPrice(priced), {
    price: 500,
    originalPrice: 700,
    variant: '500g',
  });
  assert.deepEqual(getShowroomVariants(priced), [
    { price: 950, variant: '1kg' },
    { price: 500, variant: '500g' },
  ]);
  assert.deepEqual(getShowroomPrice(product({ price: 250, oldPrice: 200 })), { price: 250 });
  assert.equal(getShowroomPrice(product({ price: -2 })), null);
});

test('slideshow progression skips viewed items, wraps, and previous wraps backward', () => {
  const products = [product({ id: 'a' }), product({ id: 'b' }), product({ id: 'c' })];
  assert.equal(getNextSlideIndex(products, 0, new Set(['a'])), 1);
  assert.equal(getNextSlideIndex(products, 1, new Set(['a', 'b'])), 2);
  assert.equal(getNextSlideIndex(products, 2, new Set(['a', 'b', 'c'])), 0);
  assert.equal(getPreviousSlideIndex(products, 0), 2);
});

test('catalogue refresh keeps the active slide when possible and falls back when removed', () => {
  const products = [product({ id: 'new' }), product({ id: 'current' })];
  assert.equal(preserveCurrentProduct(products, 'current'), 'current');
  assert.equal(preserveCurrentProduct(products, 'removed'), 'new');
  assert.equal(preserveCurrentProduct([], 'current'), null);
});

test('keyboard controls map remote keys without hijacking unrelated keys', () => {
  assert.equal(getShowroomKeyAction('ArrowLeft'), 'previous');
  assert.equal(getShowroomKeyAction('ArrowRight'), 'next');
  assert.equal(getShowroomKeyAction('Enter'), 'toggle');
  assert.equal(getShowroomKeyAction('ArrowDown'), 'controls');
  assert.equal(getShowroomKeyAction('Escape'), 'exit');
  assert.equal(getShowroomKeyAction('BrowserBack'), null);
});

test('fullscreen support is feature-detected and request failures remain rejectable', async () => {
  assert.equal(isFullscreen({ fullscreenElement: null }), false);
  assert.equal(isFullscreen({ fullscreenElement: {} }), true);
  assert.equal(isFullscreen({ webkitFullscreenElement: {} }), true);
  await assert.rejects(requestFullscreen({}), /not supported/);
  let fullscreenRequested = false;
  await requestFullscreen({ requestFullscreen: () => { fullscreenRequested = true; } });
  assert.equal(fullscreenRequested, true);
  await assert.rejects(
    requestFullscreen({ requestFullscreen: () => Promise.reject(new Error('denied')) }),
    /denied/
  );
});

test('public showroom API paginates available catalogue entries and omits admin-only product fields', async () => {
  const source = INITIAL_PRODUCTS.filter((item) => item.available);
  const env = createEnv({
    database: {
      prepare(query) {
        let params = [];
        return {
          bind(...values) { params = values; return this; },
          async first() {
            if (query.includes('COUNT(*)')) return { total: source.length };
            return null;
          },
          async all() {
            if (!query.includes('FROM products WHERE available = 1')) return { results: [] };
            const [limit, offset] = params;
            return {
              results: source.slice(offset, offset + limit).map((item) => ({
                id: item.id,
                name: item.name,
                description: item.description,
                price: item.price,
                old_price: item.oldPrice ?? null,
                category_name: item.categoryName,
                category_slug: item.categorySlug,
                images_json: JSON.stringify(item.images),
                available: item.available ? 1 : 0,
                weight_options_json: JSON.stringify(item.weightPrices || item.weightOptions || []),
              })),
            };
          },
        };
      },
    },
  });
  const firstResponse = await workerRequest('/api/showroom/products?page=1&pageSize=2', env);
  const firstPage = await firstResponse.json();
  assert.equal(firstResponse.status, 200);
  assert.equal(firstPage.products.length, 2);
  assert.equal(firstPage.hasMore, true);
  assert.equal(firstPage.total, source.length);
  assert.equal(firstPage.products[0].available, true);
  assert.equal('sku' in firstPage.products[0], false);
  assert.equal('featured' in firstPage.products[0], false);

  const secondResponse = await workerRequest('/api/showroom/products?page=2&pageSize=2', env);
  const secondPage = await secondResponse.json();
  assert.notEqual(secondPage.products[0].id, firstPage.products[0].id);
});

test('showroom direct route is served with non-indexable metadata', async () => {
  const routeResponse = await workerRequest('/showroom');
  const html = await routeResponse.text();
  assert.equal(routeResponse.status, 200);
  assert.match(html, /TV Showroom Display/);
  assert.match(html, /noindex,nofollow/);
  assert.doesNotMatch(html, /rel="preload" as="image"/);
});
