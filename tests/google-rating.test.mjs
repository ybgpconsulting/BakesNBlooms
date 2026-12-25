// The Google rating sync against real SQL, with Google's servers simulated.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { INITIAL_SETTINGS } from '../src/data/initialData.ts';
import { withGoogleRating } from '../src/utils/googleRating.ts';
import { currentGoogleRating, googleRatingStatus, syncGoogleRating, syncGoogleRatingIfDue } from '../worker/google-rating.ts';
import { adminCookie, call, createEnv } from './helpers/worker.mjs';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const DAY = 24 * 60 * 60 * 1000;

function connectedEnv() {
  return Object.assign(createEnv(), {
    GOOGLE_BUSINESS_CLIENT_ID: 'client', GOOGLE_BUSINESS_CLIENT_SECRET: 'client-secret-value',
    GOOGLE_BUSINESS_REFRESH_TOKEN: 'refresh-token-value', GOOGLE_BUSINESS_LOCATION: 'accounts/1/locations/2',
  });
}

function mockGoogle({ token = 200, reviews = 200, body = { averageRating: 4.7832, totalReviewCount: 1512 } } = {}) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return String(url).startsWith('https://oauth2.googleapis.com/')
      ? Response.json(token === 200 ? { access_token: 'access' } : { error: 'invalid_grant' }, { status: token })
      : Response.json(body, { status: reviews });
  };
  return calls;
}

const stored = async (env) => JSON.parse((await env.DB.prepare("SELECT value_json FROM settings WHERE key = 'google_rating'").first())?.value_json ?? 'null');
const store = (env, value) => env.DB.prepare('INSERT OR REPLACE INTO settings (key,value_json,updated_at) VALUES (?,?,?)').bind('google_rating', JSON.stringify(value), '').run();
const ago = (ms) => new Date(Date.now() - ms).toISOString();

test('a sync saves the rounded rating and count, and asks Google only once a day', async () => {
  const env = connectedEnv();
  const calls = mockGoogle();
  await syncGoogleRatingIfDue(env);
  assert.deepEqual(calls.map((entry) => entry.url), [
    'https://oauth2.googleapis.com/token',
    'https://mybusiness.googleapis.com/v4/accounts/1/locations/2/reviews?pageSize=1',
  ]);
  assert.equal(calls[1].init.headers.authorization, 'Bearer access');
  assert.deepEqual(await currentGoogleRating(env), { rating: 4.8, count: 1512 });
  // Another process (fresh env object, same database) must not ask again.
  await syncGoogleRatingIfDue({ ...env });
  assert.equal(calls.length, 2);
  await store(env, { rating: 4.8, count: 1512, fetchedAt: ago(DAY + 1000), attemptedAt: ago(DAY + 1000) });
  await syncGoogleRatingIfDue({ ...env });
  assert.equal(calls.length, 4);
});

test('a failed sync keeps the last figures, explains why, waits an hour, and never leaks a secret', async () => {
  for (const [options, reason] of [
    [{ token: 400 }, /google:connect/],
    [{ reviews: 403 }, /approval/],
    [{ reviews: 429 }, /not approved/],
    [{ body: {} }, /verified/],
  ]) {
    const env = connectedEnv();
    await store(env, { rating: 4.6, count: 500, fetchedAt: ago(2 * DAY), attemptedAt: ago(2 * DAY) });
    const calls = mockGoogle(options);
    await syncGoogleRatingIfDue(env);
    const status = await googleRatingStatus(env);
    assert.deepEqual([status.source, status.rating, status.count], ['google', 4.6, 500]);
    assert.match(status.error, reason);
    assert.doesNotMatch(JSON.stringify([status, await stored(env)]), /secret-value|token-value/);
    const count = calls.length;
    await syncGoogleRatingIfDue({ ...env });
    assert.equal(calls.length, count);
  }
});

test('figures older than 30 days are deleted and the saved ones return', async () => {
  const env = connectedEnv();
  await store(env, { rating: 4.9, count: 900, fetchedAt: ago(30 * DAY + 1000), attemptedAt: ago(1000) });
  assert.deepEqual(await currentGoogleRating(env), { rating: 4.7, count: 484 });
  assert.equal(await stored(env), null);
});

test('nothing is requested until Google is connected', async () => {
  const env = createEnv();
  const calls = mockGoogle();
  await syncGoogleRatingIfDue(env);
  assert.equal(calls.length, 0);
  const headers = { Cookie: adminCookie(env) };
  assert.equal((await call(env, '/api/admin/google-rating')).status, 401);
  assert.equal((await call(env, '/api/admin/google-rating/sync', { method: 'POST', body: {}, headers })).status, 503);
  assert.equal((await (await call(env, '/api/admin/google-rating', { headers })).json()).connected, false);
});

test('admin figures are validated, saved and shown until Google supplies newer ones', async () => {
  const env = connectedEnv();
  const headers = { Cookie: adminCookie(env) };
  const save = (values) => call(env, '/api/settings/store', { method: 'PUT', headers, body: { ...INITIAL_SETTINGS, ...values } });
  for (const bad of [{ googleRating: 5.5, googleReviewCount: 10 }, { googleRating: 4.5 }, { googleRating: 4.5, googleReviewCount: 1.5 }]) {
    assert.equal((await save(bad)).status, 422);
  }
  assert.equal((await save({ googleRating: 4.5, googleReviewCount: 600 })).status, 200);
  assert.deepEqual(await currentGoogleRating(env), { rating: 4.5, count: 600 });
  mockGoogle();
  const synced = await (await call(env, '/api/admin/google-rating/sync', { method: 'POST', body: {}, headers })).json();
  assert.deepEqual([synced.source, synced.rating, synced.count], ['google', 4.8, 1512]);
  env.ASSETS.fetch = async () => new Response('<html><head><title>x</title><meta name="description" content="x" /></head><body><div id="root"></div></body></html>', { headers: { 'content-type': 'text/html' } });
  const page = await (await call(env, '/')).text();
  assert.match(page, /<meta name="description" content="[^"]*4\.8★ rated \(1,512 reviews\)/);
  assert.match(page, /"rating":\{"rating":4\.8,"count":1512\}/);
  assert.equal((await syncGoogleRating(env)).source, 'google');
});

test('only rating figures in a text are replaced', () => {
  const google = { rating: 5, count: 1200 };
  assert.equal(withGoogleRating('4.7★ rated (484 reviews). Opens 8 AM, from ₹400.', google), '5.0★ rated (1,200 reviews). Opens 8 AM, from ₹400.');
  assert.equal(withGoogleRating('Trusted by 484+ Google reviewers since 2019.', google), 'Trusted by 1,200+ Google reviewers since 2019.');
});
