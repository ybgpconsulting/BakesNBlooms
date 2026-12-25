// Starts the site for Playwright with its own local data and test-only admin credentials: a local Worker, or
// with E2E_SERVER=node the Node server that runs on Hostinger.
// Nothing here talks to Cloudflare: migrations use --local and the state lives under .wrangler/e2e-state.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PERSIST_DIR = '.wrangler/e2e-state';
const PORT = process.env.E2E_PORT || '8788';
const wrangler = 'node_modules/wrangler/bin/wrangler.js';

// Values are passed with --var rather than --env-file, because .env parsing expands the
// "$" separators inside the PBKDF2 password hash and corrupts it.
const testVars = readFileSync('tests/e2e/e2e.env', 'utf8')
  .split(/\r?\n/)
  .filter((line) => line && !line.startsWith('#'))
  .map((line) => {
    const at = line.indexOf('=');
    return [line.slice(0, at), line.slice(at + 1).replace(/^(['"])(.*)\1$/, '$2')];
  });

if (process.env.E2E_SERVER === 'node') startNodeServer();
else startWorker();

function startNodeServer() {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'bnb-e2e-'));
  const server = spawn(process.execPath, ['dist-server/server.mjs'], {
    stdio: 'inherit',
    env: { ...process.env, ...Object.fromEntries(testVars), PORT, HOST: '127.0.0.1', DATA_DIR: dataDir, FORCE_HTTPS: 'false' },
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal));
  server.on('exit', (code) => {
    rmSync(dataDir, { force: true, recursive: true });
    process.exit(code ?? 0);
  });
}

function startWorker() {

const migrate = spawnSync(
  process.execPath,
  [wrangler, 'd1', 'migrations', 'apply', 'bakesnblooms', '--local', '--persist-to', PERSIST_DIR],
  { stdio: 'inherit', env: { ...process.env, CI: 'true' } },
);
if (migrate.status !== 0) process.exit(migrate.status ?? 1);

const server = spawn(
  process.execPath,
  [
    wrangler, 'dev',
    '--port', PORT,
    '--ip', '127.0.0.1',
    '--persist-to', PERSIST_DIR,
    ...testVars.flatMap(([name, value]) => ['--var', `${name}:${value}`]),
    '--show-interactive-dev-session=false',
  ],
  { stdio: 'inherit' },
);
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal));
server.on('exit', (code) => process.exit(code ?? 0));
}
