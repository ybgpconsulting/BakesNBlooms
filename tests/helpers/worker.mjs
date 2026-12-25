// Shared harness for Worker tests that run against a real SQLite-backed D1 (see ./d1.mjs).
import { createHmac, randomUUID } from 'node:crypto';
import worker from '../../worker/index.ts';
import { createTestD1 } from './d1.mjs';

export const ORIGIN = 'https://bakesnblooms.in';

export function createEnv({ rateLimitOk = true } = {}) {
  return {
    DB: createTestD1(),
    MEDIA: {},
    ASSETS: { async fetch() { return new Response('<!doctype html><div id="root"></div>', { headers: { 'content-type': 'text/html' } }); } },
    ADMIN_EMAIL: 'admin@example.com',
    ADMIN_PASSWORD_HASH: '',
    SESSION_SECRET: 'worker-harness-session-secret-at-least-32-characters',
    PUBLIC_WRITE_RATE_LIMITER: { async limit() { return { success: rateLimitOk }; } },
  };
}

export function adminCookie(env) {
  const payload = Buffer.from(JSON.stringify({ email: env.ADMIN_EMAIL, sid: randomUUID(), exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
  const signature = createHmac('sha256', env.SESSION_SECRET).update(payload).digest('base64url');
  return `bnb_admin_session=${payload}.${signature}`;
}

export async function call(env, pathname, { method = 'GET', body, headers = {} } = {}) {
  const init = { method, headers: { ...headers } };
  if (method !== 'GET') init.headers.Origin ??= ORIGIN;
  if (body !== undefined) {
    init.headers['content-type'] = 'application/json';
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  return worker.fetch(new Request(`${ORIGIN}${pathname}`, init), env, { waitUntil() {} });
}
