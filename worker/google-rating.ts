/// <reference types="@cloudflare/workers-types" />
/**
 * Daily sync of the shop's Google rating and review count from the Google Business Profile API.
 *
 * Not the Places API: its terms do not allow storing ratings. The Business Profile API allows it for up to
 * 30 days, so older figures are deleted and the site returns to the ones saved in the admin settings.
 */

import { INITIAL_SETTINGS } from '../src/data/initialData';
import { type GoogleRating, isValidRating, savedRating } from '../src/utils/googleRating';
import type { Env } from './config';
import { setting } from './store';

const SETTING_KEY = 'google_rating';
const HOUR = 60 * 60 * 1000;
const SYNC_EVERY_MS = 24 * HOUR;
const RETRY_AFTER_MS = HOUR;
const MAX_AGE_MS = 30 * 24 * HOUR;
const REQUEST_TIMEOUT_MS = 8000;

interface StoredRating {
  rating?: number;
  count?: number;
  /** When the figures came from Google. */
  fetchedAt?: string;
  attemptedAt?: string;
  /** Why the last attempt failed, in words for the admin. */
  error?: string;
}

export interface GoogleRatingStatus extends GoogleRating {
  connected: boolean;
  source: 'google' | 'saved';
  fetchedAt?: string;
  error?: string;
}

class SyncError extends Error {}

function credentials(env: Env) {
  const { GOOGLE_BUSINESS_CLIENT_ID: id, GOOGLE_BUSINESS_CLIENT_SECRET: secret, GOOGLE_BUSINESS_REFRESH_TOKEN: token, GOOGLE_BUSINESS_LOCATION: location } = env;
  return id && secret && token && location ? { id, secret, token, location } : null;
}

const age = (iso: string | undefined) => (iso ? Date.now() - Date.parse(iso) : Infinity);

async function readStored(env: Env): Promise<StoredRating> {
  const stored = await setting<unknown>(env, SETTING_KEY, null);
  if (!stored || typeof stored !== 'object') return {};
  const value = stored as StoredRating;
  if (value.fetchedAt && !(age(value.fetchedAt) < MAX_AGE_MS)) {
    await env.DB.prepare('DELETE FROM settings WHERE `key` = ?').bind(SETTING_KEY).run();
    return { attemptedAt: value.attemptedAt, error: value.error };
  }
  return value;
}

async function write(env: Env, value: StoredRating): Promise<void> {
  await env.DB.prepare('INSERT OR REPLACE INTO settings (`key`,value_json,updated_at) VALUES (?,?,?)')
    .bind(SETTING_KEY, JSON.stringify(value), new Date().toISOString()).run();
}

export async function googleRatingStatus(env: Env): Promise<GoogleRatingStatus> {
  const connected = Boolean(credentials(env));
  const [stored, store] = await Promise.all([readStored(env), setting(env, 'store', INITIAL_SETTINGS)]);
  return connected && isValidRating(stored.rating, stored.count)
    ? { connected, source: 'google', rating: stored.rating!, count: stored.count!, fetchedAt: stored.fetchedAt, error: stored.error }
    : { connected, source: 'saved', ...savedRating(store), error: connected ? stored.error : undefined };
}

/** The figures to show. Never fails: a page must not break over its rating. */
export async function currentGoogleRating(env: Env): Promise<GoogleRating> {
  try {
    const { rating, count } = await googleRatingStatus(env);
    return { rating, count };
  } catch {
    return savedRating({});
  }
}

async function fetchFromGoogle(env: Env): Promise<GoogleRating> {
  const login = credentials(env);
  if (!login) throw new SyncError('Google is not connected.');
  if (!/^accounts\/\d+\/locations\/\d+$/.test(login.location)) {
    throw new SyncError('GOOGLE_BUSINESS_LOCATION should look like accounts/123/locations/456.');
  }
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: login.id, client_secret: login.secret, refresh_token: login.token, grant_type: 'refresh_token' }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (tokenResponse.status >= 500) throw new SyncError('Google is not responding. The site will try again.');
  const { access_token: accessToken } = await tokenResponse.json<{ access_token?: string }>().catch(() => ({ access_token: undefined }));
  if (!tokenResponse.ok || !accessToken) throw new SyncError('Google no longer accepts the saved connection. Run "npm run google:connect" again.');

  // v4.9 rather than the newer Reviews API, which is still an alpha that Google may change.
  const response = await fetch(`https://mybusiness.googleapis.com/v4/${login.location}/reviews?pageSize=1`, {
    headers: { authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (response.status === 403) throw new SyncError('Google refused access. The project may still be waiting for Business Profile API approval, or the API is not enabled.');
  if (response.status === 404) throw new SyncError('Google could not find this business location.');
  if (response.status === 429) throw new SyncError('Google allows no more requests right now. A limit of 0 means the project is not approved yet.');
  if (!response.ok) throw new SyncError(`Google answered with an error (${response.status}).`);
  const body = await response.json<{ averageRating?: number; totalReviewCount?: number }>();
  const rating = Math.round(Number(body.averageRating) * 10) / 10;
  const count = Number(body.totalReviewCount);
  // An unverified profile reports zero; keep the last good figures.
  if (!isValidRating(rating, count)) throw new SyncError('Google returned no rating. Check that the business profile is verified.');
  return { rating, count };
}

/** Fetches the figures now and saves the outcome. */
export async function syncGoogleRating(env: Env): Promise<GoogleRatingStatus> {
  const attemptedAt = new Date().toISOString();
  try {
    await write(env, { ...await fetchFromGoogle(env), fetchedAt: attemptedAt, attemptedAt });
  } catch (err) {
    const message = err instanceof SyncError ? err.message : 'Google could not be reached. The site will try again.';
    console.warn(`Google rating sync failed: ${message}`);
    await write(env, { ...await readStored(env), attemptedAt, error: message });
  }
  return googleRatingStatus(env);
}

const nextCheck = new WeakMap<Env, number>();

/** Rides on page requests, because a small host stops idle processes and timers with them. */
export async function syncGoogleRatingIfDue(env: Env): Promise<void> {
  if (!credentials(env) || Date.now() < (nextCheck.get(env) ?? 0)) return;
  nextCheck.set(env, Date.now() + 10 * 60 * 1000);
  try {
    const stored = await readStored(env);
    if (age(stored.fetchedAt) >= SYNC_EVERY_MS && age(stored.attemptedAt) >= RETRY_AFTER_MS) await syncGoogleRating(env);
  } catch (err) {
    console.warn('Google rating check failed.', err instanceof Error ? err.message : err);
  }
}
