/// <reference types="@cloudflare/workers-types" />
/** Admin authentication: PBKDF2 passwords, signed session cookies and login rate limiting. */

import { COOKIE_NAME, type Env, LOGIN_MAX_ACCOUNT_FAILURES, LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_SECONDS, MAX_PBKDF2_ITERATIONS, MIN_PBKDF2_ITERATIONS, SESSION_TTL_SECONDS, UUID_PATTERN } from './config';
import { isRecord } from './validation';

let lastLoginRateLimitCleanupWindow = 0;

export function base64Url(bytes: ArrayBuffer | Uint8Array): string {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = ''; data.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(value: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/.test(value) || value.length % 4 === 1) throw new Error('Invalid base64url value.');
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  if (base64Url(bytes) !== value) throw new Error('Non-canonical base64url value.');
  return bytes;
}

export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

export async function hmac(value: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return base64Url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value)));
}

export async function verifyHmac(value: string, signature: Uint8Array, secret: string): Promise<boolean> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('HMAC', key, toArrayBuffer(signature), new TextEncoder().encode(value));
}

export async function createSession(env: Env, email: string): Promise<string> {
  const claims = { email, sid: crypto.randomUUID(), exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS };
  const payload = base64Url(new TextEncoder().encode(JSON.stringify(claims)));
  return `${payload}.${await hmac(payload, env.SESSION_SECRET)}`;
}

export interface AdminSession { sid: string; exp: number }

/** Verifies the signed admin cookie (signature, admin email, expiry, session id). Does not check revocation. */
export async function readAdminSession(request: Request, env: Env): Promise<AdminSession | null> {
  const cookies = request.headers.get('Cookie')?.split(';')
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${COOKIE_NAME}=`)) || [];
  if (cookies.length !== 1 || typeof env.SESSION_SECRET !== 'string' || env.SESSION_SECRET.length < 32) return null;
  const token = cookies[0].slice(COOKIE_NAME.length + 1);
  if (token.length > 2048) return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const signature = fromBase64Url(parts[1]);
    if (signature.length !== 32 || !(await verifyHmac(parts[0], signature, env.SESSION_SECRET))) return null;
    const payload: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fromBase64Url(parts[0])));
    if (
      !isRecord(payload)
      || typeof payload.email !== 'string'
      || typeof payload.sid !== 'string'
      || !UUID_PATTERN.test(payload.sid)
      || typeof payload.exp !== 'number'
      || !Number.isSafeInteger(payload.exp)
    ) return null;
    const now = Math.floor(Date.now() / 1000);
    const valid = payload.email === env.ADMIN_EMAIL.toLowerCase()
      && payload.exp > now
      && payload.exp <= now + SESSION_TTL_SECONDS;
    return valid ? { sid: payload.sid.toLowerCase(), exp: payload.exp } : null;
  } catch { return null; }
}

export async function isAdmin(request: Request, env: Env): Promise<boolean> {
  const session = await readAdminSession(request, env);
  if (!session) return false;
  try {
    const row = await env.DB.prepare('SELECT 1 AS revoked FROM admin_session_revocations WHERE sid = ?')
      .bind(session.sid)
      .first<{ revoked: number }>();
    return row?.revoked !== 1;
  } catch {
    // Fail closed: if revocation state cannot be read, do not grant admin access.
    return false;
  }
}

/** Revokes the current admin session so the cookie cannot be replayed after logout. */
export async function revokeAdminSession(request: Request, env: Env): Promise<void> {
  const session = await readAdminSession(request, env);
  if (!session) return;
  const now = Math.floor(Date.now() / 1000);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM admin_session_revocations WHERE expires_at <= ?').bind(now),
    env.DB.prepare('INSERT OR IGNORE INTO admin_session_revocations (sid, expires_at) VALUES (?, ?)').bind(session.sid, session.exp),
  ]);
}

export async function verifyPassword(password: string, stored?: string): Promise<boolean> {
  if (!stored || stored.length > 200) return false;
  // Hosting panels can expand "$" inside environment values, so ":" is accepted as the separator too.
  const parts = stored.split(stored.includes('$') ? '$' : ':');
  if (parts.length !== 4) return false;
  const [algorithm, iterationsText, saltText, hashText] = parts;
  const iterations = Number(iterationsText);
  if (
    algorithm !== 'pbkdf2_sha256'
    || !/^\d+$/.test(iterationsText)
    || !Number.isSafeInteger(iterations)
    || iterations < MIN_PBKDF2_ITERATIONS
    || iterations > MAX_PBKDF2_ITERATIONS
    || !saltText
    || !hashText
  ) return false;
  let salt: Uint8Array;
  let expected: Uint8Array;
  try {
    salt = fromBase64Url(saltText);
    expected = fromBase64Url(hashText);
  } catch {
    return false;
  }
  if (salt.length !== 16 || expected.length !== 32) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const actual = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: toArrayBuffer(salt), iterations, hash: 'SHA-256' }, key, 256));
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= actual[i] ^ expected[i];
  return difference === 0;
}

export function sessionCookie(value: string, maxAge: number, isSecure: boolean): string {
  const secure = isSecure ? '; Secure' : '';
  return `${COOKIE_NAME}=${value}; Path=/; Max-Age=${maxAge}; Expires=${new Date(Date.now() + maxAge * 1000).toUTCString()}; HttpOnly${secure}; SameSite=Lax`;
}

export async function requestRateKeys(request: Request, email: string, secret: string): Promise<string[]> {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  return [`ip:${ip}`.slice(0, 300), `account:${await hmac(email.toLowerCase().trim(), secret)}`];
}

export async function recordLoginAttempt(env: Env, key: string, now: number): Promise<number> {
  // MySQL applies these assignments left to right, so failures must be set while window_started_at is still the old one.
  const results = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO login_rate_limits (\`key\`, window_started_at, failures) VALUES (?, ?, 1)
       ON CONFLICT(\`key\`) DO UPDATE SET
         failures = CASE WHEN login_rate_limits.window_started_at <= ? THEN 1 ELSE login_rate_limits.failures + 1 END,
         window_started_at = CASE WHEN login_rate_limits.window_started_at <= ? THEN excluded.window_started_at ELSE login_rate_limits.window_started_at END`
    ).bind(key, now, now - LOGIN_WINDOW_SECONDS, now - LOGIN_WINDOW_SECONDS),
    env.DB.prepare('SELECT failures FROM login_rate_limits WHERE `key` = ?').bind(key),
  ]);
  const row = results[1]?.results?.[0] as { failures?: unknown } | undefined;
  if (!row) throw new Error('D1 did not return the updated login attempt count.');
  return Number(row.failures);
}

/** Failure ceiling for a rate-limit key: tight per IP, a looser backstop per account. */
export function loginFailureLimit(key: string): number {
  return key.startsWith('account:') ? LOGIN_MAX_ACCOUNT_FAILURES : LOGIN_MAX_ATTEMPTS;
}

/** True when any key already has its full quota of failures in the current window. */
export async function isLoginBlocked(env: Env, keys: string[], now: number): Promise<boolean> {
  await pruneLoginAttempts(env, now);
  const placeholders = keys.map(() => '?').join(',');
  const rows = await env.DB.prepare(
    `SELECT \`key\`, failures FROM login_rate_limits WHERE \`key\` IN (${placeholders}) AND window_started_at > ?`
  ).bind(...keys, now - LOGIN_WINDOW_SECONDS).all<{ key: string; failures: number }>();
  return (rows.results ?? []).some((row) => Number(row.failures) >= loginFailureLimit(String(row.key)));
}

/**
 * Counts this attempt before the password is checked, so guesses sent at the same moment cannot all
 * slip in under the limit. A successful login clears the count again. Returns false when the quota is used up.
 * The IP comes first: once it is over its limit it no longer adds to the account's count, so one
 * visitor cannot lock the owner out.
 */
export async function reserveLoginAttempt(env: Env, keys: string[], now: number): Promise<boolean> {
  if (await isLoginBlocked(env, keys, now)) return false;
  for (const key of keys) {
    if (await recordLoginAttempt(env, key, now) > loginFailureLimit(key)) return false;
  }
  return true;
}

export async function clearLoginFailures(env: Env, key: string): Promise<void> {
  await env.DB.prepare('DELETE FROM login_rate_limits WHERE `key` = ?').bind(key).run();
}

export async function pruneLoginAttempts(env: Env, now: number): Promise<void> {
  const cleanupWindow = Math.floor(now / LOGIN_WINDOW_SECONDS);
  if (cleanupWindow === lastLoginRateLimitCleanupWindow) return;
  await env.DB.prepare('DELETE FROM login_rate_limits WHERE window_started_at <= ?')
    .bind(now - LOGIN_WINDOW_SECONDS)
    .run();
  lastLoginRateLimitCleanupWindow = cleanupWindow;
}

