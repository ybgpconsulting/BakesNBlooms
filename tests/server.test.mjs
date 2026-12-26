// The Node server end to end: real HTTP, real SQLite file and real photos in a temporary folder.
import assert from 'node:assert/strict';
import { pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { brotliDecompressSync } from 'node:zlib';
import sharp from 'sharp';
import { canonicalRedirect, createApp } from '../server/app.ts';
import { defaultDataDir, isReplacedOnDeploy, readConfig } from '../server/config.ts';
import { applyMigrations, backupIfDue, openDatabase, SqliteD1 } from '../server/database.ts';
import { importDump, referencedMediaKeys } from '../server/import-data.ts';
import { clientAddress, isInternalAddress } from '../server/request.ts';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const migrations = path.join(repoRoot, 'migrations');
const work = mkdtempSync(path.join(tmpdir(), 'bnb-server-'));
const appRoot = path.join(work, 'app');
const dataDir = path.join(work, 'data');
const ADMIN = { email: 'server-test@example.test', password: randomUUID() };
let app;
let port;

function passwordHash(password) {
  const salt = randomBytes(16);
  return ['pbkdf2_sha256', 100000, salt.toString('base64url'), pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('base64url')].join(':');
}

/** Raw HTTP, because fetch() hides redirects, encodings and the Host header. */
function send(target, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = httpRequest({ host: '127.0.0.1', port, path: target, method, headers: { ...headers, ...(body ? { 'content-length': Buffer.byteLength(body) } : {}) } }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const buffer = Buffer.concat(chunks);
        resolve({ status: res.statusCode, headers: res.headers, buffer, text: buffer.toString('utf8') });
      });
    });
    req.on('error', reject);
    req.end(body);
  });
}

const live = { host: 'bakesnblooms.in', 'x-forwarded-proto': 'https' };

before(async () => {
  mkdirSync(path.join(appRoot, 'dist', 'assets'), { recursive: true });
  cpSync(migrations, path.join(appRoot, 'migrations'), { recursive: true });
  cpSync(path.join(repoRoot, 'index.html'), path.join(appRoot, 'dist', 'index.html'));
  writeFileSync(path.join(appRoot, 'dist', 'assets', 'app-abc123.js'), `console.log(${JSON.stringify('x'.repeat(4000))})`);
  writeFileSync(path.join(appRoot, 'dist', '.secret'), 'hidden');
  app = await createApp(
    { appRoot, dataDir, port: 0, host: '127.0.0.1', forceHttps: true, trustedProxyHops: 1 },
    { ADMIN_EMAIL: ADMIN.email, ADMIN_PASSWORD_HASH: passwordHash(ADMIN.password), SESSION_SECRET: randomBytes(32).toString('hex') },
  );
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  port = app.server.address().port;
});

after(async () => {
  await app.close();
  rmSync(work, { recursive: true, force: true });
});

test('pages are server-rendered, compressed and revalidated with an ETag', async () => {
  const page = await send('/', { headers: { ...live, 'accept-encoding': 'gzip, br' } });
  assert.equal(page.status, 200);
  assert.equal(page.headers['x-powered-by'], undefined);
  assert.equal(page.headers['content-encoding'], 'br');
  assert.match(page.headers.vary, /Accept-Encoding/);
  assert.equal(page.headers['x-robots-tag'], undefined);
  assert.match(page.headers['strict-transport-security'], /max-age=31536000/);
  assert.match(brotliDecompressSync(page.buffer).toString(), /Shop by category/);
  const again = await send('/', { headers: { ...live, 'if-none-match': page.headers.etag } });
  assert.equal(again.status, 304);
  assert.equal(again.buffer.length, 0);
});

test('unknown pages, products and files are real 404s, for HEAD as well as GET', async () => {
  for (const target of ['/no-such-page', '/product/no-such-product', '/category/no-such-category', '/assets/old-build.js', '/.secret', '/media/products/nope.jpg']) {
    const response = await send(target, { headers: live });
    assert.ok([400, 404].includes(response.status), `${target} returned ${response.status}`);
    assert.doesNotMatch(response.text, /hidden/);
  }
  const head = await send('/product/no-such-product', { method: 'HEAD', headers: live });
  assert.equal(head.status, 404);
  assert.equal(head.buffer.length, 0);
});

test('path tricks cannot reach files outside the build', async () => {
  for (const target of ['/../package.json', '/%2e%2e/%2e%2e/data/bakesnblooms.sqlite', '/assets/..%2f..%2fmigrations/0001_initial.sql', '/media/..%2f..%2fbakesnblooms.sqlite', '//evil.example/x']) {
    const response = await send(target, { headers: live });
    assert.ok(response.status >= 400, `${target} returned ${response.status}`);
    assert.doesNotMatch(response.text, /SQLite format|CREATE TABLE/);
  }
});

test('built files are cached for a year and compressed', async () => {
  const asset = await send('/assets/app-abc123.js', { headers: { ...live, 'accept-encoding': 'br' } });
  assert.equal(asset.status, 200);
  assert.equal(asset.headers['cache-control'], 'public, max-age=31536000, immutable');
  assert.equal(asset.headers['content-encoding'], 'br');
  assert.equal(asset.headers['x-content-type-options'], 'nosniff');
  assert.ok(asset.buffer.length < 500);
  const cached = await send('/assets/app-abc123.js', { headers: { ...live, 'if-none-match': asset.headers.etag } });
  assert.equal(cached.status, 304);
});

test('every page has one address: https, no www, no trailing slash', async () => {
  const cases = [
    ['/shop', { host: 'www.bakesnblooms.in', 'x-forwarded-proto': 'https' }, 'https://bakesnblooms.in/shop'],
    ['/shop/?search=rose', { host: 'www.bakesnblooms.in', 'x-forwarded-proto': 'http' }, 'https://bakesnblooms.in/shop?search=rose'],
    ['/index.html', live, 'https://bakesnblooms.in/'],
  ];
  for (const [target, headers, location] of cases) {
    const response = await send(target, { headers });
    assert.equal(response.status, 301);
    assert.equal(response.headers.location, location);
  }
  assert.equal((await send('/shop', { headers: { host: 'bakesnblooms.in' } })).status, 200, 'a proxy that sends no scheme must not cause a redirect loop');
  assert.equal(canonicalRedirect(new URL('http://bakesnblooms.in/shop'), false), null);
  assert.equal(canonicalRedirect(new URL('https://bakesnblooms.in/media/products/'), true), null);
});

test('a temporary hosting address is kept out of search results', async () => {
  const response = await send('/', { headers: { host: 'example.hostingersite.com', 'x-forwarded-proto': 'https' } });
  assert.equal(response.headers['x-robots-tag'], 'noindex, nofollow');
  assert.match(response.text, /<link rel="canonical" href="https:\/\/bakesnblooms\.in\/"/);
});

test('admin can sign in with a ":" password hash, upload a photo, and delete it with its resized copies', async () => {
  const json = { ...live, origin: 'https://bakesnblooms.in', 'content-type': 'application/json' };
  const login = await send('/api/auth/login', { method: 'POST', headers: json, body: JSON.stringify(ADMIN) });
  assert.equal(login.status, 200, login.text);
  assert.match(login.headers['set-cookie'][0], /HttpOnly; Secure; SameSite=Lax/);
  const cookie = login.headers['set-cookie'][0].split(';')[0];

  const photo = await sharp({ create: { width: 1200, height: 900, channels: 3, background: '#b83a52' } }).jpeg().toBuffer();
  const form = new FormData();
  form.append('file', new File([photo], 'cake photo.jpg', { type: 'image/jpeg' }));
  form.append('folder', 'products');
  const encoded = new Request('http://x/', { method: 'POST', body: form });
  const upload = await send('/api/media/upload', {
    method: 'POST',
    headers: { ...live, origin: 'https://bakesnblooms.in', cookie, 'content-type': encoded.headers.get('content-type') },
    body: Buffer.from(await encoded.arrayBuffer()),
  });
  assert.equal(upload.status, 200, upload.text);
  const { url, key } = JSON.parse(upload.text);

  const original = await send(url, { headers: live });
  assert.equal(original.headers['content-type'], 'image/jpeg');
  assert.deepEqual(original.buffer, photo);
  const [resized, sameTime] = await Promise.all([send(`${url}?w=480`, { headers: live }), send(`${url}?w=480`, { headers: live })]);
  assert.equal(resized.headers['content-type'], 'image/webp');
  assert.equal((await sharp(resized.buffer).metadata()).width, 480);
  assert.deepEqual(resized.buffer, sameTime.buffer);
  assert.equal((await send(`${url}?w=480`, { headers: { ...live, 'if-none-match': resized.headers.etag } })).status, 304);
  assert.equal((await send(`${url}?w=481`, { headers: live })).headers['content-type'], 'image/jpeg');
  assert.ok(existsSync(path.join(dataDir, 'media-cache', `${key}.480.webp`)));

  const removed = await send('/api/media', { method: 'DELETE', headers: { ...json, cookie }, body: JSON.stringify({ key }) });
  assert.equal(removed.status, 200, removed.text);
  assert.equal((await send(url, { headers: live })).status, 404);
  assert.equal(existsSync(path.join(dataDir, 'media-cache', `${key}.480.webp`)), false);
});

test('public writes are limited per visitor, and a visitor cannot forge their address', async () => {
  const order = (forged, realAddress) => send('/api/orders', {
    method: 'POST',
    headers: { ...live, origin: 'https://bakesnblooms.in', 'content-type': 'application/json', 'cf-connecting-ip': forged, 'x-forwarded-for': `${forged}, ${realAddress}` },
    body: '{}',
  });
  const statuses = [];
  for (let index = 0; index < 12; index += 1) statuses.push((await order(`198.51.100.${index}`, '203.0.113.7')).status);
  assert.deepEqual(statuses.slice(0, 10), Array(10).fill(422));
  assert.deepEqual(statuses.slice(10), [429, 429]);
  assert.equal((await order('203.0.113.7', '203.0.113.8')).status, 422);
});

test('the visitor address only comes from proxy headers when a proxy is really in front', () => {
  const req = (remoteAddress, forwarded) => ({ socket: { remoteAddress }, headers: { 'x-forwarded-for': forwarded } });
  assert.equal(clientAddress(req('8.8.8.8', '1.2.3.4'), 1), '8.8.8.8');
  assert.equal(clientAddress(req('::ffff:127.0.0.1', '9.9.9.9, 1.2.3.4'), 1), '1.2.3.4');
  assert.equal(clientAddress(req('127.0.0.1', '1.2.3.4, 5.6.7.8'), 2), '1.2.3.4');
  assert.equal(clientAddress(req('127.0.0.1', 'garbage'), 1), '127.0.0.1');
  assert.equal(isInternalAddress(undefined), true);
  assert.equal(isInternalAddress('172.32.0.1'), false);
});

test('data can never be stored where a deploy would wipe it', () => {
  const deployed = '/home/u1/domains/bakesnblooms.in/hbuilds/versions/42/nodejs';
  assert.equal(isReplacedOnDeploy(deployed), true);
  assert.equal(defaultDataDir(deployed, {}, '/home/u1'), path.join('/home/u1', 'bakesnblooms-data'));
  assert.throws(() => readConfig({ DATA_DIR: path.join(work, 'public_html', 'data') }, appRoot), /replaced on every deploy/);
  assert.throws(() => readConfig({}, path.join(work, 'nothing-here')), /npm run build/);
});

test('health check answers without touching the site', async () => {
  const response = await send('/healthz');
  assert.equal(response.status, 200);
  assert.equal(response.text, '{"ok":true}');
});

test('a failed batch leaves the database unchanged', async () => {
  const database = new SqliteD1(':memory:');
  applyMigrations(database, migrations);
  const insert = (id, slug) => database.prepare('INSERT INTO categories (id,name,slug) VALUES (?,?,?)').bind(id, id, slug);
  await assert.rejects(database.batch([insert('a', 'same'), insert('b', 'same')]), /UNIQUE/);
  assert.equal((await database.prepare('SELECT COUNT(*) AS total FROM categories').first('total')), 0);
  assert.deepEqual(applyMigrations(database, migrations), [], 'migrations run once');
  database.close();
});

test('the old default address is corrected, and an address typed in the admin is kept', () => {
  const sql = readFileSync(path.join(migrations, '0013_store_address.sql'), 'utf8');
  const database = new SqliteD1(':memory:');
  applyMigrations(database, migrations);
  const run = (key, value) => {
    database.raw.prepare('INSERT OR REPLACE INTO settings (`key`, value_json, updated_at) VALUES (?, ?, ?)').run(key, JSON.stringify(value), 'now');
    database.raw.exec(sql);
    return JSON.parse(database.raw.prepare('SELECT value_json FROM settings WHERE `key` = ?').get(key).value_json);
  };
  const oldAddress = 'Shop No 1, S Block, Savitri Market, nearby Amrit Plaza, Jagat Farm, Block E, Block F, Gamma 1, Greater Noida, Uttar Pradesh 201310';
  assert.deepEqual(run('store', { phone: '1', address: oldAddress }), { phone: '1', address: 'Shop No 1, Savitri Market, Jagat Farms, Gamma 1, Greater Noida 201308' });
  assert.deepEqual(run('store', { address: 'Shop 9, New Road, Noida 201301' }), { address: 'Shop 9, New Road, Noida 201301' });
  assert.deepEqual(run('homepage', { d: 'Shop No 1, S Block, Savitri Market, nearby Amrit Plaza, Greater Noida.' }), { d: 'Shop No 1, Savitri Market, Jagat Farms, Gamma 1, Greater Noida 201308.' });
  // The Hostinger MySQL copy of this change must use the same text.
  const mysqlCode = readFileSync(path.join(repoRoot, 'server', 'mysql-database.ts'), 'utf8');
  for (const [, text] of sql.matchAll(/'(Shop No 1[^']+)'/g)) assert.ok(mysqlCode.includes(`'${text}'`), text);
  database.close();
});

test('daily backups are complete copies and only the latest seven are kept', () => {
  const directory = path.join(work, 'backups-test');
  const database = openDatabase(path.join(work, 'backup-source'), migrations);
  database.raw.exec("INSERT INTO settings VALUES ('probe', '1', 'now')");
  for (let day = 1; day <= 9; day += 1) assert.ok(backupIfDue(database, directory, new Date(Date.UTC(2027, 0, day))));
  assert.equal(backupIfDue(database, directory, new Date(Date.UTC(2027, 0, 9))), null);
  database.close();
  const files = readdirSync(directory);
  assert.equal(files.length, 7);
  const copy = new DatabaseSync(path.join(directory, files.at(-1)), { readOnly: true });
  assert.equal(copy.prepare("SELECT value_json FROM settings WHERE key = 'probe'").get().value_json, '1');
  copy.close();
});

test('a Cloudflare D1 export imports with links repaired and photos listed', () => {
  const photo = `products/${randomUUID()}-rose.jpg`;
  const database = openDatabase(path.join(work, 'import'), migrations);
  const old = readdirSync(migrations).sort().filter((name) => name < '0012').map((name) => readFileSync(path.join(migrations, name), 'utf8')).join('\n');
  const counts = importDump(database, `PRAGMA defer_foreign_keys=TRUE;\n${old}
    INSERT INTO categories (id,name,slug,image) VALUES ('c1','Flowers','flowers','/media/${photo}');
    INSERT INTO products (id,name,slug,price,category_id,images_json,created_at,updated_at) VALUES ('p1','Rose','rose',99,'c1','["/media/${photo}"]','n','n');
    INSERT INTO login_rate_limits VALUES ('ip:x', 1, 1);`);
  assert.equal(counts.products, 1);
  assert.equal(counts.login_rate_limits, undefined);
  assert.deepEqual({ ...database.raw.prepare('SELECT category_name, category_slug FROM products').get() }, { category_name: 'Flowers', category_slug: 'flowers' });
  assert.deepEqual(referencedMediaKeys(database), [photo]);
  database.close();
});

test('admin catalogue edits reach the public pages without losing data', async () => {
  const json = { ...live, origin: 'https://bakesnblooms.in', 'content-type': 'application/json' };
  const login = await send('/api/auth/login', { method: 'POST', headers: json, body: JSON.stringify(ADMIN) });
  const headers = { ...json, cookie: login.headers['set-cookie'][0].split(';')[0] };
  const put = (target, value) => send(target, { method: 'PUT', headers, body: JSON.stringify(value) });
  const list = async (target) => JSON.parse((await send(target, { headers: live })).text);

  const category = { id: 'test cat/1', name: 'Test Treats', slug: 'test-treats', description: 'Treats', image: 'https://example.com/t.jpg', active: true, displayOrder: 99 };
  assert.equal((await put('/api/categories', category)).status, 200);
  const product = {
    id: 'test prod/1', name: 'Save $& Cake', slug: 'save-cake', description: 'A cake for testing.', price: 500, sku: 'SKU-1',
    categoryId: category.id, categoryName: category.name, categorySlug: category.slug, images: ['https://example.com/t.jpg'],
    featured: false, bestseller: false, available: true, displayOrder: 1, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
  };
  const saved = await put('/api/products', product);
  assert.equal(saved.status, 200, saved.text);
  const { sku: _sku, ...withoutSku } = product;
  assert.equal((await put('/api/products', withoutSku)).status, 200);
  assert.equal((await list('/api/products')).find((item) => item.id === product.id).sku, 'SKU-1', 'a save without a SKU keeps the stored one');

  const productPage = await send('/product/save-cake', { headers: live });
  assert.match(productPage.text, /<title>Save \$&amp; Cake/);
  assert.match(productPage.text, /id="bnb-page-data">[^<]*Save \$& Cake/);
  assert.doesNotMatch(productPage.text, /bnb-route-chunks/);

  // A rename reaches the products; a slug that is already taken is refused and removes nothing.
  assert.equal((await put('/api/categories', { ...category, name: 'Party Treats', slug: 'party-treats' })).status, 200);
  assert.equal((await list('/api/products')).find((item) => item.id === product.id).categorySlug, 'party-treats');
  const savedCategories = await list('/api/categories');
  const clash = await put('/api/categories', { ...category, slug: 'cakes' });
  assert.equal(clash.status, 409);
  assert.deepEqual(await list('/api/categories'), savedCategories);

  assert.equal((await send('/category/party-treats', { headers: live })).status, 200);
  assert.equal((await put('/api/categories', { ...category, slug: 'party-treats', active: false })).status, 200);
  assert.equal((await send('/category/party-treats', { headers: live })).status, 404, 'a hidden category is gone');

  assert.equal((await send(`/api/products/${encodeURIComponent(product.id)}`, { method: 'DELETE', headers })).status, 200);
  assert.equal((await list('/api/products')).some((item) => item.id === product.id), false);
  assert.equal((await send('/product/save-cake', { headers: live })).status, 404);
});

test('admin queues can be paged past the first 200 rows', async () => {
  const folder = mkdtempSync(path.join(work, 'paging-'));
  const paged = await createApp(
    { appRoot, dataDir: folder, port: 0, host: '127.0.0.1', forceHttps: false, trustedProxyHops: 0 },
    { ADMIN_EMAIL: ADMIN.email, ADMIN_PASSWORD_HASH: passwordHash(ADMIN.password), SESSION_SECRET: randomBytes(32).toString('hex') },
  );
  await new Promise((resolve) => paged.server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${paged.server.address().port}`;
  try {
    const db = new DatabaseSync(path.join(folder, readdirSync(folder).find((name) => name.endsWith('.sqlite'))));
    const columns = db.prepare('PRAGMA table_info(orders)').all().filter((column) => column.notnull && column.dflt_value === null || column.name === 'id');
    const insert = db.prepare(`INSERT INTO orders (${columns.map((c) => c.name)}) VALUES (${columns.map(() => '?')})`);
    for (let index = 0; index < 205; index++) {
      insert.run(...columns.map((c) => (c.name === 'id' ? `order-${String(index).padStart(3, '0')}` : c.name.endsWith('_json') ? '[]' : c.name.endsWith('_at') ? '2026-12-01T00:00:00.000Z' : /INT|REAL/.test(c.type) ? 1 : `x${index}`)));
    }
    db.close();
    const login = await fetch(`${origin}/api/auth/login`, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(ADMIN) });
    const cookie = login.headers.getSetCookie()[0].split(';')[0];
    const page = async (offset) => {
      const body = await (await fetch(`${origin}/api/admin/orders?offset=${offset}`, { headers: { cookie } })).json();
      return Array.isArray(body) ? body : body.orders;
    };
    const [first, second] = [await page(0), await page(200)];
    assert.equal(first.length, 200);
    assert.equal(second.length, 5);
    assert.equal(new Set([...first, ...second].map((order) => order.id)).size, 205);
  } finally {
    await paged.close();
  }
});
