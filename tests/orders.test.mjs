import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { INITIAL_PRODUCTS } from '../src/data/initialData.ts';
import { getWeightPrice } from '../src/utils/productPricing.ts';
import { orderReference } from '../src/utils/orders.ts';
import { adminCookie, call, createEnv } from './helpers/worker.mjs';

const sized = INITIAL_PRODUCTS.find((product) => product.available && product.weightPrices?.length > 1);
const simple = INITIAL_PRODUCTS.find((product) => product.available && !product.weightPrices?.length);

test('fixtures include a product with sizes and one without', () => {
  assert.ok(sized, 'a seeded product with weight-wise prices');
  assert.ok(simple, 'a seeded product without weight-wise prices');
});

test('POST /api/orders records an order with server-computed prices', async () => {
  const env = createEnv();
  const orderKey = randomUUID();
  const weight = sized.weightPrices.at(-1).weight;
  const response = await call(env, '/api/orders', {
    method: 'POST',
    body: {
      orderKey,
      pincode: '201310',
      items: [
        { productId: sized.id, quantity: 2, weight, unitPrice: 1 },
        { productId: simple.id, quantity: 1, price: 0 },
      ],
    },
  });
  assert.equal(response.status, 201);
  const result = await response.json();
  const expected = getWeightPrice(sized, weight).price * 2 + simple.price;
  assert.equal(result.reference, orderReference(orderKey));
  assert.equal(result.subtotal, expected, 'client-sent prices are ignored');
  assert.equal(result.itemCount, 3);

  const row = env.DB.raw.prepare('SELECT * FROM orders WHERE id = ?').get(orderKey);
  assert.equal(row.status, 'whatsapp_started');
  assert.equal(row.delivery_pincode, '201310');
  const lines = JSON.parse(row.items_json);
  assert.deepEqual(Object.keys(lines[0]).sort(), ['flavour', 'lineTotal', 'name', 'productId', 'quantity', 'unitPrice', 'weight']);
  assert.equal(lines[0].weight, weight);
});

test('orders store no customer personal data', async () => {
  const env = createEnv();
  const orderKey = randomUUID();
  await call(env, '/api/orders', {
    method: 'POST',
    body: {
      orderKey,
      customerName: 'Riya',
      phone: '9999999999',
      address: 'Flat 1',
      items: [{ productId: simple.id, quantity: 1, customMessage: 'Happy birthday Riya' }],
    },
  });
  const columns = env.DB.raw.prepare('PRAGMA table_info(orders)').all().map((column) => column.name);
  for (const forbidden of ['customer_name', 'customer_phone', 'phone', 'address', 'email']) {
    assert.ok(!columns.includes(forbidden), `orders table has no ${forbidden} column`);
  }
  const row = env.DB.raw.prepare('SELECT items_json FROM orders WHERE id = ?').get(orderKey);
  assert.doesNotMatch(row.items_json, /Riya|9999999999|Flat 1/);
});

test('retrying the same order is idempotent; reusing a key for a different cart is rejected', async () => {
  const env = createEnv();
  const orderKey = randomUUID();
  const body = { orderKey, items: [{ productId: simple.id, quantity: 1 }] };
  assert.equal((await call(env, '/api/orders', { method: 'POST', body })).status, 201);
  assert.equal((await call(env, '/api/orders', { method: 'POST', body })).status, 201);
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 1);

  const conflict = await call(env, '/api/orders', {
    method: 'POST',
    body: { orderKey, items: [{ productId: simple.id, quantity: 5 }] },
  });
  assert.equal(conflict.status, 409);
});

test('invalid orders are rejected', async () => {
  const env = createEnv();
  const cases = [
    { items: [{ productId: simple.id, quantity: 1 }] }, // no key
    { orderKey: 'not-a-uuid', items: [{ productId: simple.id, quantity: 1 }] },
    { orderKey: randomUUID(), items: [] },
    { orderKey: randomUUID(), items: [{ productId: simple.id, quantity: 0 }] },
    { orderKey: randomUUID(), items: [{ productId: simple.id, quantity: 100 }] },
    { orderKey: randomUUID(), items: [{ productId: simple.id, quantity: 1.5 }] },
    { orderKey: randomUUID(), items: [{ productId: simple.id, quantity: 1 }], pincode: '12345' },
    { orderKey: randomUUID(), items: Array.from({ length: 31 }, () => ({ productId: simple.id, quantity: 1 })) },
  ];
  for (const body of cases) {
    const response = await call(env, '/api/orders', { method: 'POST', body });
    assert.equal(response.status, 422, JSON.stringify(body).slice(0, 80));
  }
  const unknown = await call(env, '/api/orders', { method: 'POST', body: { orderKey: randomUUID(), items: [{ productId: 'nope', quantity: 1 }] } });
  assert.equal(unknown.status, 422);
  const badSize = await call(env, '/api/orders', { method: 'POST', body: { orderKey: randomUUID(), items: [{ productId: sized.id, quantity: 1, weight: '99kg' }] } });
  assert.equal(badSize.status, 422);
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 0);
});

test('unavailable products cannot be ordered', async () => {
  const env = createEnv();
  await call(env, '/api/products'); // seed
  env.DB.raw.prepare('UPDATE products SET available = 0 WHERE id = ?').run(simple.id);
  const response = await call(env, '/api/orders', { method: 'POST', body: { orderKey: randomUUID(), items: [{ productId: simple.id, quantity: 1 }] } });
  assert.equal(response.status, 422);
});

test('order creation is rate limited and origin checked', async () => {
  const limited = await call(createEnv({ rateLimitOk: false }), '/api/orders', {
    method: 'POST',
    body: { orderKey: randomUUID(), items: [{ productId: simple.id, quantity: 1 }] },
  });
  assert.equal(limited.status, 429);

  const crossSite = await call(createEnv(), '/api/orders', {
    method: 'POST',
    headers: { Origin: 'https://evil.example' },
    body: { orderKey: randomUUID(), items: [{ productId: simple.id, quantity: 1 }] },
  });
  assert.equal(crossSite.status, 403);
});

test('admins can list orders and update their status; guests cannot', async () => {
  const env = createEnv();
  const orderKey = randomUUID();
  await call(env, '/api/orders', { method: 'POST', body: { orderKey, items: [{ productId: simple.id, quantity: 2 }] } });

  assert.equal((await call(env, '/api/admin/orders')).status, 401);
  assert.equal((await call(env, '/api/admin/orders/status', { method: 'PUT', body: { id: orderKey, status: 'confirmed' } })).status, 401);

  const cookie = adminCookie(env);
  const list = await call(env, '/api/admin/orders', { headers: { Cookie: cookie } });
  assert.equal(list.status, 200);
  const orders = await list.json();
  assert.equal(orders.length, 1);
  assert.equal(orders[0].reference, orderReference(orderKey));
  assert.equal(orders[0].items[0].quantity, 2);

  const update = await call(env, '/api/admin/orders/status', { method: 'PUT', headers: { Cookie: cookie }, body: { id: orderKey, status: 'confirmed' } });
  assert.equal(update.status, 200);
  assert.equal((await update.json()).status, 'confirmed');

  const filtered = await call(env, '/api/admin/orders?status=delivered', { headers: { Cookie: cookie } });
  assert.deepEqual(await filtered.json(), []);
  assert.equal((await call(env, '/api/admin/orders?status=bogus', { headers: { Cookie: cookie } })).status, 400);
  assert.equal((await call(env, '/api/admin/orders/status', { method: 'PUT', headers: { Cookie: cookie }, body: { id: randomUUID(), status: 'confirmed' } })).status, 404);
  assert.equal((await call(env, '/api/admin/orders/status', { method: 'PUT', headers: { Cookie: cookie }, body: { id: orderKey, status: 'shipped' } })).status, 422);
});

test('admin GET routes work without a request body', async () => {
  const env = createEnv();
  const response = await call(env, '/api/admin/menu-import/history', { headers: { Cookie: adminCookie(env) } });
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(await response.json()));
});
