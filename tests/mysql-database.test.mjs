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
