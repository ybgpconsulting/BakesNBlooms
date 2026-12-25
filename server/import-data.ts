/// <reference types="node" />
/**
 * Copies the live catalogue from Cloudflare (D1 + R2) into a data folder for the Node server.
 * Run on your own computer, signed in to Cloudflare:  npm run data:pull -- --out hostinger-data
 * It only reads from Cloudflare. Use --sql <file> to import an existing `wrangler d1 export` file,
 * and --skip-media to leave the photos out.
 */

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { mediaKey } from '../worker/validation';
import { openDatabase, type SqliteD1 } from './database';

/** Sessions and login counters belong to the old host. */
const SKIPPED_TABLES = /^(sqlite_|_cf_|d1_migrations$|admin_session_revocations$|login_rate_limits$)/;
const PARALLEL_DOWNLOADS = 3;

/** Loads a D1 SQL dump into an already migrated database, matching columns by name. Returns rows per table. */
export function importDump(target: SqliteD1, dump: string): Record<string, number> {
  const source = new DatabaseSync(':memory:');
  const counts: Record<string, number> = {};
  try {
    source.exec(dump);
    const names = (database: DatabaseSync) => database
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()
      .map((row) => String(row.name)).filter((name) => !SKIPPED_TABLES.test(name));
    const columns = (database: DatabaseSync, table: string) => database.prepare(`PRAGMA table_info("${table}")`).all().map((row) => String(row.name));
    const targetTables = new Set(names(target.raw));
    target.transaction(() => {
      for (const table of names(source)) {
        if (!targetTables.has(table)) {
          console.warn(`Skipped table "${table}": the website does not use it.`);
          continue;
        }
        const known = new Set(columns(target.raw, table));
        const shared = columns(source, table).filter((column) => known.has(column));
        const list = shared.map((column) => `"${column}"`).join(',');
        const insert = target.raw.prepare(`INSERT INTO "${table}" (${list}) VALUES (${shared.map(() => '?').join(',')})`);
        const rows = source.prepare(`SELECT ${list} FROM "${table}"`).all();
        for (const row of rows) insert.run(...shared.map((column) => row[column]));
        counts[table] = rows.length;
      }
      target.raw.exec(`UPDATE products
        SET category_name = (SELECT c.name FROM categories AS c WHERE c.id = products.category_id),
            category_slug = (SELECT c.slug FROM categories AS c WHERE c.id = products.category_id)
        WHERE EXISTS (SELECT 1 FROM categories AS c WHERE c.id = products.category_id)`);
    });
  } finally {
    source.close();
  }
  return counts;
}

/** Every uploaded photo the catalogue points at. */
export function referencedMediaKeys(database: SqliteD1): string[] {
  const texts = [
    ...database.raw.prepare('SELECT images_json AS value FROM products').all(),
    ...database.raw.prepare('SELECT image AS value FROM categories').all(),
    ...database.raw.prepare('SELECT value_json AS value FROM settings').all(),
  ].map((row) => String(row.value ?? ''));
  const keys = new Set<string>();
  for (const text of texts) {
    for (const match of text.matchAll(/\/media\/((?:products|categories|homepage)\/[A-Za-z0-9._-]+)/g)) {
      const key = mediaKey(match[1]);
      if (key) keys.add(key);
    }
  }
  return [...keys];
}

function wrangler(args: string[], quiet = false): Promise<void> {
  const bin = path.resolve('node_modules/wrangler/bin/wrangler.js');
  return new Promise((resolve, reject) => {
    let output = '';
    const child = spawn(process.execPath, [bin, ...args], { stdio: quiet ? ['ignore', 'pipe', 'pipe'] : 'inherit' });
    child.stdout?.on('data', (chunk) => { output += chunk; });
    child.stderr?.on('data', (chunk) => { output += chunk; });
    child.once('error', reject);
    child.once('exit', (code) => (code === 0 ? resolve() : reject(new Error(output.trim().slice(-400) || `Wrangler stopped with code ${code}.`))));
  });
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: { out: { type: 'string', default: 'hostinger-data' }, sql: { type: 'string' }, 'skip-media': { type: 'boolean', default: false } },
  });
  const out = path.resolve(values.out);
  const databaseFile = path.join(out, 'bakesnblooms.sqlite');
  if (existsSync(databaseFile)) throw new Error(`${databaseFile} already exists. Choose another --out folder so nothing is overwritten.`);
  mkdirSync(out, { recursive: true });

  const dumpFile = values.sql ? path.resolve(values.sql) : path.join(out, 'd1-export.sql');
  if (!values.sql && !existsSync(dumpFile)) await wrangler(['d1', 'export', 'bakesnblooms', '--remote', '--output', dumpFile]);
  const dump = readFileSync(dumpFile, 'utf8');

  const database = openDatabase(out, path.resolve('migrations'));
  let keys: string[];
  try {
    for (const [table, rows] of Object.entries(importDump(database, dump))) console.warn(`${table}: ${rows} rows`);
    keys = referencedMediaKeys(database);
  } catch (err) {
    database.close();
    for (const suffix of ['', '-wal', '-shm']) rmSync(databaseFile + suffix, { force: true });
    throw err;
  }
  database.close();
  if (!values.sql) rmSync(dumpFile, { force: true });
  if (values['skip-media']) return;

  console.warn(`Downloading ${keys.length} photos…`);
  const failed: string[] = [];
  let done = 0;
  const queue = [...keys];
  await Promise.all(Array.from({ length: PARALLEL_DOWNLOADS }, async () => {
    for (let key = queue.shift(); key; key = queue.shift()) {
      const file = path.join(out, 'media', key);
      if (!existsSync(file) || statSync(file).size === 0) {
        mkdirSync(path.dirname(file), { recursive: true });
        try {
          await wrangler(['r2', 'object', 'get', `bakesnblooms/${key}`, '--remote', '--file', file], true);
        } catch (err) {
          rmSync(file, { force: true });
          failed.push(`${key}: ${err instanceof Error ? err.message.split('\n').at(-1) : 'failed'}`);
        }
      }
      done += 1;
      if (done % 25 === 0) console.warn(`${done} of ${keys.length}`);
    }
  }));
  if (failed.length) {
    console.error(`${failed.length} photos could not be downloaded:\n${failed.join('\n')}`);
    process.exitCode = 1;
  }
  console.warn(`Done. Upload the contents of ${out} to the server's data folder while the website is stopped.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
