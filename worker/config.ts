/// <reference types="@cloudflare/workers-types" />
/** Worker environment bindings, shared constants and public-origin resolution. */


export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  ASSETS: Fetcher;
  ADMIN_EMAIL: string;
  ADMIN_PASSWORD_HASH: string;
  SESSION_SECRET: string;
  INDEXNOW_KEY?: string;
  /** Google Business Profile connection for the live rating; made by `npm run google:connect`. All four or none. */
  GOOGLE_BUSINESS_CLIENT_ID?: string;
  GOOGLE_BUSINESS_CLIENT_SECRET?: string;
  GOOGLE_BUSINESS_REFRESH_TOKEN?: string;
  /** accounts/{id}/locations/{id} */
  GOOGLE_BUSINESS_LOCATION?: string;
  CORS_ORIGIN?: string;
  PUBLIC_ORIGIN?: string;
  PUBLIC_WRITE_RATE_LIMITER: RateLimit;
  /** Optional Cloudflare Images binding used to serve resized /media variants. */
  IMAGES?: ImagesBinding;
}

export type JsonObject = Record<string, unknown>;
export const PRODUCTION_ORIGIN = 'https://bakesnblooms.in';
export const PRODUCTION_HOSTNAME = new URL(PRODUCTION_ORIGIN).hostname;
export const COOKIE_NAME = 'bnb_admin_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 12;
export const MAX_JSON_BYTES = 2 * 1024 * 1024;
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_UPLOAD_REQUEST_BYTES = MAX_UPLOAD_BYTES + 1024 * 1024;
export const LOGIN_WINDOW_SECONDS = 15 * 60;
export const LOGIN_MAX_ATTEMPTS = 5;
/** Failed logins allowed per admin email across all IPs in one window: a brute-force backstop. */
export const LOGIN_MAX_ACCOUNT_FAILURES = 50;
export const MIN_PBKDF2_ITERATIONS = 100000;
export const MAX_PBKDF2_ITERATIONS = 600000;
export const MEDIA_KEY_PATTERN = /^(products|categories|homepage)\/[0-9a-f-]{36}-[A-Za-z0-9._-]{1,100}\.(?:jpg|jpeg|png|webp|avif)$/i;


export function workerPublicOrigin(env: Env): string {
  if (!env.PUBLIC_ORIGIN) return PRODUCTION_ORIGIN;
  const origin = new URL(env.PUBLIC_ORIGIN);
  if (origin.protocol !== 'https:' || origin.origin !== env.PUBLIC_ORIGIN) {
    throw new Error('PUBLIC_ORIGIN must be an HTTPS origin.');
  }
  return origin.origin;
}
