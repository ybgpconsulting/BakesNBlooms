/** Node server settings, read from environment variables once at startup. */

import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

export interface ServerConfig {
  /** Folder holding dist/, migrations/ and dist-server/. */
  appRoot: string;
  /** Folder for the SQLite file, photos and backups. Must survive a deploy. */
  dataDir: string;
  /** A number, or a socket path when the host hands one over. */
  port: number | string;
  host: string;
  forceHttps: boolean;
  /** How many reverse proxies append to X-Forwarded-For in front of this process. */
  trustedProxyHops: number;
}

/** Hostinger replaces these folders on every deploy, so nothing that must last can live in them. */
const REPLACED_ON_DEPLOY = new Set(['hbuilds', 'public_html', '.builds']);

export function isReplacedOnDeploy(directory: string): boolean {
  return path.resolve(directory).split(/[\\/]+/).some((part) => REPLACED_ON_DEPLOY.has(part));
}

/** On a server the data goes in the account's home folder; on a developer's machine it stays in the project. */
export function defaultDataDir(appRoot: string, env: NodeJS.ProcessEnv, home = homedir()): string {
  const isServer = env.NODE_ENV === 'production' || isReplacedOnDeploy(appRoot);
  return isServer ? path.join(home, 'bakesnblooms-data') : path.join(appRoot, '.data');
}

export function readConfig(env: NodeJS.ProcessEnv, appRoot: string): ServerConfig {
  if (!existsSync(path.join(appRoot, 'dist', 'index.html'))) {
    throw new Error(`The website build is missing (${path.join(appRoot, 'dist')}). Run "npm run build" before starting the server.`);
  }
  const dataDir = path.resolve(env.DATA_DIR?.trim() || defaultDataDir(appRoot, env));
  if (isReplacedOnDeploy(dataDir)) {
    throw new Error(`DATA_DIR (${dataDir}) is inside a folder that is replaced on every deploy, so products, orders and photos would be lost. Use a folder outside it, such as ${path.join(homedir(), 'bakesnblooms-data')}.`);
  }
  const rawPort = env.PORT?.trim() || '3000';
  const hops = Number(env.TRUSTED_PROXY_HOPS || 1);
  return {
    appRoot,
    dataDir,
    port: /^\d+$/.test(rawPort) ? Number(rawPort) : rawPort,
    host: env.HOST?.trim() || '0.0.0.0',
    forceHttps: env.FORCE_HTTPS?.trim().toLowerCase() !== 'false',
    trustedProxyHops: Number.isInteger(hops) && hops >= 1 && hops <= 5 ? hops : 1,
  };
}
