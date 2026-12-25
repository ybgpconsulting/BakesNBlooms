import { dirname, resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const configPath = resolve(root, 'wrangler.staging.toml');
const config = readFileSync(configPath, 'utf8').replace(/\r\n/g, '\n');
const productionConfig = readFileSync(resolve(root, 'wrangler.toml'), 'utf8');
const template = readFileSync(resolve(root, 'wrangler.staging.example.toml'), 'utf8').replace(/\r\n/g, '\n');

if (config.includes('REPLACE_WITH_STAGING_') || config.includes('staging-admin@example.invalid')) {
  throw new Error('Replace all staging placeholders in wrangler.staging.toml before deploying.');
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const configShape = template
  .replace(/REPLACE_WITH_STAGING_[A-Z0-9_]+/g, '\0')
  .replace('staging-admin@example.invalid', '\0')
  .split('\0')
  .map(escapeRegExp)
  .join('[^"\\r\\n]+');

if (!new RegExp(`^${configShape}$`).test(config)) {
  throw new Error('Keep wrangler.staging.toml aligned with the reviewed staging template; change only staging values.');
}

function getValue(text, key) {
  const match = text.match(new RegExp(`^${key}\\s*=\\s*"([^"]+)"`, 'm'));
  if (!match) throw new Error(`Missing ${key} in Wrangler configuration.`);
  return match[1];
}

const stagingName = getValue(config, 'name');
if (!stagingName.startsWith('bakesnblooms-staging-')) {
  throw new Error('The staging Worker name must start with bakesnblooms-staging-.');
}

for (const key of ['name', 'database_id', 'bucket_name', 'namespace_id']) {
  if (getValue(config, key).toLowerCase() === getValue(productionConfig, key).toLowerCase()) {
    throw new Error(`Staging ${key} must differ from the production configuration.`);
  }
}

const stagingOriginText = getValue(config, 'CORS_ORIGIN');
const publicOriginText = getValue(config, 'PUBLIC_ORIGIN');
const stagingOrigin = new URL(stagingOriginText);
const expectedStagingOrigin = process.env.STAGING_WORKERS_DEV_ORIGIN;
if (
  !expectedStagingOrigin
  || expectedStagingOrigin !== stagingOriginText
  || publicOriginText !== stagingOriginText
  || stagingOrigin.protocol !== 'https:'
  || stagingOrigin.origin !== stagingOriginText
  || !stagingOrigin.hostname.startsWith(`${stagingName}.`)
  || !stagingOrigin.hostname.endsWith('.workers.dev')
) {
  throw new Error('Set STAGING_WORKERS_DEV_ORIGIN to the exact HTTPS workers.dev origin for this staging Worker and match CORS_ORIGIN and PUBLIC_ORIGIN.');
}

if (
  !/^\s*workers_dev\s*=\s*true\s*$/m.test(config)
  || /^\s*routes?\s*=/m.test(config)
  || /^\s*\[\[?routes\]\]?\s*$/m.test(config)
) {
  throw new Error('Staging must use its workers.dev hostname; do not attach a production route.');
}

if (/^\s*(ADMIN_PASSWORD_HASH|SESSION_SECRET)\s*=/m.test(config)) {
  throw new Error('Set staging secrets through Wrangler; do not store them in the config file.');
}

function run(args) {
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(['node_modules/vite/bin/vite.js', 'build']);
run(['node_modules/wrangler/bin/wrangler.js', 'deploy', '--config', configPath]);
