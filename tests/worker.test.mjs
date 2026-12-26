import assert from 'node:assert/strict';
import { createHmac, pbkdf2Sync, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import worker from '../worker/index.ts';
import { INITIAL_PRODUCTS, INITIAL_SETTINGS } from '../src/data/initialData.ts';
import { getProductionUrl, getPublicOrigin, PRODUCTION_ORIGIN, replaceProductionOrigin } from '../src/utils/seo.ts';
import {
  BUSINESS_LINK_ICON_OPTIONS,
  buildBusinessVCard,
  createDefaultBusinessLinks,
  getBusinessLinks,
  GOOGLE_REVIEWS_URL,
  INSTAGRAM_PROFILE_URL,
} from '../src/utils/businessLinks.ts';

const html = `<!doctype html>
<html><head>
<title>Original title</title>
<meta name="description" content="Original description" />
<meta name="keywords" content="original" />
<link rel="canonical" href="https://bakesnblooms.in/" />
<meta name="robots" content="index,follow" />
<meta property="og:title" content="Original title" />
<meta property="og:description" content="Original description" />
<meta property="og:url" content="https://bakesnblooms.in/" />
<meta property="og:image" content="https://example.com/image.jpg" />
<meta property="og:image:secure_url" content="https://example.com/image.jpg" />
<meta property="og:image:alt" content="Original image" />
<meta property="og:type" content="website" />
<meta name="twitter:title" content="Original title" />
<meta name="twitter:description" content="Original description" />
<meta name="twitter:image" content="https://example.com/image.jpg" />
<meta name="twitter:image:alt" content="Original image" />
</head><body><div id="root"></div></body></html>`;

function createEnv({ database = {}, assetHtml = html, publicOrigin, indexNowKey } = {}) {
  const assetResponses = [];
  const statement = {
    bind() { return this; },
    async first() { return null; },
    async all() { return { results: [] }; },
    async run() { return { success: true }; },
  };
  const env = {
    DB: {
      prepare(query) {
        return database.prepare
          ? database.prepare(query)
          : {
              ...statement,
              async first() {
                return query.includes('SELECT COUNT(*) AS total FROM products') ? { total: 0 } : null;
              },
            };
      },
      async batch(statements) {
        return database.batch ? database.batch(statements) : [];
      },
    },
    MEDIA: {},
    ASSETS: {
      async fetch(assetRequest) {
        const isCss = new URL(assetRequest.url).pathname.endsWith('.css');
        const response = isCss
          ? new Response('body { color: red; }', { headers: { 'content-type': 'text/css; charset=utf-8' } })
          : new Response(assetHtml, {
            headers: {
              'content-type': 'text/html; charset=utf-8',
              'content-length': '9999',
              'content-encoding': 'gzip',
              etag: '"stale-asset-tag"',
            },
          });
        assetResponses.push(response);
        return response;
      },
    },
    ADMIN_EMAIL: 'admin@example.com',
    ADMIN_PASSWORD_HASH: '',
    SESSION_SECRET: 'worker-test-session-secret-value-at-least-32-chars',
    INDEXNOW_KEY: indexNowKey,
    PUBLIC_ORIGIN: publicOrigin,
    PUBLIC_WRITE_RATE_LIMITER: { async limit() { return { success: true }; } },
    assetResponses,
  };
  return env;
}

async function request(pathname, env = createEnv(), init = {}, origin = 'https://bakesnblooms.in') {
  const headers = new Headers(init.headers);
  if (!['GET', 'HEAD', 'OPTIONS'].includes(init.method || 'GET') && !headers.has('Origin')) {
    headers.set('Origin', 'https://bakesnblooms.in');
  }
  const backgroundTasks = [];
  const context = { waitUntil(task) { backgroundTasks.push(task); } };
  const response = await worker.fetch(new Request(`${origin}${pathname}`, { ...init, headers }), env, context);
  await Promise.all(backgroundTasks);
  return { response, env };
}

function adminCookie(env, claims = {}) {
  const payload = Buffer.from(JSON.stringify({
    email: env.ADMIN_EMAIL.toLowerCase(),
    sid: randomUUID(),
    exp: Math.floor(Date.now() / 1000) + 3600,
    ...claims,
  })).toString('base64url');
  const signature = createHmac('sha256', env.SESSION_SECRET).update(payload).digest('base64url');
  return `bnb_admin_session=${payload}.${signature}`;
}

function jsonLdFrom(htmlText) {
  const script = htmlText.match(/<script type="application\/ld\+json" id="server-page-schema">(.*?)<\/script>/s);
  assert.ok(script, 'expected server-rendered JSON-LD');
  return JSON.parse(script[1]);
}

function assertWellFormedXml(xml) {
  const tokens = xml.match(/<\?[^?]*\?>|<!--[\s\S]*?-->|<[^>]*>|[^<]+/g) || [];
  assert.equal(tokens.join(''), xml, 'every character should be part of an XML token');
  const stack = [];
  let rootCount = 0;
  for (const token of tokens) {
    if (token.startsWith('<?')) continue;
    if (token.startsWith('<!--')) continue;
    if (!token.startsWith('<')) {
      if (!stack.length) assert.match(token, /^\s*$/, 'text must be inside the root element');
      assert.doesNotMatch(token, /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[\da-f]+;)/i, 'text must escape XML entities');
      continue;
    }

    const closing = token.match(/^<\/([A-Za-z_][\w:.-]*)\s*>$/);
    if (closing) {
      assert.equal(stack.pop(), closing[1], 'elements must close in nesting order');
      continue;
    }
    const opening = token.match(/^<([A-Za-z_][\w:.-]*)(?:\s+[^<>]*?)?\s*\/?>$/);
    assert.ok(opening, `invalid XML element token: ${token}`);
    if (!stack.length) rootCount += 1;
    if (!token.endsWith('/>')) stack.push(opening[1]);
  }
  assert.equal(rootCount, 1, 'XML must contain exactly one root element');
  assert.equal(stack.length, 0, 'all XML elements must be closed');
}

function xmlText(item, tag) {
  const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = item.match(new RegExp(`<g:${escapedTag}>([\\s\\S]*?)<\\/g:${escapedTag}>`));
  assert.ok(match, `expected g:${tag} element`);
  return match[1]
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

test('SEO URLs stay on production by default and use the explicit workers.dev host for staging', () => {
  const stagingLocation = {
    hostname: 'bakesnblooms-staging-check.workers.dev',
    origin: 'https://bakesnblooms-staging-check.workers.dev',
  };
  assert.equal(getPublicOrigin({ hostname: 'bakesnblooms.in', origin: PRODUCTION_ORIGIN }), PRODUCTION_ORIGIN);
  assert.equal(getProductionUrl('/shop'), `${PRODUCTION_ORIGIN}/shop`);
  assert.equal(getPublicOrigin(stagingLocation), stagingLocation.origin);
  assert.equal(getProductionUrl('/shop', stagingLocation), `${stagingLocation.origin}/shop`);
  assert.equal(
    replaceProductionOrigin(`${PRODUCTION_ORIGIN}/product/cake`, stagingLocation.origin),
    `${stagingLocation.origin}/product/cake`
  );
  assert.equal(replaceProductionOrigin('https://images.example.com/cake.jpg', stagingLocation.origin), 'https://images.example.com/cake.jpg');
});

test('IndexNow verification returns the configured key only from the production root path', async () => {
  const key = '0123456789abcdef';
  const { response } = await request(`/${key}.txt`, createEnv({ indexNowKey: key }));
  assert.equal(response.status, 200);
  assert.equal(await response.text(), key);
  assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(response.headers.get('cache-control'), 'no-store');

  const { response: missingKey } = await request(`/${key}.txt`, createEnv());
  assert.equal(missingKey.status, 404);
  assert.doesNotMatch(await missingKey.text(), new RegExp(key));

  const { response: stagingKey } = await request(
    `/${key}.txt`,
    createEnv({ indexNowKey: key, publicOrigin: 'https://bakesnblooms-staging.workers.dev' })
  );
  assert.equal(stagingKey.status, 404);

  const { response: headResponse } = await request(`/${key}.txt`, createEnv({ indexNowKey: key }), { method: 'HEAD' });
  assert.equal(headResponse.status, 200);
  assert.equal(await headResponse.text(), '');
});

test('public product create, update, and delete operations notify affected canonical URLs', async () => {
  const key = '0123456789abcdef';
  const submittedPayloads = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    submittedPayloads.push(JSON.parse(init.body));
    return new Response(null, { status: 200 });
  };
  const env = createEnv({
    indexNowKey: key,
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() {
            if (query.includes('SELECT id FROM products LIMIT 1')) return { id: 'existing' };
            if (query.includes('SELECT slug FROM products WHERE id = ?')) return { slug: 'old-cake' };
            return null;
          },
          async all() { return { results: [] }; },
          async run() { return { success: true }; },
        };
      },
    },
  });

  try {
    const product = { ...INITIAL_PRODUCTS[0], id: 'product-1', slug: 'new-cake' };
    const { response: saveResponse } = await request('/api/products', env, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie: adminCookie(env) },
      body: JSON.stringify(product),
    });
    assert.equal(saveResponse.status, 200);

    const { response: deleteResponse } = await request('/api/products/product-1', env, {
      method: 'DELETE',
      headers: { cookie: adminCookie(env) },
    });
    assert.equal(deleteResponse.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.deepEqual(submittedPayloads[0].urlList.sort(), [
    'https://bakesnblooms.in/product/new-cake',
    'https://bakesnblooms.in/product/old-cake',
  ]);
  assert.deepEqual(submittedPayloads[1].urlList, [
    'https://bakesnblooms.in/product/old-cake',
  ]);
  assert.ok(submittedPayloads.every((payload) => payload.key === key));
});

test('IndexNow downtime does not hold up a successful product write', async () => {
  const key = '0123456789abcdef';
  const backgroundTasks = [];
  const originalFetch = globalThis.fetch;
  const originalConsoleError = console.error;
  let releaseFirstRequest;
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls++;
    if (fetchCalls === 1) {
      return new Promise((resolve) => { releaseFirstRequest = resolve; });
    }
    return new Response(null, { status: 503 });
  };
  console.error = () => {};
  const env = createEnv({
    indexNowKey: key,
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() {
            if (query.includes('SELECT id FROM products LIMIT 1')) return { id: 'existing' };
            if (query.includes('SELECT slug FROM products WHERE id = ?')) return { slug: 'old-cake' };
            return null;
          },
          async all() { return { results: [] }; },
          async run() { return { success: true }; },
        };
      },
    },
  });

  try {
    const response = await worker.fetch(
      new Request('https://bakesnblooms.in/api/products', {
        method: 'PUT',
        headers: {
          Origin: 'https://bakesnblooms.in',
          'content-type': 'application/json',
          cookie: adminCookie(env),
        },
        body: JSON.stringify({ ...INITIAL_PRODUCTS[0], id: 'product-1', slug: 'new-cake' }),
      }),
      env,
      { waitUntil(task) { backgroundTasks.push(task); } }
    );
    assert.equal(response.status, 200);
    assert.equal(fetchCalls, 1);
    releaseFirstRequest(new Response(null, { status: 503 }));
    await Promise.all(backgroundTasks);
    assert.equal(fetchCalls, 2);
  } finally {
    globalThis.fetch = originalFetch;
    console.error = originalConsoleError;
  }
});

test('admin initial submission uses sitemap URLs and performs no database writes', async () => {
  const key = '0123456789abcdef';
  const submittedPayloads = [];
  let databaseWrites = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    submittedPayloads.push(JSON.parse(init.body));
    return new Response(null, { status: 200 });
  };
  const env = createEnv({
    indexNowKey: key,
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() { return null; },
          async all() {
            if (query.includes('FROM categories')) {
              return { results: [{ slug: 'cakes', name: 'Cakes', image: null }] };
            }
            if (query.includes('FROM products')) {
              return { results: [{ slug: 'chocolate-cake', name: 'Chocolate Cake', description: 'A fresh cake.', price: 599, images_json: '["/media/products/cake.jpg"]', updated_at: '2026-10-22' }] };
            }
            return { results: [] };
          },
          async run() { databaseWrites++; return { success: true }; },
        };
      },
    },
  });

  try {
    const requestOptions = {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie(env) },
      body: '{}',
    };
    const { response: unauthorized } = await request('/api/admin/indexnow/submit', env, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    assert.equal(unauthorized.status, 401);

    const { response } = await request('/api/admin/indexnow/submit', env, requestOptions);
    assert.equal(response.status, 202);
    assert.equal(databaseWrites, 0);
    const responseBody = await response.text();
    assert.doesNotMatch(responseBody, new RegExp(key));
    assert.ok(submittedPayloads[0].urlList.includes('https://bakesnblooms.in/'));
    assert.ok(submittedPayloads[0].urlList.includes('https://bakesnblooms.in/product/chocolate-cake'));
    assert.ok(submittedPayloads[0].urlList.includes('https://bakesnblooms.in/category/cakes'));
    assert.ok(submittedPayloads[0].urlList.every((url) => !/\/(admin|api|auth|data-request)(\/|$)/.test(new URL(url).pathname)));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('business links use configured destinations and contact cards escape current store details', () => {
  const settings = {
    ...INITIAL_SETTINGS,
    businessName: 'Cakes, N More',
    phone: '+91 9876543210',
    instagramUrl: 'https://instagram.com/bakesnblooms',
    linkCards: [
      {
        id: 'custom-order',
        title: 'Order custom cakes',
        subtitle: 'Ask about a custom design',
        destination: 'https://orders.example.com/cakes',
        icon: 'link',
        visible: true,
        order: 5,
      },
      {
        id: 'unsafe',
        title: 'Unsafe destination',
        subtitle: '',
        destination: 'javascript:alert(1)',
        icon: 'link',
        visible: true,
        order: 1,
      },
      {
        id: 'hidden',
        title: 'Hidden destination',
        subtitle: '',
        destination: 'https://example.com/hidden',
        icon: 'link',
        visible: false,
        order: 2,
      },
    ],
  };
  const links = getBusinessLinks(settings);
  assert.deepEqual(links.map((link) => link.id), ['custom-order', 'google-reviews', 'instagram']);
  assert.equal(links.find((link) => link.id === 'google-reviews')?.destination, GOOGLE_REVIEWS_URL);
  const vcard = buildBusinessVCard(settings, 'https://bakesnblooms.in/links');
  assert.match(vcard, /FN:Cakes\\, N More/);
  assert.match(vcard, /TEL;TYPE=WORK,VOICE:\+91 9876543210/);
  assert.match(vcard, /X-SOCIALPROFILE;TYPE=instagram:https:\/\/instagram\.com\/bakesnblooms/);
  assert.match(vcard, /Order custom cakes: https:\/\/orders\.example\.com\/cakes/);
});

test('default business links omit unconfigured ordering and social destinations', () => {
  const links = createDefaultBusinessLinks({
    ...INITIAL_SETTINGS,
    mapsUrl: '',
    instagramUrl: '',
    facebookUrl: '',
    zomatoUrl: '',
    swiggyUrl: '',
    magicpinUrl: '',
  });
  assert.ok(links.every((link) => link.destination === '' || !/example\.com|\.\.\./.test(link.destination)));
  assert.ok(links.find((link) => link.id === 'zomato')?.visible === false);
  assert.ok(links.find((link) => link.id === 'swiggy')?.visible === false);
  assert.ok(links.find((link) => link.id === 'google-reviews')?.visible === true);
  assert.equal(links.find((link) => link.id === 'google-reviews')?.destination, GOOGLE_REVIEWS_URL);
  assert.equal(links.find((link) => link.id === 'instagram')?.destination, INSTAGRAM_PROFILE_URL);
  assert.ok(links.find((link) => link.id === 'website')?.visible === true);
});

test('Facebook business links are removed and Instagram is backfilled on existing settings', () => {
  const settings = {
    ...INITIAL_SETTINGS,
    facebookUrl: 'https://facebook.com/bakesnblooms',
    instagramUrl: 'https://www.instagram.com/bakesnblooms/',
    linkCards: [
      {
        id: 'facebook',
        title: 'Facebook',
        subtitle: '',
        destination: 'https://facebook.com/bakesnblooms',
        icon: 'facebook',
        visible: true,
        order: 10,
      },
      {
        id: 'instagram',
        title: 'Instagram',
        subtitle: '',
        destination: '',
        icon: 'instagram',
        visible: false,
        order: 20,
      },
    ],
  };
  const links = getBusinessLinks(settings);
  assert.equal(links.some((link) => link.id === 'facebook' || link.icon === 'facebook'), false);
  assert.equal(links.find((link) => link.id === 'instagram')?.destination, 'https://www.instagram.com/bakesnblooms/');
  assert.equal(links.find((link) => link.id === 'instagram')?.visible, true);
  assert.equal(BUSINESS_LINK_ICON_OPTIONS.some((option) => option.value === 'facebook'), false);
  assert.doesNotMatch(buildBusinessVCard(settings, 'https://bakesnblooms.in/links'), /facebook\.com|TYPE=facebook/);
});

test('Google Reviews is enabled for existing link settings and remains admin-hideable', () => {
  const legacySettings = {
    ...INITIAL_SETTINGS,
    linkCards: [
      {
        id: 'google-reviews',
        title: 'Google Reviews',
        subtitle: 'Read and share your experience',
        destination: '',
        icon: 'google',
        visible: false,
        order: 10,
      },
    ],
  };
  const links = getBusinessLinks(legacySettings);
  assert.equal(links.find((link) => link.id === 'google-reviews')?.destination, GOOGLE_REVIEWS_URL);
  assert.equal(links.find((link) => link.id === 'google-reviews')?.visible, true);

  const hiddenLinks = getBusinessLinks({
    ...legacySettings,
    linkCards: [{ ...legacySettings.linkCards[0], destination: GOOGLE_REVIEWS_URL, visible: false }],
  });
  assert.equal(hiddenLinks.some((link) => link.id === 'google-reviews'), false);
});

test('business links rebase only the production origin in staging', () => {
  const stagingOrigin = 'https://bakesnblooms-staging.workers.dev';
  const settings = {
    ...INITIAL_SETTINGS,
    linkCards: [
      {
        id: 'website',
        title: 'Official Website',
        subtitle: '',
        destination: `${PRODUCTION_ORIGIN}/links`,
        icon: 'website',
        visible: true,
        order: 10,
      },
      {
        id: 'external',
        title: 'External shop',
        subtitle: '',
        destination: 'https://shop.example.com/bakesnblooms.in',
        icon: 'link',
        visible: true,
        order: 20,
      },
    ],
  };
  const links = getBusinessLinks(settings, `${stagingOrigin}/`);
  assert.equal(links.find((link) => link.id === 'website')?.destination, `${stagingOrigin}/links`);
  assert.equal(links.find((link) => link.id === 'external')?.destination, 'https://shop.example.com/bakesnblooms.in');
});

test('links page uses canonical environment URLs and renders the current configured destinations', async () => {
  const links = [{
    id: 'custom-order',
    title: 'Order custom cakes',
    subtitle: 'Ask about custom designs',
    destination: 'https://bakesnblooms.in/custom-orders',
    icon: 'link',
    visible: true,
    order: 10,
  }];
  const env = createEnv({
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() {
            return query.includes('value_json') ? { value_json: JSON.stringify({ ...INITIAL_SETTINGS, linkCards: links }) } : null;
          },
        };
      },
    },
  });
  const production = await request('/links', env);
  const productionHtml = await production.response.text();
  assert.equal(production.response.status, 200);
  assert.match(productionHtml, /<link rel="canonical" href="https:\/\/bakesnblooms\.in\/links" \/>/);
  assert.match(productionHtml, /https:\/\/bakesnblooms\.in\/custom-orders/);

  const stagingOrigin = 'https://bakesnblooms-staging-check.workers.dev';
  env.PUBLIC_ORIGIN = stagingOrigin;
  const staging = await request('/links', env, {}, stagingOrigin);
  const stagingHtml = await staging.response.text();
  assert.equal(staging.response.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.match(stagingHtml, new RegExp(`<link rel="canonical" href="${escapeRegex(stagingOrigin)}/links" \\/>`));
  assert.match(stagingHtml, new RegExp(`${escapeRegex(stagingOrigin)}/custom-orders`));
  assert.doesNotMatch(stagingHtml, /https:\/\/bakesnblooms\.in/);
});

test('store settings API accepts safe business-card links and rejects unsafe destinations', async () => {
  const env = createEnv();
  const cookie = adminCookie(env);
  const settings = {
    ...INITIAL_SETTINGS,
    linkCards: [{
      id: 'custom-order',
      title: 'Order custom cakes',
      subtitle: 'Ask about custom designs',
      destination: 'https://orders.example.com/cakes',
      icon: 'link',
      visible: true,
      order: 10,
    }],
  };
  const accepted = await request('/api/settings/store', env, {
    method: 'PUT',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify(settings),
  });
  assert.equal(accepted.response.status, 200);

  const rejected = await request('/api/settings/store', env, {
    method: 'PUT',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({
      ...settings,
      linkCards: [{ ...settings.linkCards[0], destination: 'javascript:alert(1)' }],
    }),
  });
  assert.equal(rejected.response.status, 422);
});

test('Google tag bootstrap waits for analytics consent, denies storage, and skips admin pages', async () => {
  const [htmlTemplate, bootstrap, analyticsComponent, cookieBanner, legalPage] = await Promise.all([
    readFile(new URL('../index.html', import.meta.url), 'utf8'),
    readFile(new URL('../public/google-tag-bootstrap.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/common/GoogleAnalytics.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/common/CookieConsentBanner.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/pages/LegalPage.tsx', import.meta.url), 'utf8'),
  ]);
  assert.match(htmlTemplate, /<script src="\/google-tag-bootstrap\.js" defer><\/script>/);

  const appendedScripts = [];
  let queuedCommandsAtAppend;
  const browser = {
    window: { location: { pathname: '/' }, dataLayer: [] },
    document: {
      querySelector: () => ({ content: 'G-TEST123456' }),
      getElementById() { return null; },
      createElement(tagName) { return { tagName, dataset: {} }; },
      head: {
        appendChild(script) {
          queuedCommandsAtAppend = JSON.stringify(
            browser.window.dataLayer.map((command) => Array.from(command))
          );
          appendedScripts.push(script);
        },
      },
    },
  };
  runInNewContext(bootstrap, browser);

  assert.equal(appendedScripts.length, 0, 'initial page load must not request gtag.js');
  assert.deepEqual(browser.window.dataLayer.map((command) => Array.from(command).slice(0, 2)), [['consent', 'default']]);
  assert.equal(browser.window.dataLayer[0][2].analytics_storage, 'denied');
  assert.equal(browser.window.dataLayer[0][2].ad_storage, 'denied');
  assert.equal(browser.window.dataLayer[0][2].ad_user_data, 'denied');
  assert.equal(browser.window.dataLayer[0][2].ad_personalization, 'denied');

  browser.window.loadGoogleTag(false);
  assert.equal(appendedScripts.length, 0, 'Essential Only or rejected consent must not request gtag.js');
  assert.deepEqual(browser.window.dataLayer.map((command) => command[0]), ['consent']);

  browser.window.loadGoogleTag(true);
  assert.equal(appendedScripts.length, 1, 'explicit analytics acceptance may request gtag.js');
  assert.equal(appendedScripts[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-TEST123456');
  assert.equal(appendedScripts[0].id, 'bnb-google-analytics');
  const queuedCommands = browser.window.dataLayer.map((command) => Array.from(command));
  assert.equal(queuedCommands[0][0], 'consent');
  assert.equal(queuedCommands[0][1], 'default');
  assert.equal(queuedCommands[0][2].analytics_storage, 'denied');
  assert.equal(queuedCommands[0][2].ad_storage, 'denied');
  assert.equal(queuedCommands[0][2].ad_user_data, 'denied');
  assert.equal(queuedCommands[0][2].ad_personalization, 'denied');
  assert.deepEqual(queuedCommands.map((command) => command[0]), ['consent', 'consent', 'js', 'config']);
  assert.equal(queuedCommands[1][2].analytics_storage, 'granted');
  assert.equal(queuedCommands[1][2].ad_storage, 'denied');
  assert.equal(queuedCommands[1][2].ad_user_data, 'denied');
  assert.equal(queuedCommands[1][2].ad_personalization, 'denied');
  assert.equal(
    queuedCommandsAtAppend,
    JSON.stringify(queuedCommands),
    'consent defaults, consent update, and config must queue before loading gtag.js'
  );
  assert.equal(queuedCommands[3][2].send_page_view, false);
  assert.equal(queuedCommands.some((command) => command[0] === 'event'), false);
  browser.window.loadGoogleTag(false);
  browser.window.loadGoogleTag(true);
  assert.equal(appendedScripts.length, 1, 'consent changes and repeat calls must not inject a duplicate script');
  const commandCountBeforeBootstrapReload = browser.window.dataLayer.length;

  const adminBrowser = {
    window: { location: { pathname: '/admin/products' } },
    document: {
      querySelector: () => ({ content: 'G-TEST123456' }),
      getElementById() { return null; },
      createElement() { throw new Error('admin routes must not load a Google tag'); },
      head: { appendChild() { throw new Error('admin routes must not load a Google tag'); } },
    },
  };
  runInNewContext(bootstrap, adminBrowser);
  assert.equal(adminBrowser.window.dataLayer[0][2].analytics_storage, 'denied');
  adminBrowser.window.loadGoogleTag(true);
  assert.equal(appendedScripts.length, 1, 'admin routes must never request gtag.js');
  adminBrowser.window.location.pathname = '/shop';
  adminBrowser.document.createElement = (tagName) => ({ tagName, dataset: {} });
  adminBrowser.document.head.appendChild = (script) => appendedScripts.push(script);
  adminBrowser.window.loadGoogleTag(true);
  assert.equal(adminBrowser.window.dataLayer.length, 4);
  assert.equal(appendedScripts.length, 2);
  runInNewContext(bootstrap, browser);
  browser.window.loadGoogleTag(true);
  adminBrowser.window.loadGoogleTag(true);
  assert.equal(appendedScripts.length, 2, 'route changes and bootstrap re-evaluation must not inject another script');
  assert.equal(browser.window.dataLayer.length, commandCountBeforeBootstrapReload, 'bootstrap re-evaluation must not reset consent');

  const existingScriptBrowser = {
    window: { location: { pathname: '/' } },
    document: {
      querySelector: () => ({ content: 'G-TEST123456' }),
      getElementById(id) { return id === 'bnb-google-analytics' ? {} : null; },
      createElement() { throw new Error('an existing Google tag must not be duplicated'); },
      head: { appendChild() { throw new Error('an existing Google tag must not be duplicated'); } },
    },
  };
  runInNewContext(bootstrap, existingScriptBrowser);
  existingScriptBrowser.window.loadGoogleTag(true);
  assert.equal(existingScriptBrowser.window.dataLayer[0][2].analytics_storage, 'denied');

  assert.match(analyticsComponent, /if \(!analyticsAllowed\) return;\s+window\.loadGoogleTag\?\.\(true\);\s+window\.loadMicrosoftClarity\?\.\(true\);\s+const timer/);
  assert.match(analyticsComponent, /analyticsConsentRef\.current = allowed;\s+updateGoogleConsent\(allowed\)/);
  assert.match(analyticsComponent, /const timer = window\.setTimeout\(\(\) => \{\s+if \(!analyticsConsentRef\.current\) return;/);
  assert.match(cookieBanner, /analytics: false/);
  assert.match(cookieBanner, /Essential Only/);
  assert.match(analyticsComponent, /ad_storage: 'denied'/);
  assert.match(analyticsComponent, /ad_user_data: 'denied'/);
  assert.match(analyticsComponent, /ad_personalization: 'denied'/);
  assert.match(analyticsComponent, /updateGoogleConsent\(allowed\);\s+updateClarityConsent\(allowed\);\s+setAnalyticsAllowed\(allowed\)/);
  assert.match(analyticsComponent, /clearGoogleAdvertisingCookies\(\);/);
  assert.match(analyticsComponent, /clearCookies\(\/\^_\(\?:gac\|gcl\)_/);
  assert.match(cookieBanner, /Accept Analytics/);
  assert.doesNotMatch(cookieBanner, /Accept All/);
  assert.match(cookieBanner, /Your preference could not be saved in this browser/);
  assert.match(legalPage, /advertising storage, user data, and personalization remain denied even when analytics is accepted/);
  assert.match(legalPage, /neither tag is requested/);
});

test('Microsoft Clarity bootstrap waits for analytics consent and skips admin pages', async () => {
  const [htmlTemplate, bootstrap, analyticsComponent, cookieBanner, legalPage] = await Promise.all([
    readFile(new URL('../index.html', import.meta.url), 'utf8'),
    readFile(new URL('../public/clarity-bootstrap.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/common/GoogleAnalytics.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/common/CookieConsentBanner.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/pages/LegalPage.tsx', import.meta.url), 'utf8'),
  ]);
  assert.match(htmlTemplate, /<script src="\/clarity-bootstrap\.js" defer><\/script>/);

  const appendedScripts = [];
  const browser = {
    window: { location: { pathname: '/' } },
    document: {
      querySelector: () => ({ content: 'testproject' }),
      getElementById() { return null; },
      createElement(tagName) { return { tagName }; },
      getElementsByTagName() {
        return [{ parentNode: { insertBefore(script) { appendedScripts.push(script); } } }];
      },
    },
  };
  runInNewContext(bootstrap, browser);

  assert.equal(appendedScripts.length, 0, 'initial page load must not request Clarity');
  browser.window.loadMicrosoftClarity(false);
  assert.equal(appendedScripts.length, 0, 'analytics rejection must not request Clarity');
  browser.window.loadMicrosoftClarity(true);
  assert.equal(appendedScripts.length, 1, 'explicit analytics acceptance may request Clarity');
  assert.equal(appendedScripts[0].src, 'https://www.clarity.ms/tag/testproject');
  assert.equal(appendedScripts[0].id, 'bnb-microsoft-clarity');
  assert.equal(JSON.stringify(browser.window.clarity.q.map((command) => Array.from(command))), '[["consent",true]]');
  browser.window.loadMicrosoftClarity(true);
  assert.equal(appendedScripts.length, 1, 'repeat calls must not inject a duplicate script');

  const adminBrowser = {
    window: { location: { pathname: '/admin/products' } },
    document: {
      querySelector: () => ({ content: 'testproject' }),
      getElementById() { return null; },
      createElement() { throw new Error('admin routes must not load Clarity'); },
      getElementsByTagName() { throw new Error('admin routes must not load Clarity'); },
    },
  };
  runInNewContext(bootstrap, adminBrowser);
  adminBrowser.window.loadMicrosoftClarity(true);
  assert.equal(appendedScripts.length, 1, 'admin routes must never request Clarity');

  assert.match(analyticsComponent, /updateClarityConsent\(allowed\)/);
  assert.match(analyticsComponent, /window\.loadMicrosoftClarity\?\.\(true\)/);
  assert.match(analyticsComponent, /clearClarityCookies\(\)/);
  assert.match(cookieBanner, /Google Analytics and Microsoft Clarity load only if you choose Accept Analytics/);
  assert.match(legalPage, /Google Analytics and Microsoft Clarity are loaded only after you choose Accept Analytics/);
});

test('a Tag Manager container loads only after consent and counts page views on its own', async () => {
  const [bootstrap, component] = await Promise.all([
    readFile(new URL('../public/google-tag-bootstrap.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/common/GoogleAnalytics.tsx', import.meta.url), 'utf8'),
  ]);
  const appended = [];
  const browser = {
    window: { location: { pathname: '/' } },
    document: {
      querySelector: (selector) => ({ content: selector.includes('gtm') ? 'GTM-TEST123' : 'G-TEST123456' }),
      getElementById: () => null,
      createElement: () => ({ dataset: {} }),
      head: { appendChild: (script) => appended.push(script) },
    },
  };
  runInNewContext(bootstrap, browser);
  browser.window.loadGoogleTag(false);
  assert.equal(appended.length, 0);
  browser.window.loadGoogleTag(true);
  assert.deepEqual(appended.map((script) => script.src), ['https://www.googletagmanager.com/gtm.js?id=GTM-TEST123']);
  const commands = browser.window.dataLayer.map((entry) => entry.event || `${entry[0]} ${entry[1]}`);
  assert.deepEqual([commands[0], commands[1], commands.at(-1)], ['consent default', 'consent update', 'gtm.js']);
  assert.equal(commands.some((command) => command.startsWith('config')), false);
  assert.equal(browser.window.bnbTagManagerLoaded, true);
  assert.match(component, /if \(window\.bnbTagManagerLoaded\) return;\s+window\.gtag\?\.\('event', 'page_view'/);
});

test('analytics stays completely off when no IDs are configured', async () => {
  const [htmlTemplate, google, clarity] = await Promise.all([
    readFile(new URL('../index.html', import.meta.url), 'utf8'),
    readFile(new URL('../public/google-tag-bootstrap.js', import.meta.url), 'utf8'),
    readFile(new URL('../public/clarity-bootstrap.js', import.meta.url), 'utf8'),
  ]);
  // vite.config.ts fills exactly these tags.
  assert.match(htmlTemplate, /name="bnb-gtm-id" content=""/);
  assert.match(htmlTemplate, /name="bnb-ga-id" content=""/);
  assert.match(htmlTemplate, /name="bnb-clarity-id" content=""/);
  for (const content of ['', 'G-<script>', undefined]) {
    const browser = { window: { location: { pathname: '/' } }, document: { querySelector: () => (content === undefined ? null : { content }) } };
    runInNewContext(google, browser);
    runInNewContext(clarity, browser);
    assert.deepEqual(Object.keys(browser.window), ['location']);
  }
});

test('GET / returns valid HTML without consuming the fallback asset response', async () => {
  const assetHtml = html.replace(
    '<div id="root"></div>',
    '<div id="root"><main><div class="old-fallback">stale fallback</div></main></div>'
  );
  const { response, env } = await request('/', createEnv({ assetHtml }));
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.equal(response.headers.get('strict-transport-security'), 'max-age=31536000');
  assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.doesNotMatch(response.headers.get('content-security-policy'), /script-src[^;]*'unsafe-inline'/);
  // Stylesheets and fonts are self-hosted; only style attributes may be inline.
  assert.match(response.headers.get('content-security-policy'), /style-src 'self';/);
  assert.match(response.headers.get('content-security-policy'), /font-src 'self' data:;/);
  assert.doesNotMatch(response.headers.get('content-security-policy'), /fonts\.(googleapis|gstatic)\.com/);
  assert.doesNotMatch(response.headers.get('content-security-policy'), /style-src(-elem)? [^;]*'unsafe-inline'/);
  assert.match(response.headers.get('content-security-policy'), /style-src-attr 'unsafe-inline'/);
  assert.doesNotMatch(response.headers.get('content-security-policy'), /simpleicons/);
  assert.doesNotMatch(response.headers.get('content-security-policy'), /img-src[^;]*https:\/\/api\.qrserver\.com/);
  assert.match(response.headers.get('content-security-policy'), /img-src[^;]*https:\/\/tile\.openstreetmap\.org/);
  assert.match(response.headers.get('content-security-policy'), /img-src[^;]*https:\/\/b\.zmtcdn\.com/);
  assert.doesNotMatch(response.headers.get('content-security-policy'), /img-src[^;]*https:\/\/(?:\*\.)?zmtcdn\.com/);
  assert.match(response.headers.get('content-security-policy'), /script-src[^;]*https:\/\/static\.cloudflareinsights\.com/);
  assert.match(response.headers.get('content-security-policy'), /script-src[^;]*https:\/\/www\.googletagmanager\.com/);
  // Clarity's tag loads its recorder from scripts.clarity.ms and syncs via c.clarity.ms -> c.bing.com.
  assert.match(response.headers.get('content-security-policy'), /script-src[^;]*https:\/\/\*\.clarity\.ms/);
  assert.match(response.headers.get('content-security-policy'), /img-src[^;]*https:\/\/c\.bing\.com/);
  assert.match(response.headers.get('content-security-policy'), /connect-src[^;]*https:\/\/c\.bing\.com/);
  assert.match(response.headers.get('content-security-policy'), /connect-src[^;]*https:\/\/www\.google-analytics\.com/);
  assert.match(response.headers.get('content-security-policy'), /connect-src[^;]*https:\/\/cloudflareinsights\.com/);
  assert.match(response.headers.get('content-security-policy'), /connect-src[^;]*https:\/\/\*\.clarity\.ms/);
  assert.match(response.headers.get('content-security-policy'), /img-src[^;]*https:\/\/\*\.clarity\.ms/);
  assert.match(response.headers.get('content-security-policy'), /form-action 'self'/);
  assert.doesNotMatch(response.headers.get('content-security-policy'), /form-action[^;]*https:/);
  assert.equal(env.assetResponses[0].bodyUsed, false);
  const body = await response.text();
  assert.match(body, /<html>/);
  assert.match(body, /<title>Bakes N Blooms \| FNP Flowers, Bakery &amp; Gift Hampers in Greater Noida<\/title>/);
  assert.match(body, new RegExp(`<meta name="description" content="${INITIAL_SETTINGS.metaDescription.replaceAll('&', '&amp;').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}" \\/>`));
  assert.doesNotMatch(body, /<meta name="keywords"/i);
  assert.match(body, /<h1[^>]*>\s*Fresh blooms, artisan cakes &amp; thoughtful hampers\./);
  assert.match(body, /Bakes N Blooms is located at Shop No 1, Savitri Market, Jagat Farms, Gamma 1, Greater Noida 201308/);
  assert.match(body, /href="tel:\+919999101013"/);
  assert.match(body, /Opening hours: Mon - Sun: 08:00 AM - 10:00 PM/);
  assert.doesNotMatch(body, /stale fallback|<script[^>]*>[^<]*FAQPage/);
  assert.match(body, /<\/main>\s*<\/div><script type="application\/json" id="bnb-page-data">[^<]*<\/script>\s*<\/body>/);
});

test('QR image CSP access is limited to admin HTML routes', async () => {
  const { response } = await request('/admin/settings');
  assert.match(
    response.headers.get('content-security-policy'),
    /img-src[^;]*https:\/\/api\.qrserver\.com\/v1\/create-qr-code\//
  );
});

test('GET /cart is excluded from search indexing in the server response', async () => {
  const { response } = await request('/cart');
  const body = await response.text();
  assert.match(body, /<meta name="robots" content="noindex,nofollow" \/>/);
  assert.match(body, /<link rel="canonical" href="https:\/\/bakesnblooms\.in\/cart" \/>/);
});

test('unknown routes return 404 and do not inherit indexable homepage metadata', async () => {
  const { response } = await request('/unknown-route');
  assert.equal(response.status, 404);
  const body = await response.text();
  assert.match(body, /<title>Page Not Found \| Bakes N Blooms Jagat Farm, Greater Noida<\/title>/);
  assert.match(body, /<meta name="robots" content="noindex,nofollow" \/>/);
  assert.match(body, /<h1[^>]*>Page Not Found<\/h1>/);
});

test('malformed percent encoding in product and category routes returns 404', async () => {
  for (const pathname of ['/product/%E0%A4%A', '/category/%E0%A4%A']) {
    const { response } = await request(pathname);
    assert.equal(response.status, 404);
  }
});

test('GET /shop returns SSR SEO HTML and drops stale entity/body headers', async () => {
  const { response, env } = await request('/shop');
  assert.equal(response.status, 200);
  const body = await response.text();
  assert.match(body, /<title>Shop Cakes, Flowers &amp; Gift Hampers \| Bakes N Blooms Greater Noida<\/title>/);
  assert.match(body, /<link rel="canonical" href="https:\/\/bakesnblooms\.in\/shop" \/>/);
  assert.equal(response.headers.has('content-length'), false);
  assert.equal(response.headers.has('content-encoding'), false);
  assert.equal(response.headers.has('etag'), false);
  assert.equal(env.assetResponses[0].bodyUsed, false);
});

test('homepage negotiates a Markdown representation and advertises it with Link headers', async () => {
  const shell = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const htmlResponse = await request('/', createEnv({ assetHtml: shell }));
  assert.match(htmlResponse.response.headers.get('link'), /<\/llms\.txt>;\s*rel="alternate";\s*type="text\/plain"/);
  assert.match(htmlResponse.response.headers.get('link'), /<\/>;\s*rel="alternate";\s*type="text\/markdown"/);
  const homepage = await htmlResponse.response.text();
  assert.match(homepage, /<a href="\/about"/);
  assert.match(homepage, /<a href="\/terms-and-conditions"/);

  const markdown = await request('/', createEnv({ assetHtml: shell }), {
    headers: { Accept: 'text/markdown, text/plain;q=0.5' },
  });
  assert.equal(markdown.response.headers.get('content-type'), 'text/markdown; charset=utf-8');
  assert.equal(markdown.response.headers.get('vary'), 'Accept');
  const markdownBody = await markdown.response.text();
  assert.match(markdownBody, /^# Bakes N Blooms/);
  assert.match(markdownBody, /\[Terms and conditions\]\(https:\/\/bakesnblooms\.in\/terms-and-conditions\)/);

  const declined = await request('/', createEnv({ assetHtml: shell }), {
    headers: { Accept: 'text/markdown;q=0, text/html' },
  });
  assert.match(declined.response.headers.get('content-type'), /text\/html/);
});

test('MCP server card advertises the read-only public MCP endpoint', async () => {
  const { response } = await request('/.well-known/mcp/server-card.json');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /application\/json/);
  assert.equal(response.headers.get('access-control-allow-origin'), '*');
  const card = await response.json();
  assert.equal(card.serverInfo.name, 'bakes-n-blooms');
  assert.equal(card.serverInfo.version, '1.0.0');
  assert.equal(card.transport.endpoint, 'https://bakesnblooms.in/api/mcp');
  assert.deepEqual(card.capabilities, { tools: {} });
  assert.ok(card.tools.some((tool) => tool.name === 'list_products'));
});

test('MCP endpoint supports initialize, tool discovery, and read-only store lookup', async () => {
  const post = (body, extraHeaders = {}) => request('/api/mcp', createEnv(), {
    method: 'POST',
    headers: {
      Accept: 'application/json, text/event-stream',
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  });
  const initialized = await post({
    jsonrpc: '2.0', id: 1, method: 'initialize',
    params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test-client', version: '1' } },
  });
  assert.equal(initialized.response.status, 200);
  assert.equal(initialized.response.headers.get('access-control-allow-origin'), 'https://bakesnblooms.in');
  assert.equal((await initialized.response.json()).result.protocolVersion, '2025-06-18');

  const listed = await post({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  const tools = (await listed.response.json()).result.tools;
  assert.deepEqual(tools.map((tool) => tool.name), ['get_store_info', 'list_products']);

  const store = await post({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'get_store_info', arguments: {} } });
  const storeResult = (await store.response.json()).result;
  assert.equal(storeResult.isError, false);
  assert.equal(JSON.parse(storeResult.content[0].text).businessName, INITIAL_SETTINGS.businessName);

  const notification = await post({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.equal(notification.response.status, 202);
});

test('MCP endpoint rejects cross-origin requests and invalid tool arguments', async () => {
  const headers = {
    Accept: 'application/json, text/event-stream',
    'Content-Type': 'application/json',
  };
  const crossOrigin = await request('/api/mcp', createEnv(), {
    method: 'POST',
    headers: { ...headers, Origin: 'https://attacker.example' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  });
  assert.equal(crossOrigin.response.status, 403);

  const invalidCall = await request('/api/mcp', createEnv(), {
    method: 'POST',
    headers,
    body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'list_products', arguments: { limit: 500 } } }),
  });
  assert.equal((await invalidCall.response.json()).error.code, -32602);
});

test('staging public URLs use the isolated origin and are excluded from indexing', async () => {
  const stagingOrigin = 'https://bakesnblooms-staging-check.workers.dev';
  const stagingEnv = createEnv();
  stagingEnv.PUBLIC_ORIGIN = stagingOrigin;

  const { response: shopResponse } = await request('/shop', stagingEnv, {}, stagingOrigin);
  const shopHtml = await shopResponse.text();
  assert.equal(shopResponse.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.match(shopHtml, /<meta name="robots" content="noindex,nofollow" \/>/);
  assert.match(shopHtml, new RegExp(`<link rel="canonical" href="${escapeRegex(stagingOrigin)}/shop" \\/>`));
  assert.doesNotMatch(shopHtml, /https:\/\/bakesnblooms\.in/);
  const shopSchema = JSON.stringify(jsonLdFrom(shopHtml));
  assert.match(shopSchema, new RegExp(escapeRegex(stagingOrigin)));
  assert.doesNotMatch(shopSchema, /https:\/\/bakesnblooms\.in/);

  for (const [path, canonicalPath] of [
    [`/product/${INITIAL_PRODUCTS[0].slug}`, `/product/${INITIAL_PRODUCTS[0].slug}`],
    ['/category/cakes', '/category/cakes'],
  ]) {
    const { response } = await request(path, stagingEnv, {}, stagingOrigin);
    const pageHtml = await response.text();
    assert.match(pageHtml, new RegExp(`<link rel="canonical" href="${escapeRegex(stagingOrigin)}${escapeRegex(canonicalPath)}" \\/>`));
    assert.doesNotMatch(pageHtml, /https:\/\/bakesnblooms\.in/);
    assert.doesNotMatch(JSON.stringify(jsonLdFrom(pageHtml)), /https:\/\/bakesnblooms\.in/);
  }

  const sitemapEnv = createEnv({
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() {
            return query === 'SELECT id FROM products LIMIT 1' ? { id: 'existing' } : null;
          },
          async all() {
            if (query.includes('FROM products')) {
              return {
                results: [{
                  slug: 'stage-cake',
                  name: 'Stage Cake',
                  description: 'A fresh cake.', price: 599,
                  images_json: JSON.stringify(['https://bakesnblooms.in/media/products/stage-cake.jpg']),
                  updated_at: '2026-10-23T00:00:00.000Z',
                }],
              };
            }
            return { results: [] };
          },
        };
      },
    },
  });
  sitemapEnv.PUBLIC_ORIGIN = stagingOrigin;
  const { response: sitemapResponse } = await request('/sitemap.xml', sitemapEnv, {}, stagingOrigin);
  const sitemap = await sitemapResponse.text();
  assert.match(sitemap, new RegExp(`${escapeRegex(stagingOrigin)}/product/stage-cake`));
  assert.match(sitemap, new RegExp(`${escapeRegex(stagingOrigin)}/media/products/stage-cake\\.jpg`));
  assert.match(sitemap, new RegExp(`${escapeRegex(stagingOrigin)}/links`));
  assert.doesNotMatch(sitemap, /https:\/\/bakesnblooms\.in/);

  const { response: robotsResponse } = await request('/robots.txt', stagingEnv, {}, stagingOrigin);
  const robots = await robotsResponse.text();
  assert.match(robots, /User-agent: \*\s+Disallow: \//);
  assert.match(robots, new RegExp(`Sitemap: ${escapeRegex(stagingOrigin)}/sitemap\\.xml`));
  assert.doesNotMatch(robots, /https:\/\/bakesnblooms\.in/);

  for (const path of ['/robots.txt', '/sitemap.xml']) {
    const { response } = await request(path, stagingEnv, { method: 'HEAD' }, stagingOrigin);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), '');
  }

  const { response: llmsResponse } = await request('/llms.txt', stagingEnv, {}, stagingOrigin);
  const llms = await llmsResponse.text();
  assert.match(llms, new RegExp(escapeRegex(stagingOrigin)));
  assert.doesNotMatch(llms, /https:\/\/bakesnblooms\.in/);
});

test('staging template and deploy guard require matching public and CORS origins', async () => {
  const [template, deployGuard] = await Promise.all([
    readFile(new URL('../wrangler.staging.example.toml', import.meta.url), 'utf8'),
    readFile(new URL('../scripts/deploy-staging.mjs', import.meta.url), 'utf8'),
  ]);
  assert.match(template, /PUBLIC_ORIGIN = "https:\/\/REPLACE_WITH_STAGING_HOST"/);
  assert.match(deployGuard, /publicOriginText !== stagingOriginText/);
  assert.match(deployGuard, /STAGING_WORKERS_DEV_ORIGIN/);
});

test('shop SSR links every catalogue product, including unavailable products', async () => {
  const catalogue = Array.from({ length: 30 }, (_, index) => ({
    slug: `catalogue-cake-${index + 1}`,
    name: `Catalogue Cake ${index + 1}`,
    available: index === 29 ? 0 : 1,
  }));
  catalogue.push({
    slug: 'temporarily-unavailable-cake',
    name: 'Temporarily Unavailable Cake',
    available: 0,
  });
  const env = createEnv({
    database: {
      prepare() {
        return {
          bind() { return this; },
          async first() { return null; },
          async all() {
            return { results: catalogue };
          },
          async run() { return { success: true }; },
        };
      },
    },
  });
  const { response } = await request('/shop', env);
  const body = await response.text();

  assert.equal((body.match(/<a href="\/product\/catalogue-cake-\d+">/g) || []).length, 30);
  assert.match(body, /<a href="\/product\/catalogue-cake-30">Catalogue Cake 30<\/a> <span>\(currently unavailable\)<\/span>/);
  assert.match(body, /<a href="\/product\/temporarily-unavailable-cake">Temporarily Unavailable Cake<\/a> <span>\(currently unavailable\)<\/span>/);
});

test('GET /category/cakes returns category SEO and CollectionPage JSON-LD', async () => {
  const { response } = await request('/category/cakes');
  assert.equal(response.status, 200);
  const body = await response.text();
  assert.match(body, /<title>Cakes in Greater Noida \| Bakes N Blooms<\/title>/);
  assert.match(body, /<h1[^>]*>Cakes in Jagat Farm, Greater Noida<\/h1>/);
  assert.match(body, /The current catalogue includes celebration and themed cakes, chocolate cakes, cheesecakes and bento cakes/);
  assert.doesNotMatch(body, /eggless/i);
  assert.match(body, /<link rel="canonical" href="https:\/\/bakesnblooms\.in\/category\/cakes" \/>/);
  assert.ok(jsonLdFrom(body)['@graph'].some((entry) => entry['@type'] === 'CollectionPage'));
});

test('category SSR includes crawlable links to products in that category', async () => {
  const env = createEnv({
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() { return null; },
          async all() {
            assert.match(query, /category_id = \? OR category_slug = \?/);
            return { results: [{ slug: 'category-cake', name: 'Category Cake', available: 1 }] };
          },
          async run() { return { success: true }; },
        };
      },
    },
  });
  const { response } = await request('/category/cakes', env);
  const body = await response.text();

  assert.match(body, /<h2>Products in Cakes<\/h2>/);
  assert.match(body, /<a href="\/product\/category-cake">Category Cake<\/a>/);
});

test('a product page returns Product JSON-LD without reusing the source body', async () => {
  const product = INITIAL_PRODUCTS[0];
  const { response, env } = await request(`/product/${encodeURIComponent(product.slug)}`);
  assert.equal(response.status, 200);
  const body = await response.text();
  assert.match(body, new RegExp(`<link rel="canonical" href="https://bakesnblooms\\.in/product/${product.slug}" \\/>`));
  const graph = jsonLdFrom(body)['@graph'];
  const productSchema = graph.find((entry) => entry['@type'] === 'Product');
  assert.ok(productSchema);
  assert.equal(productSchema.name, product.name);
  assert.match(body, new RegExp(`<h1[^>]*>${product.name}</h1>`));
  assert.match(body, new RegExp(`<p[^>]*>₹${product.weightPrices[0].price}</p>`));
  assert.match(body, /<img src="https:\/\/images\.unsplash\.com\/photo-1578985545062-69928b1d9587\?q=80&amp;w=800/);
  assert.equal(productSchema.offers.price, product.weightPrices[0].price);
  assert.equal(productSchema.offers.priceCurrency, 'INR');
  assert.equal(productSchema.offers.shippingDetails, undefined);
  assert.equal(productSchema.offers.hasMerchantReturnPolicy, undefined);
  assert.equal(productSchema.offers.priceValidUntil, undefined);
  assert.equal(env.assetResponses[0].bodyUsed, false);
});

test('product SSR, canonical, and Offer price use the lowest actual variant price', async () => {
  const product = {
    ...INITIAL_PRODUCTS[0],
    weightOptions: ['1kg', '500g'],
    weightPrices: [
      { weight: '1kg', price: 1599, oldPrice: 1999 },
      { weight: '500g', price: 1439, oldPrice: 1799 },
    ],
  };
  const env = createEnv({
    database: {
      prepare() {
        return {
          bind() { return this; },
          async first() { return product; },
          async all() { return { results: [] }; },
          async run() { return { success: true }; },
        };
      },
    },
  });
  const { response } = await request(`/product/${product.id}`, env);
  const body = await response.text();
  const productSchema = jsonLdFrom(body)['@graph'].find((entry) => entry['@type'] === 'Product');

  assert.equal(response.status, 200);
  assert.match(body, new RegExp(`<link rel="canonical" href="https://bakesnblooms\\.in/product/${product.slug}" \\/>`));
  assert.match(body, /Selected size: 500g/);
  assert.match(body, /₹1439/);
  assert.equal(productSchema.offers.price, 1439);
});

test('temporarily unavailable products stay useful and show OutOfStock consistently', async () => {
  const product = { ...INITIAL_PRODUCTS[0], available: false };
  const env = createEnv({
    database: {
      prepare() {
        return {
          bind() { return this; },
          async first() { return product; },
          async all() { return { results: [] }; },
          async run() { return { success: true }; },
        };
      },
    },
  });
  const { response } = await request(`/product/${product.slug}`, env);
  const body = await response.text();
  const productSchema = jsonLdFrom(body)['@graph'].find((entry) => entry['@type'] === 'Product');

  assert.equal(response.status, 200);
  assert.match(body, /Currently unavailable/);
  assert.doesNotMatch(body, /Order on WhatsApp/);
  assert.equal(productSchema.offers.availability, 'https://schema.org/OutOfStock');
});

test('removed products return 404 instead of falling back to seeded products', async () => {
  const env = createEnv({
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() {
            if (query.includes('SELECT COUNT(*) AS total FROM products')) return { total: 1 };
            return null;
          },
          async all() { return { results: [] }; },
          async run() { return { success: true }; },
        };
      },
    },
  });
  const { response } = await request(`/product/${INITIAL_PRODUCTS[0].slug}`, env);
  const body = await response.text();

  assert.equal(response.status, 404);
  assert.match(body, /<h1[^>]*>Page Not Found<\/h1>/);
  assert.doesNotMatch(body, /<link rel="canonical" href="https:\/\/bakesnblooms\.in\/"/);
  assert.doesNotMatch(body, /<meta property="og:url" content="https:\/\/bakesnblooms\.in\/"/);
  assert.match(body, /noindex,nofollow/);
});

test('a removed product API lookup returns 404 instead of seeded content', async () => {
  const env = createEnv({
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() {
            if (query.includes('SELECT id FROM products LIMIT 1')) return { id: 'existing-product' };
            return null;
          },
          async all() { return { results: [] }; },
          async run() { return { success: true }; },
        };
      },
    },
  });
  const { response } = await request(`/api/products/${INITIAL_PRODUCTS[0].slug}`, env);

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: 'Product not found' });
});

test('an initialized empty catalogue is not repopulated with seeded products', async () => {
  const env = createEnv({
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() {
            if (query.includes('SELECT `key` FROM settings LIMIT 1')) return { key: 'store' };
            if (query.includes('SELECT COUNT(*) AS total FROM products')) return { total: 0 };
            return null;
          },
          async all() { return { results: [] }; },
          async run() { return { success: true }; },
        };
      },
      async batch() { throw new Error('an initialized catalogue must not be seeded'); },
    },
  });
  const { response } = await request('/api/products', env);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), []);
});

test('product lookup errors return a noindex 503 rather than a false 404', async () => {
  const env = createEnv({
    database: {
      prepare() {
        return {
          bind() { return this; },
          async first() { throw new Error('D1 unavailable'); },
          async all() { return { results: [] }; },
          async run() { return { success: true }; },
        };
      },
    },
  });
  const originalError = console.error;
  console.error = () => {};
  try {
    const { response } = await request(`/product/${INITIAL_PRODUCTS[0].slug}`, env);
    const body = await response.text();
    assert.equal(response.status, 503);
    assert.match(body, /Product availability could not be checked/);
    assert.match(body, /noindex,nofollow/);
  } finally {
    console.error = originalError;
  }
});

test('product descriptions cannot break out of the server-rendered JSON-LD script', async () => {
  const maliciousDescription = 'Rich cake</script><script>globalThis.pwned=true</script>';
  const product = { ...INITIAL_PRODUCTS[0], description: maliciousDescription };
  const env = createEnv({
    database: {
      prepare() {
        return {
          bind() { return this; },
          async first() { return product; },
          async all() { return { results: [] }; },
          async run() { return { success: true }; },
        };
      },
    },
  });
  const { response } = await request(`/product/${encodeURIComponent(product.slug)}`, env);
  const body = await response.text();
  const graph = jsonLdFrom(body)['@graph'];
  const productSchema = graph.find((entry) => entry['@type'] === 'Product');

  assert.equal(productSchema.description, maliciousDescription);
  assert.doesNotMatch(body, /<\/script><script>globalThis\.pwned=true<\/script>/);
  assert.match(body, /Rich cake\\u003c\/script>\\u003cscript>/);
});

test('product pages do not add unverified dietary claims or keywords metadata', async () => {
  const product = INITIAL_PRODUCTS.find((item) => item.categoryId !== 'cat-cakes');
  assert.ok(product);
  const { response } = await request(`/product/${encodeURIComponent(product.slug)}`);
  const body = await response.text();
  assert.match(body, new RegExp(`<title>${product.name} \\| Bakes N Blooms Greater Noida<\\/title>`));
  assert.doesNotMatch(body, /<meta name="keywords"/i);
  assert.doesNotMatch(body, /100% Pure Vegetarian|eggless/i);
});

test('cake category metadata and SSR copy target local cake-shop intent without unsupported claims', async () => {
  const { response } = await request('/category/cakes');
  const body = await response.text();

  assert.match(body, /<title>Cakes in Greater Noida \| Bakes N Blooms<\/title>/);
  assert.match(body, /<h1[^>]*>Cakes in Jagat Farm, Greater Noida<\/h1>/);
  assert.match(body, /Contact the store about availability and delivery/);
  assert.doesNotMatch(body, /eggless/i);
});

test('robots policy applies the private-path exclusions to all crawlers', async () => {
  const { response } = await request('/robots.txt');
  const body = await response.text();
  assert.match(body, /User-agent: \*\s+Allow: \/\s+Disallow: \/admin\/\s+Disallow: \/api\//);
  assert.match(body, /Sitemap: https:\/\/bakesnblooms\.in\/sitemap\.xml/);
  assert.match(body, /Content-Signal: search=yes, ai-train=no/);
  assert.doesNotMatch(body, /User-agent: (?:GPTBot|ClaudeBot|Google-Extended)\s+Disallow: \//);
  assert.doesNotMatch(body, /User-agent: Googlebot/i);
  for (const agent of ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Agent', 'MistralAI-User']) {
    assert.match(body, new RegExp(`User-agent: ${agent}\\s+Allow: \\/`));
  }
  for (const agent of ['anthropic-ai', 'Bytespider', 'CCBot']) {
    assert.match(body, new RegExp(`User-agent: ${agent}\\s+Disallow: \\/`));
  }
});

test('sitemap contains canonical indexable pages and retains unavailable products', async () => {
  const env = createEnv({
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() {
            return query.includes('SELECT id FROM products LIMIT 1') ? { id: 'existing' } : null;
          },
          async all() {
            if (query.includes('FROM products')) {
              return {
                results: [
                  { slug: 'available-cake', name: 'Available Cake', description: 'A fresh cake.', price: 599, images_json: '["/media/products/cake.jpg"]', updated_at: '2026-10-22T00:00:00.000Z' },
                  { slug: 'temporarily-unavailable-cake', name: 'Unavailable Cake', available: 0, description: 'A fresh cake.', price: 599, images_json: '["/media/products/cake.jpg"]', updated_at: '2026-10-23T00:00:00.000Z' },
                  // Its page is noindex, so listing it would contradict the page.
                  { slug: 'no-photo-cake', name: 'No Photo Cake', description: 'A fresh cake.', price: 599, images_json: '[]', updated_at: '2026-10-23T00:00:00.000Z' },
                ],
              };
            }
            return { results: [] };
          },
          async run() { return { success: true }; },
        };
      },
    },
  });
  const { response } = await request('/sitemap.xml', env);
  const body = await response.text();

  assert.equal(response.status, 200);
  assert.match(body, /https:\/\/bakesnblooms\.in\/product\/available-cake/);
  assert.match(body, /https:\/\/bakesnblooms\.in\/product\/temporarily-unavailable-cake/);
  assert.doesNotMatch(body, /no-photo-cake/);
  for (const excluded of ['/showroom', '/data-request', '/unsubscribe', '/cart', '/cancellation-and-refund-policy', '/refund-policy']) {
    assert.doesNotMatch(body, new RegExp(`https://bakesnblooms\\.in${excluded.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  }
  assert.match(body, /<loc>https:\/\/bakesnblooms\.in\/product\/available-cake<\/loc>\s*<lastmod>2026-10-22<\/lastmod>/);
  assert.match(body, /<loc>https:\/\/bakesnblooms\.in\/product\/temporarily-unavailable-cake<\/loc>\s*<lastmod>2026-10-23<\/lastmod>/);
});

test('data request, unsubscribe, and showroom pages remain noindex', async () => {
  for (const pathname of ['/data-request', '/unsubscribe', '/showroom']) {
    const { response } = await request(pathname, createEnv());
    const body = await response.text();
    assert.equal(response.status, 200);
    assert.match(body, /<meta name="robots" content="noindex,nofollow" \/>/);
  }
});

test('Bakes N Blooms business markup uses configured facts and the published return policy', async () => {
  const htmlSource = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const match = htmlSource.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/);
  assert.ok(match, 'expected Organization JSON-LD in the document shell');
  const schema = JSON.parse(match[1]);
  const localBusiness = schema['@graph'].find((entry) => entry['@type'] === 'Bakery');
  assert.ok(localBusiness);
  assert.equal(localBusiness.name, 'Bakes N Blooms');
  assert.equal(localBusiness.telephone, '+919999101013');
  assert.equal(localBusiness.address.postalCode, '201308');
  assert.equal(localBusiness.address.addressLocality, 'Greater Noida');
  assert.equal(localBusiness.openingHoursSpecification[0].opens, '08:00');
  assert.equal(localBusiness.openingHoursSpecification[0].closes, '22:00');
  assert.equal(localBusiness.geo, undefined);
  assert.doesNotMatch(localBusiness.description, /eggless|florist/i);
  assert.doesNotMatch(htmlSource, /<meta name="keywords"/i);

  assert.deepEqual(localBusiness.hasMerchantReturnPolicy, {
    '@type': 'MerchantReturnPolicy',
    applicableCountry: 'IN',
    returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
    merchantReturnLink: 'https://bakesnblooms.in/returns-policy',
  });
  assert.equal(localBusiness.shippingDetails, undefined);
  assert.equal(localBusiness.aggregateRating, undefined);
});

test('GET /llms.txt describes current store pages and database listings', async () => {
  const env = createEnv({
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() { return null; },
          async all() {
            if (query.includes('FROM categories')) {
              return { results: [{ slug: 'cakes', name: 'Cakes' }] };
            }
            if (query.includes('FROM products')) {
              return { results: [{ slug: 'sample-cake', name: 'Sample Cake' }] };
            }
            return { results: [] };
          },
          async run() { return { success: true }; },
        };
      },
    },
  });
  const { response } = await request('/llms.txt', env);
  const body = await response.text();

  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/plain/);
  assert.match(body, /https:\/\/bakesnblooms\.in\/category\/cakes/);
  assert.match(body, /https:\/\/bakesnblooms\.in\/product\/sample-cake/);
  assert.match(body, /Confirm availability, timing, and any applicable charges/);
  assert.doesNotMatch(body, /Dutch roses|air-purifying|category\/combos/);
});

test('GET /api/auth/me returns an empty user for a guest session without an auth error', async () => {
  const { response } = await request('/api/auth/me');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { user: null });
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('state-changing API requests reject origins that are neither same-origin nor allowed by CORS', async () => {
  const denied = await worker.fetch(new Request('https://bakesnblooms.in/api/compliance/consent', {
    method: 'POST',
    headers: { Origin: 'https://attacker.bakesnblooms.in' },
  }), createEnv());
  assert.equal(denied.status, 403);

  const deniedDevelopmentOrigin = await worker.fetch(new Request('https://bakesnblooms.in/api/compliance/consent', {
    method: 'POST',
    headers: { Origin: 'http://localhost:5173' },
  }), createEnv());
  assert.equal(deniedDevelopmentOrigin.status, 403);

  const sameOrigin = await worker.fetch(new Request('https://bakesnblooms.in/api/compliance/consent', {
    method: 'POST',
    headers: { Origin: 'https://bakesnblooms.in' },
  }), createEnv());
  assert.equal(sameOrigin.status, 410);

  const configuredOriginEnv = createEnv();
  configuredOriginEnv.CORS_ORIGIN = 'https://admin.example.com';
  const configuredOrigin = await worker.fetch(new Request('https://bakesnblooms.in/api/compliance/consent', {
    method: 'POST',
    headers: { Origin: 'https://admin.example.com' },
  }), configuredOriginEnv);
  assert.equal(configuredOrigin.status, 410);

  const deniedProductWrite = await worker.fetch(new Request('https://bakesnblooms.in/api/products', {
    method: 'PUT',
    headers: {
      Origin: 'https://attacker.example',
      Cookie: adminCookie(configuredOriginEnv),
      'content-type': 'application/json',
    },
    body: JSON.stringify({ id: 'product-1' }),
  }), configuredOriginEnv);
  assert.equal(deniedProductWrite.status, 403);
});

test('privacy request and unsubscribe writes are rate limited before D1 access', async () => {
  const keys = [];
  const env = createEnv({
    database: {
      prepare() { throw new Error('D1 should not be accessed after a rate limit rejection.'); },
    },
  });
  env.PUBLIC_WRITE_RATE_LIMITER = {
    async limit({ key }) {
      keys.push(key);
      return { success: false };
    },
  };

  for (const path of ['/api/privacy/data-request', '/api/marketing/unsubscribe']) {
    const response = await worker.fetch(new Request(`https://bakesnblooms.in${path}`, {
      method: 'POST',
      headers: { 'CF-Connecting-IP': '203.0.113.8' },
    }), env);
    assert.equal(response.status, 429);
  }
  assert.deepEqual(keys, [
    '/api/privacy/data-request:203.0.113.8',
    '/api/marketing/unsubscribe:203.0.113.8',
  ]);
});

test('production admin auth requires HTTPS and sets Secure session cookies', async () => {
  const env = createEnv();
  const httpLogin = await worker.fetch(new Request('http://bakesnblooms.in/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-proto': 'https' },
    body: JSON.stringify({ email: 'admin@example.com', password: 'password' }),
  }), env);
  assert.equal(httpLogin.status, 403);

  const httpSessionCheck = await worker.fetch(new Request('http://bakesnblooms.in/api/auth/me'), env);
  assert.equal(httpSessionCheck.status, 403);

  const httpWrite = await worker.fetch(new Request('http://bakesnblooms.in/api/products', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(INITIAL_PRODUCTS[0]),
  }), env);
  assert.equal(httpWrite.status, 403);

  const { response: httpsLogout } = await request('/api/auth/logout', env, { method: 'POST' });
  assert.equal(httpsLogout.status, 200);
  assert.match(httpsLogout.headers.get('set-cookie'), /;\s*Secure;/);
});

test('admin login and logout require a browser origin', async () => {
  const env = createEnv();
  env.ADMIN_PASSWORD_HASH = 'invalid-hash';
  for (const pathname of ['/api/auth/login', '/api/auth/logout']) {
    const response = await worker.fetch(new Request(`https://bakesnblooms.in${pathname}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: env.ADMIN_EMAIL, password: 'wrong-password' }),
    }), env);
    assert.equal(response.status, 403);
  }
});

function loginRateLimitEnv() {
  // Minimal in-memory stand-in for the login_rate_limits table (one window, no expiry needed here).
  const failures = new Map();
  const env = createEnv({
    database: {
      prepare(query) {
        let values = [];
        return {
          bind(...bound) { values = bound; return this; },
          async first() {
            return null;
          },
          async all() {
            if (query.startsWith('SELECT failures FROM login_rate_limits WHERE `key`')) {
              return { results: failures.has(values[0]) ? [{ failures: failures.get(values[0]) }] : [] };
            }
            if (query.startsWith('SELECT `key`, failures FROM login_rate_limits')) {
              const keys = values.slice(0, -1);
              return { results: keys.filter((key) => failures.has(key)).map((key) => ({ key, failures: failures.get(key) })) };
            }
            return { results: [] };
          },
          async run() {
            if (query.startsWith('INSERT INTO login_rate_limits')) {
              const count = (failures.get(values[0]) || 0) + 1;
              failures.set(values[0], count);
              return { success: true, results: [], meta: { changes: 1 } };
            }
            if (query.startsWith('DELETE FROM login_rate_limits WHERE `key`')) failures.delete(values[0]);
            return { success: true, results: [], meta: { changes: 1 } };
          },
        };
      },
      async batch(statements) {
        const write = await statements[0].run();
        const read = await statements[1].all();
        return [write, read];
      },
    },
  });
  const salt = Buffer.from('0123456789abcdef');
  const hash = pbkdf2Sync('correct horse battery staple', salt, 100000, 32, 'sha256');
  env.ADMIN_PASSWORD_HASH = `pbkdf2_sha256$100000$${salt.toString('base64url')}$${hash.toString('base64url')}`;
  return { env, failures };
}

function login(env, ip, password, email = env.ADMIN_EMAIL) {
  return request('/api/auth/login', env, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'CF-Connecting-IP': ip },
    body: JSON.stringify({ email, password }),
  }).then(({ response }) => response.status);
}

test('login failures are capped at five per IP', async () => {
  const { env } = loginRateLimitEnv();
  for (let index = 0; index < 5; index++) {
    assert.equal(await login(env, '203.0.113.8', 'wrong-password'), 401);
  }
  assert.equal(await login(env, '203.0.113.8', 'wrong-password'), 429);
  // Even the right password is refused from the blocked IP during the window.
  assert.equal(await login(env, '203.0.113.8', 'correct horse battery staple'), 429);
});

test('Google reads the street and pincode from the saved address', async () => {
  const { addressParts } = await import('../worker/ssr/site-schema.ts');
  assert.deepEqual(addressParts(INITIAL_SETTINGS.address), { streetAddress: 'Shop No 1, Savitri Market, Jagat Farms, Gamma 1', postalCode: '201308' });
  assert.deepEqual(addressParts('Shop 9, New Road, Noida, Uttar Pradesh 201301'), { streetAddress: 'Shop 9, New Road', postalCode: '201301' });
  assert.deepEqual(addressParts('Shop 9'), { streetAddress: 'Shop 9' });
});

test('policy pages carry breadcrumb data and short titles', async () => {
  for (const pathname of ['/shipping-and-delivery', '/returns-policy', '/terms-and-conditions', '/privacy-policy']) {
    const body = await (await request(pathname, createEnv())).response.text();
    assert.match(body, /"@type":"BreadcrumbList"/, pathname);
    assert.ok(body.match(/<title>(.*?)<\/title>/)[1].replaceAll('&amp;', '&').length <= 60, pathname);
  }
});

test('guesses sent at the same moment cannot get past the login limit', async () => {
  const { env, failures } = loginRateLimitEnv();
  const statuses = await Promise.all(Array.from({ length: 30 }, () => login(env, '203.0.113.8', 'wrong-password')));
  assert.equal(statuses.filter((status) => status === 401).length, 5);
  assert.equal(statuses.filter((status) => status === 429).length, 25);
  // The refused guesses do not eat into the owner's account-wide allowance.
  assert.equal([...failures].find(([key]) => key.startsWith('account:'))[1], 5);
});

test('bad logins from one IP cannot lock the owner out from another', async () => {
  const { env } = loginRateLimitEnv();
  for (let index = 0; index < 6; index++) await login(env, '198.51.100.66', 'wrong-password');
  assert.equal(await login(env, '198.51.100.66', 'wrong-password'), 429);
  assert.equal(await login(env, '203.0.113.8', 'correct horse battery staple'), 200);
});

test('successful logins are not counted as failures', async () => {
  const { env, failures } = loginRateLimitEnv();
  for (let index = 0; index < 8; index++) {
    assert.equal(await login(env, '203.0.113.8', 'correct horse battery staple'), 200);
  }
  assert.equal(failures.size, 0);
});

test('the per-account backstop blocks a login spread across many IPs', async () => {
  const { env } = loginRateLimitEnv();
  for (let index = 0; index < 50; index++) {
    assert.equal(await login(env, `192.0.2.${index}`, 'wrong-password'), 401);
  }
  assert.equal(await login(env, '192.0.2.200', 'wrong-password'), 429);
  // Junk sent under a different email does not count against the admin account.
  const { env: otherEnv } = loginRateLimitEnv();
  for (let index = 0; index < 60; index++) await login(otherEnv, `192.0.2.${index}`, 'x', 'someone@example.com');
  assert.equal(await login(otherEnv, '203.0.113.9', 'correct horse battery staple'), 200);
});

test('admin sessions reject duplicate cookies, expired claims, and excessive lifetime', async () => {
  const env = createEnv();
  const product = { ...INITIAL_PRODUCTS[0] };
  const now = Math.floor(Date.now() / 1000);
  const invalidCookies = [
    `${adminCookie(env)}; ${adminCookie(env)}`,
    adminCookie(env, { exp: now - 1 }),
    adminCookie(env, { exp: now + 60 * 60 * 13 }),
  ];

  for (const cookie of invalidCookies) {
    const { response } = await request('/api/products', env, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify(product),
    });
    assert.equal(response.status, 401);
  }
});

test('JSON request bodies are rejected by actual size before parsing', async () => {
  const env = createEnv();
  env.ADMIN_PASSWORD_HASH = 'invalid-hash';
  const { response } = await request('/api/auth/login', env, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(2 * 1024 * 1024));
        controller.enqueue(new Uint8Array(1));
        controller.close();
      },
    }),
    duplex: 'half',
  });
  assert.equal(response.status, 413);
});

test('JSON write endpoints reject non-object payloads', async () => {
  const env = createEnv();
  env.ADMIN_PASSWORD_HASH = 'invalid-hash';
  for (const body of ['null', '[]', '"not an object"']) {
    const { response } = await request('/api/auth/login', env, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    });
    assert.equal(response.status, 400);
  }
});

test('media uploads are bounded before multipart parsing', async () => {
  const env = createEnv();
  const cookie = adminCookie(env);
  const { response } = await request('/api/media/upload', env, {
    method: 'POST',
    headers: {
      cookie,
      'content-type': 'multipart/form-data; boundary=unused',
    },
    body: new ReadableStream({
      start(controller) {
        for (let index = 0; index < 12; index++) {
          controller.enqueue(new Uint8Array(1024 * 1024));
        }
        controller.close();
      },
    }),
    duplex: 'half',
  });
  assert.equal(response.status, 413);
});

test('product writes require an authenticated admin', async () => {
  const product = { ...INITIAL_PRODUCTS[0] };
  const { response } = await request('/api/products', createEnv(), {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(product),
  });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: 'Unauthorized' });
});

test('product writes use an atomic upsert and persist optional nulls', async () => {
  let capturedQuery = '';
  let capturedValues = [];
  const env = createEnv({
    database: {
      prepare(query) {
        return {
          bind(...values) { capturedValues = values; return this; },
          async first() { return { id: 'existing-product' }; },
          async all() { return { results: [] }; },
          async run() { capturedQuery = query; return { success: true }; },
        };
      },
    },
  });
  const product = {
    ...INITIAL_PRODUCTS[0],
    id: 'existing-product',
    price: 1234,
    description: 'Updated product description',
    categoryId: 'cat-cakes',
    available: false,
    images: ['https://example.com/product.webp'],
    oldPrice: undefined,
    weightOptions: undefined,
    weightPrices: undefined,
    selectedWeight: undefined,
    allowFlavourSelection: false,
    allowCustomMessage: undefined,
    customMessagePlaceholder: undefined,
  };
  const { response } = await request('/api/products', env, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', cookie: adminCookie(env) },
    body: JSON.stringify(product),
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.match(capturedQuery, /ON CONFLICT\(id\) DO UPDATE/);
  assert.doesNotMatch(capturedQuery, /INSERT OR REPLACE/);
  assert.equal(capturedValues[0], 'existing-product');
  assert.equal(capturedValues[3], 'Updated product description');
  assert.equal(capturedValues[4], 1234);
  assert.equal(capturedValues[5], null);
  assert.equal(capturedValues[6], 'cat-cakes');
  assert.equal(capturedValues[9], JSON.stringify(['https://example.com/product.webp']));
  assert.equal(capturedValues[12], 0);
  assert.equal(capturedValues[14], null);
  assert.equal(capturedValues[15], null);
  assert.equal(capturedValues[17], null);
  assert.equal(capturedValues[18], null);
});

test('product slug conflicts from MySQL return a conflict response', async () => {
  const env = createEnv({
    database: {
      prepare() {
        return {
          bind() { return this; },
          async first() { return { key: 'store' }; },
          async run() {
            const err = new Error("Column 'id' cannot be null");
            err.code = 'ER_BAD_NULL_ERROR';
            throw err;
          },
        };
      },
    },
  });
  const { response } = await request('/api/products', env, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', cookie: adminCookie(env) },
    body: JSON.stringify({ ...INITIAL_PRODUCTS[0], id: 'new-product' }),
  });

  assert.equal(response.status, 409);
  assert.match((await response.json()).error, /already uses this URL slug/i);
});

test('product validation errors return 422 without executing a write', async () => {
  let writeExecuted = false;
  const env = createEnv({
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() { return { id: 'existing-product' }; },
          async all() { return { results: [] }; },
          async run() { if (query.startsWith('INSERT INTO products')) writeExecuted = true; return { success: true }; },
        };
      },
    },
  });
  const { response } = await request('/api/products', env, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', cookie: adminCookie(env) },
    body: JSON.stringify({ ...INITIAL_PRODUCTS[0], price: 'not-a-number' }),
  });

  assert.equal(response.status, 422);
  assert.equal(writeExecuted, false);
});

test('product database errors are logged and return a safe migration diagnostic', async () => {
  const env = createEnv({
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() { return { id: 'existing-product' }; },
          async all() { return { results: [] }; },
          async run() {
            if (query.startsWith('INSERT INTO products')) {
              throw new Error('D1_ERROR: table products has no column named allow_flavour_selection: SQLITE_ERROR');
            }
            return { success: true };
          },
        };
      },
    },
  });
  const loggedErrors = [];
  const originalConsoleError = console.error;
  console.error = (...args) => loggedErrors.push(args);
  try {
    const { response } = await request('/api/products', env, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie: adminCookie(env) },
      body: JSON.stringify({ ...INITIAL_PRODUCTS[0], id: 'existing-product' }),
    });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      error: 'Product storage needs a database migration. Please contact the administrator.',
    });
    assert.match(String(loggedErrors[0]?.[2]), /no column named allow_flavour_selection/);
  } finally {
    console.error = originalConsoleError;
  }
});

test('GET /api/products returns valid JSON and propagates database failures as errors', async () => {
  const { response } = await request('/api/products');
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(await response.json()));

  const failedEnv = createEnv({
    database: {
      prepare() {
        return {
          async first() { return { id: 'existing-product' }; },
          async all() { throw new Error('database unavailable'); },
          bind() { return this; },
        };
      },
    },
  });
  const failedResponse = await worker.fetch(
    new Request('https://bakesnblooms.in/api/products'),
    failedEnv
  );
  assert.equal(failedResponse.status, 500);
  assert.deepEqual(await failedResponse.json(), { error: 'Internal server error' });
});

test('static asset requests continue to use the asset binding', async () => {
  const { response } = await request('/assets/site.css');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'text/css; charset=utf-8');
  assert.equal(await response.text(), 'body { color: red; }');
});

test('ARD discovery serves a valid catalogue manifest on the correct environment origin', async () => {
  const production = await request('/.well-known/ard.json');
  assert.equal(production.response.status, 200);
  assert.match(production.response.headers.get('content-type'), /application\/json/);
  assert.match(production.response.headers.get('cache-control'), /public,\s*max-age=3600/);

  const productionManifest = await production.response.json();
  assert.equal(productionManifest.entries.length, 1);
  assert.equal(productionManifest.entries[0].identifier, 'urn:air:bakesnblooms.in:catalog:shop');
  assert.equal(productionManifest.entries[0].type, 'text/html');
  assert.equal(productionManifest.entries[0].url, 'https://bakesnblooms.in/shop');
  assert.equal(productionManifest.entries[0].representativeQueries.length, 3);

  const stagingOrigin = 'https://bakesnblooms-staging.workers.dev';
  const staging = await request(
    '/.well-known/ard.json',
    createEnv({ publicOrigin: stagingOrigin }),
    {},
    stagingOrigin
  );
  const stagingManifest = await staging.response.json();
  assert.equal(staging.response.status, 200);
  assert.equal(stagingManifest.entries[0].identifier, 'urn:air:bakesnblooms-staging.workers.dev:catalog:shop');
  assert.equal(stagingManifest.entries[0].url, `${stagingOrigin}/shop`);
});

test('HTML shell advertises the ARD manifest endpoint', async () => {
  const shell = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(shell, /<link rel="ard" href="\/\.well-known\/ard\.json"/);
});

test('Google Shopping feed contains valid, current catalogue entries and size variants', async () => {
  const cake = {
    id: 'cake-1',
    name: 'Cake & <More>',
    slug: 'cake-more',
    description: 'Chocolate & cream <fresh> "daily".',
    price: 699,
    category_id: 'cat-cakes',
    category_name: 'Cakes',
    category_slug: 'cakes',
    images_json: JSON.stringify(['/media/products/cake-main.jpg', 'https://images.example.com/cake-extra.jpg']),
    available: 1,
    weight_options_json: JSON.stringify([
      { weight: '500g', price: 699 },
      { weight: '1kg', price: 999 },
    ]),
    display_order: 1,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  };
  const products = [
    cake,
    {
      id: 'flower-1',
      name: 'Seasonal Roses',
      slug: 'seasonal-roses',
      description: 'A current flower catalogue product.',
      price: 499,
      category_id: 'cat-flowers',
      category_name: 'Flowers',
      category_slug: 'flowers',
      images_json: JSON.stringify(['https://images.example.com/roses.jpg']),
      available: 0,
      weight_options_json: null,
      display_order: 2,
    },
    {
      id: 'gift-1',
      name: 'Gift Box',
      slug: 'gift-box',
      description: 'A current gift catalogue product.',
      price: 349,
      category_id: 'cat-gifts',
      category_name: 'Gifts',
      category_slug: 'gifts',
      images_json: JSON.stringify(['https://images.example.com/gift.jpg']),
      available: 1,
      weight_options_json: null,
      display_order: 3,
    },
    {
      id: 'missing-image',
      name: 'Product without a usable image',
      slug: 'product-without-image',
      description: 'An incomplete product cannot be submitted to Google.',
      price: 100,
      category_id: 'cat-gifts',
      category_name: 'Gifts',
      category_slug: 'gifts',
      images_json: JSON.stringify(['http://images.example.com/not-secure.jpg']),
      available: 1,
      weight_options_json: null,
      display_order: 4,
    },
    {
      id: 'missing-description',
      name: 'Product without a description',
      slug: 'product-without-description',
      description: '',
      price: 100,
      category_id: 'cat-gifts',
      category_name: 'Gifts',
      category_slug: 'gifts',
      images_json: JSON.stringify(['https://images.example.com/incomplete.jpg']),
      available: 1,
      weight_options_json: null,
      display_order: 5,
    },
    {
      id: 'invalid-price',
      name: 'Product with an invalid price',
      slug: 'product-with-invalid-price',
      description: 'A product with an unusable price.',
      price: Number.NaN,
      category_id: 'cat-gifts',
      category_name: 'Gifts',
      category_slug: 'gifts',
      images_json: JSON.stringify(['https://images.example.com/invalid-price.jpg']),
      available: 1,
      weight_options_json: null,
      display_order: 6,
    },
  ];
  const env = createEnv({
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() { return query.includes('SELECT * FROM products') ? cake : null; },
          async all() { return { results: products }; },
          async run() { return { success: true }; },
        };
      },
    },
  });
  const { response } = await request('/feeds/google-shopping.xml', env);
  const xml = await response.text();

  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^application\/xml;\s*charset=utf-8$/i);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assertWellFormedXml(xml);
  assert.match(xml, /<rss version="2\.0" xmlns:g="http:\/\/base\.google\.com\/ns\/1\.0">/);

  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((match) => match[1]);
  assert.equal(items.length, 4, 'two purchasable cake sizes and two complete single items should be present');
  const ids = items.map((item) => xmlText(item, 'id'));
  const variantItems = items.filter((item) => /<g:item_group_id>cake-1<\/g:item_group_id>/.test(item));
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(
    variantItems.map((item) => xmlText(item, 'price')),
    ['699.00 INR', '999.00 INR']
  );
  assert.deepEqual(
    variantItems.map((item) => xmlText(item, 'size')),
    ['500g', '1kg']
  );
  assert.match(items[0], /<g:google_product_category>Food, Beverages &amp; Tobacco &gt; Food Items &gt; Bakery &amp; Dessert Items &gt; Cakes<\/g:google_product_category>/);
  assert.equal(xmlText(items[0], 'title'), 'Cake & <More> - 500g');
  assert.equal(xmlText(items[0], 'description'), 'Chocolate & cream <fresh> "daily".');
  assert.equal(xmlText(items[0], 'link'), 'https://bakesnblooms.in/product/cake-more?weight=500g');
  assert.match(xml, /<link>https:\/\/bakesnblooms\.in\/<\/link>/);
  assert.match(items[0], /<g:image_link>https:\/\/bakesnblooms\.in\/media\/products\/cake-main\.jpg<\/g:image_link>/);
  assert.match(items[0], /<g:additional_image_link>https:\/\/images\.example\.com\/cake-extra\.jpg<\/g:additional_image_link>/);
  assert.equal(xmlText(items[0], 'availability'), 'in_stock');
  assert.equal(xmlText(items[1], 'availability'), 'in_stock');
  assert.equal(xmlText(items[2], 'availability'), 'out_of_stock');
  assert.equal(xmlText(items[2], 'brand'), 'Bakes N Blooms');
  assert.equal(xmlText(items[2], 'identifier_exists'), 'no');
  assert.equal(xmlText(items[2], 'condition'), 'new');
  assert.equal(xmlText(items[2], 'product_type'), 'Flowers');
  assert.doesNotMatch(xml, /FNP|not-secure\.jpg|Product without a usable image|Product without a description|Product with an invalid price/);

  const stagingOrigin = 'https://bakesnblooms-staging-check.workers.dev';
  const stagingEnv = { ...env, PUBLIC_ORIGIN: stagingOrigin };
  const { response: stagingFeedResponse } = await request(
    '/feeds/google-shopping.xml',
    stagingEnv,
    {},
    stagingOrigin
  );
  const stagingFeed = await stagingFeedResponse.text();
  assert.equal(stagingFeedResponse.status, 200);
  assert.match(stagingFeed, new RegExp(`<link>${stagingOrigin}/</link>`));
  assert.match(stagingFeed, new RegExp(`<g:link>${stagingOrigin}/product/cake-more\\?weight=500g<\\/g:link>`));
  assert.match(stagingFeed, new RegExp(`<g:image_link>${stagingOrigin}/media/products/cake-main\\.jpg<\\/g:image_link>`));
  assert.doesNotMatch(stagingFeed, /https:\/\/bakesnblooms\.in/);

  const variantPage = await request('/product/cake-more?weight=1kg', env);
  const variantSchema = jsonLdFrom(await variantPage.response.text());
  const productSchema = variantSchema['@graph'].find((entry) => entry['@type'] === 'Product');
  assert.equal(productSchema.offers.price, 999);
  assert.equal(productSchema.offers.url, 'https://bakesnblooms.in/product/cake-more?weight=1kg');
});

test('Google Shopping item IDs stay unique, deterministic, and within 50 characters', async () => {
  const longWeight = `Celebration size ${'premium custom cake '.repeat(5)}2kg`;
  const product = (id, name, categoryActive = 1, displayOrder = 1) => ({
    id,
    name,
    slug: name.toLowerCase().replaceAll(' ', '-'),
    description: `Description for ${name}.`,
    price: 1499.5,
    category_id: `category-${id}`,
    category_name: categoryActive ? 'Cakes' : 'Seasonal Specials',
    category_slug: categoryActive ? 'cakes' : 'seasonal-specials',
    category_active: categoryActive,
    images_json: JSON.stringify([`https://images.example.com/${id}.jpg`]),
    available: 1,
    weight_options_json: JSON.stringify([
      { weight: longWeight, price: 1499.5 },
      { weight: longWeight.toUpperCase(), price: 1500 },
      { weight: '1kg', price: 999 },
    ]),
    display_order: displayOrder,
  });
  const firstProduct = product('550e8400-e29b-41d4-a716-446655440000', 'Celebration Cake');
  const secondProduct = product('550e8400-e29b-41d4-a716-446655440001', 'Seasonal Cake', 0, 2);
  const singleProduct = {
    ...product('550e8400-e29b-41d4-a716-446655440002', 'Simple Cake', 1, 3),
    weight_options_json: JSON.stringify([{ weight: '500g', price: 500 }]),
  };
  const products = [
    firstProduct,
    secondProduct,
    { ...firstProduct },
    singleProduct,
  ];
  let feedQuery = '';
  const env = createEnv({
    database: {
      prepare(query) {
        feedQuery = query;
        return {
          bind() { return this; },
          async all() { return { results: products }; },
        };
      },
    },
  });

  const fetchFeedIds = async () => {
    const { response } = await request('/feeds/google-shopping.xml', env);
    assert.equal(response.status, 200);
    const xml = await response.text();
    assertWellFormedXml(xml);
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((match) => match[1]);
    return { items, ids: items.map((item) => xmlText(item, 'id')) };
  };
  const firstFeed = await fetchFeedIds();
  const secondFeed = await fetchFeedIds();

  assert.equal(firstFeed.ids.length, 7, 'duplicate weights collapse, duplicate products get unique entries, and single variants remain');
  assert.equal(new Set(firstFeed.ids).size, firstFeed.ids.length);
  assert.ok(firstFeed.ids.every((id) => id.length <= 50));
  assert.deepEqual(secondFeed.ids, firstFeed.ids, 'the same catalogue must produce stable IDs on repeated requests');
  assert.equal(firstFeed.items.filter((item) => /<g:item_group_id>550e8400-e29b-41d4-a716-446655440000<\/g:item_group_id>/.test(item)).length, 4);
  assert.equal(firstFeed.items.filter((item) => /<g:item_group_id>550e8400-e29b-41d4-a716-446655440001<\/g:item_group_id>/.test(item)).length, 2);
  assert.ok(firstFeed.items.some((item) => xmlText(item, 'price') === '1499.50 INR'));
  assert.doesNotMatch(feedQuery, /\b(?:WHERE|AND)\s+c\.active\s*=\s*1\b/i);
  assert.ok(
    firstFeed.items.some((item) => xmlText(item, 'title') === 'Seasonal Cake - 1kg'),
    'products from inactive categories remain in the public shop catalogue and are not silently hidden from the feed'
  );
  assert.ok(firstFeed.ids.every((id) => id.startsWith('bnb-')));
});

test('Google Shopping feed returns an XML error instead of caching or exposing D1 failures', async () => {
  const loggedErrors = [];
  const originalConsoleError = console.error;
  console.error = (...args) => loggedErrors.push(args);
  try {
    const env = createEnv({
      database: {
        prepare() {
          return {
            bind() { return this; },
            async all() { throw new Error('D1 connection details must not be exposed'); },
          };
        },
      },
    });
    const { response } = await request('/feeds/google-shopping.xml', env);
    const xml = await response.text();

    assert.equal(response.status, 500);
    assert.match(response.headers.get('content-type'), /^application\/xml;\s*charset=utf-8$/i);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assertWellFormedXml(xml);
    assert.match(xml, /<error>Product feed temporarily unavailable\.<\/error>/);
    assert.doesNotMatch(xml, /D1 connection details/);
    assert.equal(loggedErrors.length, 1);
  } finally {
    console.error = originalConsoleError;
  }
});

test('POST /api/compliance/consent is disabled until customer contact verification exists', async () => {
  const { response } = await request('/api/compliance/consent', createEnv(), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      customerName: 'Aarav Patel',
      mobile: '9876543210',
      termsAccepted: true,
      termsVersion: '2026.1',
      marketingConsent: true,
    }),
  });
  assert.equal(response.status, 410);
  assert.deepEqual(await response.json(), {
    error: 'Consent records are disabled until customer contact verification is available.',
  });
});

test('POST /api/privacy/data-request registers customer data access and deletion requests', async () => {
  const inserted = [];
  const records = new Map();
  const env = createEnv({
    database: {
      prepare(query) {
        let values = [];
        return {
          bind(...boundValues) { values = boundValues; return this; },
          async first() {
            return query.includes('SELECT request_type')
              ? records.get(values[0]) || null
              : null;
          },
          async run() {
            if (query.includes('INSERT INTO privacy_data_requests') && !records.has(values[0])) {
              inserted.push({ query, values });
              records.set(values[0], {
                request_type: values[1],
                customer_name: values[2],
                contact_info: values[3],
                details: values[4],
              });
            }
            return { success: true };
          },
        };
      },
    },
  });
  const payload = {
    idempotencyKey: '4c2b54bb-1f3a-42b7-8fd5-9d6f71f23c31',
    requestType: 'deletion',
    customerName: ' Pooja Sharma ',
    contactInfo: ' 9876543210 ',
    details: 'Please erase my delivery address history.',
  };
  const { response } = await request('/api/privacy/data-request', env, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.success, true);
  assert.match(data.requestId, /^DR-/);
  assert.match(data.message, /pending review/);
  assert.match(data.message, /does not mean.*completed/);
  assert.match(inserted[0].query, /INSERT INTO privacy_data_requests/);
  assert.equal(inserted[0].values[1], 'deletion');
  assert.equal(inserted[0].values[2], 'Pooja Sharma');
  assert.equal(inserted[0].values[3], '9876543210');

  const duplicate = await request('/api/privacy/data-request', env, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  assert.equal(duplicate.response.status, 200);
  assert.equal((await duplicate.response.json()).requestId, data.requestId);
  assert.equal(inserted.length, 1);

  const conflictingRetry = await request('/api/privacy/data-request', env, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...payload, details: 'Changed request details.' }),
  });
  assert.equal(conflictingRetry.response.status, 409);

  // Missing required contact field should return 422
  const { response: invalidResponse } = await request('/api/privacy/data-request', createEnv(), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ customerName: '' }),
  });
  assert.equal(invalidResponse.status, 422);

  const { response: invalidTypeResponse } = await request('/api/privacy/data-request', createEnv(), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      requestType: 'delete-everything',
      customerName: 'Pooja Sharma',
      contactInfo: '9876543210',
    }),
  });
  assert.equal(invalidTypeResponse.status, 422);
});

test('POST /api/marketing/unsubscribe records an opt-out request', async () => {
  const inserted = [];
  const records = new Map();
  const env = createEnv({
    database: {
      prepare(query) {
        let values = [];
        return {
          bind(...boundValues) { values = boundValues; return this; },
          async first() {
            return query.includes('SELECT contact_value')
              ? records.get(values[0]) || null
              : null;
          },
          async run() {
            if (query.includes('INSERT INTO marketing_unsubscribes') && !records.has(values[0])) {
              inserted.push({ query, values });
              records.set(values[0], {
                contact_value: values[1],
                channel: values[2],
                reason: values[3],
              });
            }
            return { success: true };
          },
        };
      },
    },
  });
  const payload = {
    idempotencyKey: '7c203e5c-8521-4857-b65b-cfe5b11c74d4',
    contactValue: '9876543210',
    channel: 'whatsapp',
    reason: 'Frequency too high',
  };
  const { response } = await request('/api/marketing/unsubscribe', env, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.success, true);
  assert.match(inserted[0].query, /contact_value, channel, reason, created_at/);
  assert.equal(inserted[0].values[1], '9876543210');
  assert.equal(inserted[0].values[2], 'whatsapp');
  assert.equal(inserted[0].values[3], 'Frequency too high');

  const duplicate = await request('/api/marketing/unsubscribe', env, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  assert.equal(duplicate.response.status, 200);
  assert.equal(inserted.length, 1);

  const conflictingRetry = await request('/api/marketing/unsubscribe', env, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...payload, channel: 'email' }),
  });
  assert.equal(conflictingRetry.response.status, 409);

  // Missing contact returns 422
  const { response: missingResponse } = await request('/api/marketing/unsubscribe', createEnv(), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({}),
  });
  assert.equal(missingResponse.status, 422);

  const { response: invalidChannelResponse } = await request('/api/marketing/unsubscribe', createEnv(), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ contactValue: '9876543210', channel: 'sms' }),
  });
  assert.equal(invalidChannelResponse.status, 422);
});

test('privacy and unsubscribe endpoints do not report success when D1 writes fail', async () => {
  const unsuccessfulEnv = createEnv({
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() {
            return query === 'SELECT id FROM products LIMIT 1' ? { id: 'existing-product' } : null;
          },
          async run() { return { success: false }; },
        };
      },
    },
  });
  const failedEnv = createEnv({
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() {
            return query === 'SELECT id FROM products LIMIT 1' ? { id: 'existing-product' } : null;
          },
          async run() { throw new Error('D1 unavailable'); },
        };
      },
    },
  });
  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    const { response: privacyResponse } = await request('/api/privacy/data-request', unsuccessfulEnv, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ customerName: 'Pooja Sharma', contactInfo: '9876543210' }),
    });
    assert.equal(privacyResponse.status, 503);
    assert.deepEqual(await privacyResponse.json(), {
      error: 'Unable to record your privacy request. Please try again later.',
    });

    const { response: unsubscribeResponse } = await request('/api/marketing/unsubscribe', failedEnv, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ contactValue: '9876543210' }),
    });
    assert.equal(unsubscribeResponse.status, 503);
    assert.deepEqual(await unsubscribeResponse.json(), {
      error: 'Unable to record your unsubscribe request. Please try again later.',
    });
  } finally {
    console.error = originalConsoleError;
  }
});

test('privacy and unsubscribe endpoints fail closed when D1 readback is missing', async () => {
  const env = createEnv({
    database: {
      prepare(query) {
        return {
          bind() { return this; },
          async first() {
            return query === 'SELECT id FROM products LIMIT 1' ? { id: 'existing-product' } : null;
          },
          async run() { return { success: true }; },
        };
      },
    },
  });
  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    for (const [path, body] of [
      ['/api/privacy/data-request', { customerName: 'Pooja Sharma', contactInfo: '9876543210' }],
      ['/api/marketing/unsubscribe', { contactValue: '9876543210' }],
    ]) {
      const { response } = await request(path, env, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      assert.equal(response.status, 503);
    }
  } finally {
    console.error = originalConsoleError;
  }
});

test('GET /cancellation-and-refund-policy and /data-request return SSR HTML', async () => {
  for (const path of ['/returns-policy', '/cancellation-and-refund-policy', '/refund-policy']) {
    const { response } = await request(path, createEnv());
    assert.equal(response.status, 200);
    const policyHtml = await response.text();
    assert.match(policyHtml, /prepared on demand/i);
    assert.match(policyHtml, /cannot be cancelled, returned, or refunded/i);
    if (path !== '/returns-policy') {
      assert.match(policyHtml, /<link rel="canonical" href="https:\/\/bakesnblooms\.in\/returns-policy" \/>/);
    }
    assert.doesNotMatch(policyHtml, /100% refund|replacement or full refund/i);
  }

  const { response: dataReqRes } = await request('/data-request', createEnv());
  assert.equal(dataReqRes.status, 200);
  const dataReqHtml = await dataReqRes.text();
  assert.match(dataReqHtml, /Customer Data Rights Portal/);
  assert.match(dataReqHtml, /noindex,nofollow/);
});

const MEDIA_TEST_KEY = 'products/0f0e0d0c-0b0a-4908-8706-050403020100-cake.jpg';

function mediaEnv(images) {
  const env = createEnv();
  const gets = [];
  env.MEDIA = {
    async get(key) {
      gets.push(key);
      if (key !== MEDIA_TEST_KEY) return null;
      return { body: new Response('original-jpeg-bytes').body, httpMetadata: { contentType: 'image/jpeg' } };
    },
  };
  if (images) env.IMAGES = images;
  return { env, gets };
}

test('media variants are resized with the Images binding for listed widths', async () => {
  const calls = [];
  const images = {
    input() {
      return {
        transform(options) {
          calls.push(options);
          return this;
        },
        async output(options) {
          calls.push(options);
          return { response: (init) => new Response('resized-bytes', { headers: { 'content-type': options.format, ...init?.headers } }) };
        },
      };
    },
  };
  const { env } = mediaEnv(images);
  const { response } = await request(`/media/${MEDIA_TEST_KEY}?w=480`, env, { headers: { Accept: 'image/avif,image/webp,*/*' } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/avif');
  assert.equal(response.headers.get('cache-control'), 'public, max-age=31536000, immutable');
  assert.equal(response.headers.get('vary'), 'Accept');
  assert.equal(await response.text(), 'resized-bytes');
  assert.deepEqual(calls[0], { width: 480, fit: 'scale-down' });
  assert.equal(calls[1].format, 'image/avif');
});

test('media variants fall back to the original when resizing is unavailable or the width is not listed', async () => {
  const failing = { input() { return { transform() { return this; }, async output() { throw new Error('9422 quota'); } }; } };
  const { env, gets } = mediaEnv(failing);
  const fallback = await request(`/media/${MEDIA_TEST_KEY}?w=480`, env);
  assert.equal(fallback.response.status, 200);
  assert.equal(fallback.response.headers.get('content-type'), 'image/jpeg');
  assert.equal(await fallback.response.text(), 'original-jpeg-bytes');
  assert.equal(gets.length, 2, 'the original is read again after the failed resize consumed the body');

  const { env: plainEnv } = mediaEnv();
  const unlisted = await request(`/media/${MEDIA_TEST_KEY}?w=333`, plainEnv);
  assert.equal(await unlisted.response.text(), 'original-jpeg-bytes');
  assert.equal(unlisted.response.headers.get('vary'), null);

  const missing = await request('/media/products/0f0e0d0c-0b0a-4908-8706-0504030201ff-missing.jpg?w=480', plainEnv);
  assert.equal(missing.response.status, 404);
});

test('hashed build assets and fonts get a one-year immutable cache; other files do not', async () => {
  const env = createEnv();
  env.ASSETS.fetch = async (assetRequest) => new Response('x', {
    headers: { 'content-type': 'application/javascript', 'cache-control': 'public, max-age=0, must-revalidate', 'x-path': new URL(assetRequest.url).pathname },
  });
  const asset = await request('/assets/index-AbC123.js', env);
  assert.equal(asset.response.headers.get('cache-control'), 'public, max-age=31536000, immutable');
  const font = await request('/fonts/instrument-sans-latin-wght-normal.woff2', env);
  assert.equal(font.response.headers.get('cache-control'), 'public, max-age=31536000, immutable');
  const logo = await request('/website-logo.webp', env);
  assert.equal(logo.response.headers.get('cache-control'), 'public, max-age=0, must-revalidate');
});

test('site schema uses saved store settings and only parses opening hours it understands', async () => {
  const { buildSiteGraph, parseDailyOpeningHours, profileUrls } = await import('../worker/ssr/site-schema.ts');
  assert.deepEqual(parseDailyOpeningHours('Mon - Sun: 10:00 AM - 10:00 PM'), { opens: '10:00', closes: '22:00' });
  assert.deepEqual(parseDailyOpeningHours('Daily 12:00 PM - 12:00 AM'), { opens: '12:00', closes: '00:00' });
  assert.equal(parseDailyOpeningHours('Mon - Sat: 10:00 AM - 9:00 PM'), null);
  assert.equal(parseDailyOpeningHours('Call for timings'), null);

  const store = {
    ...INITIAL_SETTINGS,
    email: 'shop@example.com',
    openingHours: 'Mon - Sun: 10:00 AM - 10:00 PM',
    instagramUrl: 'https://instagram.com/bakesnblooms',
    facebookUrl: 'https://facebook.com/',
    zomatoUrl: 'https://zomato.onelink.me/xqzv/abc',
    swiggyUrl: '',
    magicpinUrl: '',
  };
  assert.deepEqual(profileUrls(store).filter((url) => !url.includes('maps.app.goo.gl')), ['https://instagram.com/bakesnblooms', 'https://zomato.onelink.me/xqzv/abc']);
  const graph = buildSiteGraph(store, { enabled: true, radiusKm: 25, storeLatitude: 28.5, storeLongitude: 77.3 }, 'https://bakesnblooms.in');
  const bakery = graph['@graph'].find((entry) => entry['@type'] === 'Bakery');
  const organization = graph['@graph'].find((entry) => entry['@type'] === 'Organization');
  assert.equal(organization.address, store.address);
  assert.equal(bakery.email, 'shop@example.com');
  assert.deepEqual(bakery.openingHoursSpecification[0], {
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    opens: '10:00',
    closes: '22:00',
  });
  assert.equal(bakery.geo, undefined);
  assert.ok(bakery.alternateName.includes('Bakes N Blooms'), 'links the site to the Bakes N Blooms store listing');
  assert.ok(bakery.sameAs.includes('https://instagram.com/bakesnblooms'));
  assert.equal(graph['@graph'].some((entry) => entry.sameAs?.includes('https://facebook.com/')), false, 'bare profile homepages are skipped');
});

test('rendered pages carry the settings-driven site schema and product pages preload their hero image', async () => {
  const product = INITIAL_PRODUCTS[0];
  const shell = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const { response } = await request(`/product/${encodeURIComponent(product.slug)}`, createEnv({ assetHtml: shell }));
  const body = await response.text();
  assert.match(body, /<script type="application\/ld\+json" id="site-schema">/);
  assert.doesNotMatch(body, /href="\/romantic-celebration-background\.webp"/);
  assert.match(body, /<link rel="preload" as="image" href="[^"]+" (imagesrcset="[^"]+" imagesizes="[^"]+" )?fetchpriority="high" \/>/);

  const home = await (await request('/', createEnv({ assetHtml: shell }))).response.text();
  assert.match(home, /<script type="application\/ld\+json" id="site-schema">/);
  assert.match(home, /Frequently asked questions/);
});
