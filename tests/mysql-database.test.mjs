import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mysqlConfigFromEnv, translateD1Sql } from '../server/mysql-database.ts';

test('MySQL configuration stays optional locally and rejects incomplete settings', () => {
  assert.equal(mysqlConfigFromEnv({}), null);
  assert.deepEqual(
    mysqlConfigFromEnv({
      DB_HOST: 'localhost',
      DB_PORT: '3307',
      DB_NAME: 'store',
      DB_USER: 'store_user',
      DB_PASSWORD: 'secret',
    }),
    {
      host: '127.0.0.1',
      port: 3307,
      database: 'store',
      user: 'store_user',
      password: 'secret',
    },
  );
  assert.throws(() => mysqlConfigFromEnv({ DB_HOST: 'localhost' }), /configuration is incomplete/i);
});

test('MySQL configuration accepts Hostinger DATABASE_URL values', () => {
  assert.deepEqual(
    mysqlConfigFromEnv({ DATABASE_URL: 'mysql://store_user:p%40ss@db.example.test:3308/store' }),
    {
      host: 'db.example.test',
      port: 3308,
      database: 'store',
      user: 'store_user',
      password: 'p@ss',
    },
  );
});

test('D1 insert conflict syntax is translated to MySQL', () => {
  assert.equal(
    translateD1Sql('INSERT OR IGNORE INTO settings (`key`, value_json) VALUES (?, ?)'),
    'INSERT IGNORE INTO settings (`key`, value_json) VALUES (?, ?)',
  );
  assert.equal(
    translateD1Sql('INSERT OR REPLACE INTO settings (`key`, value_json) VALUES (?, ?)'),
    'REPLACE INTO settings (`key`, value_json) VALUES (?, ?)',
  );
  assert.equal(
    translateD1Sql('INSERT INTO orders (id) VALUES (?) ON CONFLICT(id) DO NOTHING'),
    'INSERT INTO orders (id) VALUES (?) ON DUPLICATE KEY UPDATE `id` = IF(`id` = VALUES(`id`), `id`, NULL)',
  );
  assert.equal(
    translateD1Sql('INSERT INTO products (id, name) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET name=excluded.name'),
    'INSERT INTO products (id, name) VALUES (?, ?) ON DUPLICATE KEY UPDATE `id` = IF(`id` = VALUES(`id`), `id`, NULL), name=VALUES(`name`)',
  );
});

test('every MySQL connection is switched to strict mode before it is used', { timeout: 15_000 }, async () => {
  const { createServer } = (await import('mysql2')).default;
  const { MySqlD1 } = await import('../server/mysql-database.ts');
  const queries = [];
  const server = createServer();
  server.on('connection', (connection) => {
    connection.serverHandshake({
      protocolVersion: 10, serverVersion: '8.0.0', connectionId: 1, statusFlags: 2, characterSet: 45, capabilityFlags: 0xffffff,
    });
    connection.on('error', () => {});
    connection.on('ping', () => connection.writeOk());
    // mysql2's test server reports SET statements under this event.
    connection.on('stmt_prepare', (sql) => {
      queries.push(sql);
      connection.writeOk();
    });
    connection.on('query', (sql) => {
      queries.push(sql);
      connection.writeError({ code: 1064, message: 'stop here' });
    });
  });
  const port = 33_000 + (process.pid % 10_000);
  await new Promise((resolve) => { server.listen(port, '127.0.0.1', resolve); });
  try {
    await assert.rejects(
      MySqlD1.open({ host: '127.0.0.1', port, database: 'store', user: 'u', password: 'p' }, '.', 'migrations'),
      /stop here/,
    );
  } finally {
    server.close();
  }
  assert.match(queries[0], /^SET SESSION sql_mode = 'STRICT_TRANS_TABLES/);
  assert.match(queries[1], /^CREATE TABLE/);
});

test('failed sign-ins are counted before the window moves, because MySQL assigns left to right', async () => {
  const { recordLoginAttempt } = await import('../worker/auth.ts');
  let sql = '';
  const DB = {
    prepare: (text) => { sql ||= text; return { bind: () => ({}) }; },
    batch: async () => [{ results: [] }, { results: [{ failures: 1 }] }],
  };
  assert.equal(await recordLoginAttempt({ DB }, 'ip:192.0.2.1', 1_000_000), 1);
  assert.ok(sql.indexOf('failures = CASE') < sql.indexOf('window_started_at = CASE'));
});
