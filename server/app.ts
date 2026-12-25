/// <reference types="@cloudflare/workers-types" />
/** HTTP handling for a Node host: redirects, static files and photos, then the shared backend in worker/. */

import { createHash } from 'node:crypto';
import { type IncomingMessage, type Server, type ServerResponse, createServer } from 'node:http';
import path from 'node:path';
import express from 'express';
import worker from '../worker/index';
import { type Env, PRODUCTION_HOSTNAME } from '../worker/config';
import { withSecurityHeaders } from '../worker/http';
import { seedIfEmpty } from '../worker/store';
import { compress, isCompressible, preferredEncoding } from './compression';
import type { ServerConfig } from './config';
import { backupIfDue, openDatabase, SqliteD1 } from './database';
import { MediaStore } from './media';
import { MySqlD1, mysqlConfigFromEnv } from './mysql-database';
import { RateLimiter } from './rate-limit';
import { clientAddress, requestUrl, toFetchRequest } from './request';
import { StaticFiles } from './static';

const BACKUP_CHECK_MS = 60 * 60 * 1000;

export interface App {
  server: Server;
  env: Env;
  /** Stops accepting requests, finishes the running ones and closes the database. */
  close: () => Promise<void>;
}

function isLocalHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname.endsWith('.localhost');
}

/** One address per page: https, no www, no trailing slash, no /index.html. Null means "serve it as is". */
export function canonicalRedirect(url: URL, forceHttps: boolean): string | null {
  const target = new URL(url);
  if (target.hostname === `www.${PRODUCTION_HOSTNAME}`) target.hostname = PRODUCTION_HOSTNAME;
  if (forceHttps && target.hostname === PRODUCTION_HOSTNAME && target.protocol === 'http:') {
    target.protocol = 'https:';
    target.port = '';
  }
  if (!/^\/(api|media)(\/|$)/.test(target.pathname)) {
    if (/^\/index\.html?$/i.test(target.pathname)) target.pathname = '/';
    else if (target.pathname.length > 1 && target.pathname.endsWith('/')) target.pathname = target.pathname.replace(/\/+$/, '') || '/';
  }
  return target.href === url.href ? null : target.href;
}

export async function createApp(config: ServerConfig, processEnv: NodeJS.ProcessEnv): Promise<App> {
  const statics = new StaticFiles(path.join(config.appRoot, 'dist'));
  const migrationsDir = path.join(config.appRoot, 'migrations');
  const mysqlConfig = mysqlConfigFromEnv(processEnv);
  const database = mysqlConfig
    ? await MySqlD1.open(mysqlConfig, config.dataDir, migrationsDir)
    : openDatabase(config.dataDir, migrationsDir);
  const media = new MediaStore(config.dataDir);
  const backgroundTasks = new Set<Promise<unknown>>();
  const backupDir = path.join(config.dataDir, 'backups');
  let nextBackupCheck = 0;

  const env = {
    DB: database,
    MEDIA: media,
    ASSETS: {
      // Only page requests get here (files are answered below), so this is always the app shell or a 404.
      async fetch(request: Request) {
        const isFile = /\.[a-z0-9]{2,11}$/i.test(new URL(request.url).pathname);
        return isFile
          ? new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } })
          : new Response(statics.indexHtml, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
      },
    },
    PUBLIC_WRITE_RATE_LIMITER: new RateLimiter(10, 60_000),
    ADMIN_EMAIL: processEnv.ADMIN_EMAIL?.trim() || 'admin@bakesnblooms.in',
    ADMIN_PASSWORD_HASH: processEnv.ADMIN_PASSWORD_HASH?.trim() ?? '',
    SESSION_SECRET: processEnv.SESSION_SECRET?.trim() ?? '',
    INDEXNOW_KEY: processEnv.INDEXNOW_KEY?.trim() || undefined,
    GOOGLE_BUSINESS_CLIENT_ID: processEnv.GOOGLE_BUSINESS_CLIENT_ID?.trim() || undefined,
    GOOGLE_BUSINESS_CLIENT_SECRET: processEnv.GOOGLE_BUSINESS_CLIENT_SECRET?.trim() || undefined,
    GOOGLE_BUSINESS_REFRESH_TOKEN: processEnv.GOOGLE_BUSINESS_REFRESH_TOKEN?.trim() || undefined,
    GOOGLE_BUSINESS_LOCATION: processEnv.GOOGLE_BUSINESS_LOCATION?.trim() || undefined,
    CORS_ORIGIN: processEnv.CORS_ORIGIN?.trim() || undefined,
  } as unknown as Env;

  const executionContext = {
    waitUntil(task: Promise<unknown>) {
      const tracked = Promise.resolve(task).catch((err: unknown) => console.error('Background task failed.', err)).finally(() => backgroundTasks.delete(tracked));
      backgroundTasks.add(tracked);
    },
    passThroughOnException() {},
  } as unknown as ExecutionContext;

  /** The host stops idle processes, so a timer would never fire; the check rides on requests instead. */
  function backUpWhenDue(): void {
    const now = Date.now();
    if (now < nextBackupCheck) return;
    nextBackupCheck = now + BACKUP_CHECK_MS;
    try {
      const file = database instanceof SqliteD1 ? backupIfDue(database, backupDir) : null;
      if (file) console.warn(`Database backed up to ${file}`);
    } catch (err) {
      console.error('Database backup failed.', err);
    }
  }

  function commonHeaders(url: URL): Record<string, string> {
    const headers = Object.fromEntries(withSecurityHeaders(new Response(null), url).headers);
    // The host's temporary address must not compete with the real domain in search results.
    if (url.hostname !== PRODUCTION_HOSTNAME && !isLocalHost(url.hostname)) headers['x-robots-tag'] = 'noindex, nofollow';
    return headers;
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = requestUrl(req, PRODUCTION_HOSTNAME);
    if (!url) {
      res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Bad request');
      return;
    }
    if (url.pathname === '/healthz') {
      await database.healthCheck();
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
      res.end('{"ok":true}');
      return;
    }

    const isRead = req.method === 'GET' || req.method === 'HEAD';
    const redirect = canonicalRedirect(url, config.forceHttps);
    if (redirect) {
      res.writeHead(isRead ? 301 : 308, { ...commonHeaders(url), location: redirect, 'cache-control': 'public, max-age=3600' });
      res.end();
      return;
    }

    const encoding = preferredEncoding(req.headers['accept-encoding'] as string | undefined);
    if (isRead) {
      const file = statics.get(url.pathname);
      if (file) {
        const headers: Record<string, string> = {
          ...commonHeaders(url),
          'content-type': file.contentType,
          'cache-control': file.cacheControl,
          etag: file.etag,
          vary: 'Accept-Encoding',
        };
        if (req.headers['if-none-match']?.replace(/^W\//, '') === file.etag) {
          res.writeHead(304, headers);
          res.end();
          return;
        }
        const result = await statics.encoded(file, encoding);
        if (result.encoding) headers['content-encoding'] = result.encoding;
        headers['content-length'] = String(result.body.length);
        res.writeHead(200, headers);
        res.end(req.method === 'HEAD' ? undefined : result.body);
        return;
      }
      if (url.pathname.startsWith('/media/')) {
        await media.serve(req, res, url, commonHeaders(url));
        return;
      }
    }

    // A brand-new database gets the starter catalogue before the first page is rendered.
    await seedIfEmpty(env);

    // Pages are rendered for HEAD exactly as for GET, so crawlers see the same status either way.
    const method = req.method === 'HEAD' && !url.pathname.startsWith('/api') ? 'GET' : req.method;
    const request = toFetchRequest(req, url, clientAddress(req, config.trustedProxyHops), method);
    const response = await worker.fetch(request, env, executionContext);
    await send(req, res, response, url, encoding);
    backUpWhenDue();
  }

  async function send(req: IncomingMessage, res: ServerResponse, response: Response, url: URL, encoding: ReturnType<typeof preferredEncoding>): Promise<void> {
    const headers: Record<string, string | string[]> = { ...Object.fromEntries(response.headers), ...pickRobots(url) };
    const cookies = response.headers.getSetCookie();
    if (cookies.length) headers['set-cookie'] = cookies;
    let body = Buffer.from(await response.arrayBuffer());
    const contentType = response.headers.get('content-type') ?? '';
    const cacheable = response.status === 200 && !/no-store/.test(response.headers.get('cache-control') ?? '');
    if (cacheable && body.length) {
      const etag = `W/"${createHash('sha1').update(body).digest('base64url')}"`;
      headers.etag = etag;
      if (req.headers['if-none-match'] === etag) {
        res.writeHead(304, headers);
        res.end();
        return;
      }
    }
    if (isCompressible(contentType, body.length)) {
      headers.vary = [response.headers.get('vary'), 'Accept-Encoding'].filter(Boolean).join(', ');
      if (encoding) {
        body = await compress(body, encoding, 'dynamic');
        headers['content-encoding'] = encoding;
      }
    }
    if (body.length || ![204, 304].includes(response.status)) headers['content-length'] = String(body.length);
    res.writeHead(response.status, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  function pickRobots(url: URL): Record<string, string> {
    const value = commonHeaders(url)['x-robots-tag'];
    return value ? { 'x-robots-tag': value } : {};
  }

  const application = express();
  application.disable('x-powered-by');
  application.use((req, res) => {
    handle(req, res).catch((err: unknown) => {
      console.error(`Request failed: ${req.method} ${req.url?.split('?')[0]}`, err);
      if (res.headersSent) res.destroy();
      else {
        res.writeHead(500, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
        res.end('{"error":"Internal server error"}');
      }
    });
  });
  const server = createServer(application);
  // Longer than the usual 60 s proxy keep-alive, so the proxy never reuses a connection we just closed.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 70_000;

  backUpWhenDue();

  return {
    server,
    env,
    async close() {
      if (server.listening) {
        await new Promise<void>((resolve) => {
          server.close(() => resolve());
          server.closeIdleConnections();
          setTimeout(() => server.closeAllConnections(), 5_000).unref();
        });
      }
      await Promise.race([Promise.allSettled(backgroundTasks), new Promise((resolve) => { setTimeout(resolve, 5_000).unref(); })]);
      await database.close();
    },
  };
}
