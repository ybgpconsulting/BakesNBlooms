import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { adminCookie, call, createEnv } from './helpers/worker.mjs';

async function submitPrivacyRequest(env) {
  const response = await call(env, '/api/privacy/data-request', {
    method: 'POST',
    body: { idempotencyKey: randomUUID(), requestType: 'deletion', customerName: 'Test Customer', contactInfo: 'test@example.test', details: 'Please delete my data.' },
  });
  assert.equal(response.status, 200);
  return (await response.json()).requestId;
}

async function submitUnsubscribe(env) {
  const key = randomUUID();
  const response = await call(env, '/api/marketing/unsubscribe', {
    method: 'POST',
    body: { idempotencyKey: key, contactValue: '9999999999', channel: 'whatsapp', reason: 'Too many messages' },
  });
  assert.equal(response.status, 200);
  return `unsub_${key}`;
}

test('admin request queue endpoints require a session', async () => {
  const env = createEnv();
  for (const [pathname, method] of [
    ['/api/admin/privacy-requests', 'GET'],
    ['/api/admin/privacy-requests/status', 'PUT'],
    ['/api/admin/unsubscribes', 'GET'],
    ['/api/admin/unsubscribes/handled', 'PUT'],
  ]) {
    const response = await call(env, pathname, { method, body: method === 'PUT' ? {} : undefined });
    assert.equal(response.status, 401, pathname);
  }
});

test('admins can review privacy requests and record the outcome', async () => {
  const env = createEnv();
  const id = await submitPrivacyRequest(env);
  const cookie = adminCookie(env);

  const list = await (await call(env, '/api/admin/privacy-requests', { headers: { Cookie: cookie } })).json();
  assert.equal(list.length, 1);
  assert.equal(list[0].id, id);
  assert.equal(list[0].status, 'pending');
  assert.equal(list[0].requestType, 'deletion');
  assert.equal(list[0].resolvedAt, null);

  const inReview = await call(env, '/api/admin/privacy-requests/status', { method: 'PUT', headers: { Cookie: cookie }, body: { id, status: 'in_review' } });
  assert.equal((await inReview.json()).resolvedAt, null);

  const completed = await call(env, '/api/admin/privacy-requests/status', { method: 'PUT', headers: { Cookie: cookie }, body: { id, status: 'completed' } });
  assert.equal(completed.status, 200);
  assert.ok((await completed.json()).resolvedAt, 'completing a request records when');

  const bad = await call(env, '/api/admin/privacy-requests/status', { method: 'PUT', headers: { Cookie: cookie }, body: { id, status: 'done' } });
  assert.equal(bad.status, 422);
  const missing = await call(env, '/api/admin/privacy-requests/status', { method: 'PUT', headers: { Cookie: cookie }, body: { id: 'DR-NOPE', status: 'completed' } });
  assert.equal(missing.status, 404);
});

test('admins can mark opt-outs as applied and undo it', async () => {
  const env = createEnv();
  const id = await submitUnsubscribe(env);
  const cookie = adminCookie(env);

  const list = await (await call(env, '/api/admin/unsubscribes', { headers: { Cookie: cookie } })).json();
  assert.equal(list.length, 1);
  assert.equal(list[0].channel, 'whatsapp');
  assert.equal(list[0].handledAt, null);

  const handled = await call(env, '/api/admin/unsubscribes/handled', { method: 'PUT', headers: { Cookie: cookie }, body: { id, handled: true } });
  assert.ok((await handled.json()).handledAt);
  const undone = await call(env, '/api/admin/unsubscribes/handled', { method: 'PUT', headers: { Cookie: cookie }, body: { id, handled: false } });
  assert.equal((await undone.json()).handledAt, null);

  const bad = await call(env, '/api/admin/unsubscribes/handled', { method: 'PUT', headers: { Cookie: cookie }, body: { id, handled: 'yes' } });
  assert.equal(bad.status, 422);
});

test('public privacy and unsubscribe intake still validate and stay idempotent', async () => {
  const env = createEnv();
  const idempotencyKey = randomUUID();
  const body = { idempotencyKey, requestType: 'access', customerName: 'A', contactInfo: 'a@example.test' };
  assert.equal((await call(env, '/api/privacy/data-request', { method: 'POST', body })).status, 200);
  assert.equal((await call(env, '/api/privacy/data-request', { method: 'POST', body })).status, 200);
  assert.equal((await call(env, '/api/privacy/data-request', { method: 'POST', body: { ...body, customerName: 'B' } })).status, 409);
  assert.equal((await call(env, '/api/privacy/data-request', { method: 'POST', body: { ...body, idempotencyKey: randomUUID(), requestType: 'everything' } })).status, 422);
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM privacy_data_requests').get().n, 1);
});
