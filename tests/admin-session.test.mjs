import assert from 'node:assert/strict';
import { createHmac, pbkdf2Sync, randomUUID } from 'node:crypto';
import test from 'node:test';
import worker from '../worker/index.ts';
import { INITIAL_PRODUCTS } from '../src/data/initialData.ts';

const ORIGIN = 'https://bakesnblooms.in';
const PASSWORD = 'correct horse battery staple';

function passwordHash(password) {
  const salt = Buffer.alloc(16, 7);
  const hash = pbkdf2Sync(password, salt, 100000, 32, 'sha256');
  return `pbkdf2_sha256$100000$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

function createEnv({ failRevocationReads = false } = {}) {
  const revoked = new Map();
  const statement = (query) => {
    let args = [];
    return {
      bind(...values) { args = values; return this; },
      async first() {
        if (query.includes('admin_session_revocations')) {
          if (failRevocationReads) throw new Error('D1 unavailable');
          return revoked.has(args[0]) ? { revoked: 1 } : null;
        }
        if (query.includes('RETURNING failures')) return { failures: 1 };
        return null;
      },
      async all() { return { results: [] }; },
      async run() {
        if (query.startsWith('INSERT OR IGNORE INTO admin_session_revocations')) revoked.set(args[0], args[1]);
        // Logins read their attempt count back from the same batch.
        return { success: true, results: [{ failures: 1 }] };
      },
    };
  };
  const env = {
    DB: {
      prepare: statement,
      async batch(statements) { return Promise.all(statements.map((item) => item.run())); },
    },
    MEDIA: {},
    ASSETS: { async fetch() { return new Response('<!doctype html><div id="root"></div>', { headers: { 'content-type': 'text/html' } }); } },
    ADMIN_EMAIL: 'admin@example.com',
    ADMIN_PASSWORD_HASH: passwordHash(PASSWORD),
    SESSION_SECRET: 'admin-session-test-secret-at-least-32-characters',
    PUBLIC_WRITE_RATE_LIMITER: { async limit() { return { success: true }; } },
  };
  return { env, revoked };
}

function cookieFor(env, claims = {}) {
  const payload = Buffer.from(JSON.stringify({
    email: env.ADMIN_EMAIL,
    sid: randomUUID(),
    exp: Math.floor(Date.now() / 1000) + 3600,
    ...claims,
  })).toString('base64url');
  const signature = createHmac('sha256', env.SESSION_SECRET).update(payload).digest('base64url');
  return `bnb_admin_session=${payload}.${signature}`;
}

async function call(env, pathname, init = {}) {
  const headers = new Headers(init.headers);
  if (init.method && init.method !== 'GET') headers.set('Origin', ORIGIN);
  const context = { waitUntil() {} };
  return worker.fetch(new Request(`${ORIGIN}${pathname}`, { ...init, headers }), env, context);
}

async function sessionUser(env, cookie) {
  const response = await call(env, '/api/auth/me', { headers: { Cookie: cookie } });
  return (await response.json()).user;
}

test('admin sessions without a valid session id are rejected', async () => {
  const { env } = createEnv();
  assert.equal(await sessionUser(env, cookieFor(env, { sid: undefined })), null);
  assert.equal(await sessionUser(env, cookieFor(env, { sid: 'not-a-uuid' })), null);
  assert.ok(await sessionUser(env, cookieFor(env)));
});

test('logout revokes the session so the cookie cannot be replayed', async () => {
  const { env, revoked } = createEnv();
  const cookie = cookieFor(env);
  assert.ok(await sessionUser(env, cookie));

  const logout = await call(env, '/api/auth/logout', { method: 'POST', headers: { Cookie: cookie } });
  assert.equal(logout.status, 200);
  assert.equal(revoked.size, 1);

  assert.equal(await sessionUser(env, cookie), null);
  const write = await call(env, '/api/products', {
    method: 'PUT',
    headers: { Cookie: cookie, 'content-type': 'application/json' },
    body: JSON.stringify(INITIAL_PRODUCTS[0]),
  });
  assert.equal(write.status, 401);

  assert.ok(await sessionUser(env, cookieFor(env)), 'other sessions stay valid');
});

test('admin access fails closed when revocation state cannot be read', async () => {
  const { env } = createEnv({ failRevocationReads: true });
  assert.equal(await sessionUser(env, cookieFor(env)), null);
});

test('each login issues a session cookie with a unique session id', async () => {
  const { env } = createEnv();
  const sids = new Set();
  for (let i = 0; i < 2; i++) {
    const response = await call(env, '/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: env.ADMIN_EMAIL, password: PASSWORD }),
    });
    assert.equal(response.status, 200);
    const token = response.headers.get('set-cookie').match(/bnb_admin_session=([^;]+)/)[1];
    const claims = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString('utf8'));
    assert.match(claims.sid, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    sids.add(claims.sid);
    assert.ok(await sessionUser(env, `bnb_admin_session=${token}`));
  }
  assert.equal(sids.size, 2);
});
