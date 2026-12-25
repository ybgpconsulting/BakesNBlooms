/** Starts the website on a Node host such as Hostinger. Built to dist-server/server.mjs by `npm run build`. */

import { existsSync } from 'node:fs';
import path from 'node:path';
import { createApp } from './app';
import { readConfig } from './config';

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 16)) {
  throw new Error(`Node ${process.versions.node} is too old: choose Node 24 in the hosting panel (the built-in SQLite database needs it).`);
}

const appRoot = path.resolve(import.meta.dirname, '..');
// For running it outside a hosting panel; variables that are already set win.
const envFile = path.join(appRoot, '.env.server');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const config = readConfig(process.env, appRoot);
const app = await createApp(config, process.env);

if (!app.env.ADMIN_PASSWORD_HASH || app.env.SESSION_SECRET.length < 32) {
  console.warn('Admin sign-in is off until ADMIN_PASSWORD_HASH and SESSION_SECRET (32+ characters) are set.');
}

app.server.listen(config.port as number, config.host, () => {
  console.warn(`Bakes N Blooms is running on ${config.host}:${config.port}; data folder: ${config.dataDir}`);
});
app.server.on('error', (err) => {
  console.error('The server could not start.', err);
  process.exit(1);
});

let closing = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    if (closing) return;
    closing = true;
    app.close().then(() => process.exit(0), (err: unknown) => {
      console.error('Shutdown failed.', err);
      process.exit(1);
    });
  });
}
