import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  createPool,
  type Pool,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from 'mysql2/promise';

export interface MySqlConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
}

type MySqlValue = string | number | bigint | Buffer | null;
type D1Result = {
  success: true;
  results: Record<string, unknown>[];
  meta: { changes: number; last_row_id: number };
};

const APPLICATION_TABLES = [
  'products',
  'categories',
  'settings',
  'login_rate_limits',
  'menu_import_history',
  'compliance_consent_records',
  'privacy_data_requests',
  'marketing_unsubscribes',
  'admin_session_revocations',
  'orders',
] as const;

const SQLITE_MIGRATIONS: Record<string, (connection: PoolConnection) => Promise<void>> = {
  '0001_initial.sql': async (connection) => {
    await connection.query(`CREATE TABLE IF NOT EXISTS products (
      id VARCHAR(191) NOT NULL,
      name VARCHAR(255) NOT NULL,
      slug VARCHAR(191) NOT NULL,
      description LONGTEXT NOT NULL,
      price DOUBLE NOT NULL,
      old_price DOUBLE NULL,
      category_id VARCHAR(191) NOT NULL,
      category_name VARCHAR(255) NULL,
      category_slug VARCHAR(191) NULL,
      images_json LONGTEXT NOT NULL,
      featured TINYINT NOT NULL DEFAULT 0,
      bestseller TINYINT NOT NULL DEFAULT 0,
      available TINYINT NOT NULL DEFAULT 1,
      display_order INT NOT NULL DEFAULT 0,
      weight_options_json LONGTEXT NULL,
      selected_weight VARCHAR(255) NULL,
      allow_custom_message TINYINT NULL,
      custom_message_placeholder VARCHAR(512) NULL,
      created_at VARCHAR(40) NOT NULL,
      updated_at VARCHAR(40) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY products_slug_unique (slug),
      KEY products_display_order_idx (display_order),
      KEY products_category_idx (category_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
    await connection.query(`CREATE TABLE IF NOT EXISTS categories (
      id VARCHAR(191) NOT NULL,
      name VARCHAR(255) NOT NULL,
      slug VARCHAR(191) NOT NULL,
      description LONGTEXT NOT NULL,
      image VARCHAR(2048) NOT NULL DEFAULT '',
      active TINYINT NOT NULL DEFAULT 1,
      display_order INT NOT NULL DEFAULT 0,
      PRIMARY KEY (id),
      UNIQUE KEY categories_slug_unique (slug),
      KEY categories_display_order_idx (display_order)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
    await connection.query(`CREATE TABLE IF NOT EXISTS settings (
      \`key\` VARCHAR(191) NOT NULL,
      value_json LONGTEXT NOT NULL,
      updated_at VARCHAR(40) NOT NULL,
      PRIMARY KEY (\`key\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
  },
  '0002_login_rate_limits.sql': async (connection) => {
    await connection.query(`CREATE TABLE IF NOT EXISTS login_rate_limits (
      \`key\` VARCHAR(300) NOT NULL,
      window_started_at BIGINT NOT NULL,
      failures INT NOT NULL DEFAULT 0,
      PRIMARY KEY (\`key\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
  },
  '0003_menu_import_history.sql': async (connection) => {
    await connection.query(`CREATE TABLE IF NOT EXISTS menu_import_history (
      id VARCHAR(191) NOT NULL,
      imported_at VARCHAR(40) NOT NULL,
      file_name VARCHAR(512) NULL,
      file_format VARCHAR(64) NOT NULL,
      total_items INT NOT NULL DEFAULT 0,
      created_count INT NOT NULL DEFAULT 0,
      updated_count INT NOT NULL DEFAULT 0,
      skipped_count INT NOT NULL DEFAULT 0,
      categories_created_count INT NOT NULL DEFAULT 0,
      errors_json LONGTEXT NOT NULL,
      PRIMARY KEY (id),
      KEY menu_import_history_imported_at_idx (imported_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
  },
  '0004_product_flavour_selection.sql': (connection) =>
    ensureColumn(connection, 'products', 'allow_flavour_selection', 'TINYINT NULL'),
  '0005_delhi_ncr_delivery.sql': async () => {},
  '0006_local_seo_metadata.sql': async () => {},
  '0007_pastry_seo.sql': async () => {},
  '0008_compliance_and_privacy.sql': async (connection) => {
    await connection.query(`CREATE TABLE IF NOT EXISTS compliance_consent_records (
      id VARCHAR(191) NOT NULL,
      customer_name VARCHAR(255) NULL,
      mobile VARCHAR(64) NULL,
      terms_accepted TINYINT NOT NULL DEFAULT 1,
      terms_version VARCHAR(64) NOT NULL DEFAULT '2026.1',
      marketing_consent TINYINT NOT NULL DEFAULT 0,
      ip_hash VARCHAR(128) NULL,
      user_agent VARCHAR(1024) NULL,
      created_at VARCHAR(40) NOT NULL,
      PRIMARY KEY (id),
      KEY compliance_consent_created_idx (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
    await connection.query(`CREATE TABLE IF NOT EXISTS privacy_data_requests (
      id VARCHAR(191) NOT NULL,
      request_type VARCHAR(32) NOT NULL,
      customer_name VARCHAR(255) NOT NULL,
      contact_info VARCHAR(512) NOT NULL,
      details LONGTEXT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'pending',
      created_at VARCHAR(40) NOT NULL,
      resolved_at VARCHAR(40) NULL,
      PRIMARY KEY (id),
      KEY privacy_data_requests_created_idx (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
    await connection.query(`CREATE TABLE IF NOT EXISTS marketing_unsubscribes (
      id VARCHAR(191) NOT NULL,
      contact_value VARCHAR(150) NOT NULL,
      channel VARCHAR(16) NOT NULL DEFAULT 'all',
      reason VARCHAR(255) NULL,
      created_at VARCHAR(40) NOT NULL,
      PRIMARY KEY (id),
      KEY marketing_unsubscribes_contact_idx (contact_value)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
  },
  '0009_admin_session_revocation.sql': async (connection) => {
    await connection.query(`CREATE TABLE IF NOT EXISTS admin_session_revocations (
      sid VARCHAR(191) NOT NULL,
      expires_at BIGINT NOT NULL,
      PRIMARY KEY (sid),
      KEY idx_admin_session_revocations_expires_at (expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
  },
  '0010_orders.sql': async (connection) => {
    await connection.query(`CREATE TABLE IF NOT EXISTS orders (
      id VARCHAR(191) NOT NULL,
      reference VARCHAR(64) NOT NULL,
      items_json LONGTEXT NOT NULL,
      item_count INT NOT NULL,
      subtotal DOUBLE NOT NULL,
      delivery_pincode VARCHAR(16) NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'whatsapp_started',
      created_at VARCHAR(40) NOT NULL,
      updated_at VARCHAR(40) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY orders_reference_unique (reference),
      KEY orders_created_idx (created_at),
      KEY orders_status_idx (status, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
  },
  '0011_unsubscribe_handled.sql': (connection) =>
    ensureColumn(connection, 'marketing_unsubscribes', 'handled_at', 'VARCHAR(40) NULL'),
  '0012_product_sku_and_category_links.sql': async (connection) => {
    await ensureColumn(connection, 'products', 'sku', 'VARCHAR(191) NULL');
    await ensureIndex(connection, 'products', 'products_sku_idx', '`sku`');
    await connection.query(`UPDATE products AS p
      INNER JOIN categories AS c ON c.id = p.category_id
      SET p.category_name = c.name, p.category_slug = c.slug
      WHERE p.category_name IS NULL OR p.category_slug IS NULL
        OR p.category_name <> c.name OR p.category_slug <> c.slug`);
  },
  '0013_store_address.sql': async (connection) => {
    const replaceText = 'UPDATE settings SET value_json = REPLACE(value_json, ?, ?) WHERE `key` = ?';
    await connection.execute(replaceText, [
      'Shop No 1, S Block, Savitri Market, nearby Amrit Plaza, Jagat Farm, Block E, Block F, Gamma 1, Greater Noida, Uttar Pradesh 201310',
      'Shop No 1, Savitri Market, Jagat Farms, Gamma 1, Greater Noida 201308',
      'store',
    ]);
    await connection.execute(replaceText, [
      'Shop No 1, S Block, Savitri Market, nearby Amrit Plaza, Greater Noida.',
      'Shop No 1, Savitri Market, Jagat Farms, Gamma 1, Greater Noida 201308.',
      'homepage',
    ]);
  },
};

function readUrlConfig(value: string | undefined): Partial<MySqlConfig> | null {
  if (!value?.trim()) return null;
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error('DATABASE_URL is invalid.');
  }
  if (url.protocol !== 'mysql:') throw new Error('DATABASE_URL must use the mysql:// scheme.');
  const database = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    database,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
  };
}

export function mysqlConfigFromEnv(env: NodeJS.ProcessEnv): MySqlConfig | null {
  const fromUrl = readUrlConfig(env.DATABASE_URL);
  const supplied = fromUrl !== null || ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD']
    .some((key) => Boolean(env[key]?.trim()));
  if (!supplied) return null;

  const config = {
    host: env.DB_HOST?.trim() || fromUrl?.host || '',
    port: Number(env.DB_PORT?.trim() || fromUrl?.port || 3306),
    database: env.DB_NAME?.trim() || fromUrl?.database || '',
    user: env.DB_USER?.trim() || fromUrl?.user || '',
    password: env.DB_PASSWORD ?? fromUrl?.password ?? '',
  };
  const missing = (['host', 'database', 'user', 'password'] as const).filter((key) => !config[key]);
  if (missing.length) {
    throw new Error(`MySQL configuration is incomplete. Missing: ${missing.join(', ')}.`);
  }
  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
    throw new Error('DB_PORT must be a valid TCP port.');
  }
  if (config.host.toLowerCase() === 'localhost') config.host = '127.0.0.1';
  return config;
}

export function translateD1Sql(sql: string): string {
  return sql
    .replace(/^\s*INSERT\s+OR\s+IGNORE\s+INTO\b/i, (match) => match.replace(/INSERT\s+OR\s+IGNORE/i, 'INSERT IGNORE'))
    .replace(/^\s*INSERT\s+OR\s+REPLACE\s+INTO\b/i, (match) => match.replace(/INSERT\s+OR\s+REPLACE/i, 'REPLACE'))
    .replace(
      /\bON\s+CONFLICT\s*\(\s*`?([A-Za-z_][A-Za-z0-9_]*)`?\s*\)\s+DO\s+NOTHING\b/i,
      (_match, target: string) => {
        const column = quoteIdentifier(target);
        return `ON DUPLICATE KEY UPDATE ${column} = IF(${column} = VALUES(${column}), ${column}, NULL)`;
      },
    )
    .replace(
      /\bON\s+CONFLICT\s*\(\s*`?([A-Za-z_][A-Za-z0-9_]*)`?\s*\)\s+DO\s+UPDATE\s+SET\b/i,
      (_match, target: string) => {
        const column = quoteIdentifier(target);
        return `ON DUPLICATE KEY UPDATE ${column} = IF(${column} = VALUES(${column}), ${column}, NULL),`;
      },
    )
    .replace(/\bexcluded\.([A-Za-z_][A-Za-z0-9_]*)\b/gi, 'VALUES(`$1`)');
}

function toMySqlValue(value: unknown): MySqlValue {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'bigint') return value;
  if (value instanceof Uint8Array) return Buffer.from(value);
  throw new TypeError(`Unsupported SQL parameter type: ${typeof value}.`);
}

function asD1Result(result: unknown): D1Result {
  if (Array.isArray(result)) {
    const rows = result as RowDataPacket[];
    return {
      success: true,
      results: rows.map((row) => ({ ...row })),
      meta: { changes: rows.length, last_row_id: 0 },
    };
  }
  const header = result as ResultSetHeader;
  return {
    success: true,
    results: [],
    meta: {
      changes: Number(header.affectedRows),
      last_row_id: Number(header.insertId),
    },
  };
}

async function queryRows(
  connection: PoolConnection,
  sql: string,
  values: MySqlValue[] = [],
): Promise<RowDataPacket[]> {
  const [result] = await connection.execute(sql, values);
  return Array.isArray(result) ? result as RowDataPacket[] : [];
}

async function ensureColumn(
  connection: PoolConnection,
  table: string,
  column: string,
  definition: string,
): Promise<void> {
  const rows = await queryRows(
    connection,
    'SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1',
    [table, column],
  );
  if (!rows.length) {
    await connection.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  }
}

async function ensureIndex(
  connection: PoolConnection,
  table: string,
  index: string,
  columns: string,
): Promise<void> {
  const rows = await queryRows(
    connection,
    'SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ? LIMIT 1',
    [table, index],
  );
  if (!rows.length) {
    await connection.query(`CREATE INDEX \`${index}\` ON \`${table}\` (${columns})`);
  }
}

async function applyMigrations(connection: PoolConnection, directory: string): Promise<void> {
  await connection.query(`CREATE TABLE IF NOT EXISTS d1_migrations (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(191) NOT NULL,
    applied_at VARCHAR(40) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY d1_migrations_name_unique (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);

  const migrations = readdirSync(directory).filter((name) => name.endsWith('.sql')).sort();
  for (const name of migrations) {
    const migration = SQLITE_MIGRATIONS[name];
    if (!migration) throw new Error(`No Hostinger MySQL migration is defined for ${name}.`);
    if ((await queryRows(connection, 'SELECT name FROM d1_migrations WHERE name = ? LIMIT 1', [name])).length) continue;
    await migration(connection);
    await connection.execute('INSERT INTO d1_migrations (name, applied_at) VALUES (?, ?)', [name, new Date().toISOString()]);
  }
}

function quoteIdentifier(identifier: string): string {
  return `\`${identifier.replace(/`/g, '``')}\``;
}

async function importExistingSqliteData(connection: PoolConnection, databasePath: string): Promise<number> {
  if (!existsSync(databasePath)) {
    console.warn('No existing SQLite database found; Hostinger MySQL will start without a data import.');
    return 0;
  }

  await connection.query(`CREATE TABLE IF NOT EXISTS hostinger_data_migrations (
    name VARCHAR(191) NOT NULL,
    completed_at VARCHAR(40) NOT NULL,
    PRIMARY KEY (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
  if ((await queryRows(connection, 'SELECT name FROM hostinger_data_migrations WHERE name = ? LIMIT 1', ['sqlite-import-v1'])).length) {
    return 0;
  }

  const sqlite = new DatabaseSync(databasePath, { readOnly: true });
  let sqliteTransactionOpen = false;
  try {
    sqlite.exec('BEGIN');
    sqliteTransactionOpen = true;
    const existingTables = new Set(
      (sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>)
        .map((row) => row.name),
    );
    const tables = APPLICATION_TABLES.filter((table) => existingTables.has(table));

    for (const table of tables) {
      const rows = await queryRows(connection, `SELECT COUNT(*) AS total FROM ${quoteIdentifier(table)}`);
      if (Number(rows[0]?.total) > 0) {
        throw new Error('Hostinger MySQL already contains application records; refusing to overwrite them with SQLite data.');
      }
    }

    await connection.beginTransaction();
    let importedRows = 0;
    try {
      for (const table of tables) {
        const columns = (sqlite.prepare(`PRAGMA table_info(${quoteIdentifier(table)})`).all() as Array<{ name: string }>)
          .map((column) => column.name);
        if (!columns.length) continue;
        const rows = sqlite.prepare(`SELECT * FROM ${quoteIdentifier(table)}`).all() as Array<Record<string, unknown>>;
        const chunkSize = Math.max(1, Math.floor(1000 / columns.length));
        const columnSql = columns.map(quoteIdentifier).join(', ');
        const rowSql = `(${columns.map(() => '?').join(', ')})`;
        const insertSql = `INSERT INTO ${quoteIdentifier(table)} (${columnSql}) VALUES `;
        for (let offset = 0; offset < rows.length; offset += chunkSize) {
          const chunk = rows.slice(offset, offset + chunkSize);
          const values = chunk.flatMap((row) => columns.map((column) => toMySqlValue(row[column])));
          await connection.execute(
            insertSql + chunk.map(() => rowSql).join(', '),
            values,
          );
          importedRows += chunk.length;
        }
      }
      await connection.execute(
        'INSERT INTO hostinger_data_migrations (name, completed_at) VALUES (?, ?)',
        ['sqlite-import-v1', new Date().toISOString()],
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    }
    return importedRows;
  } finally {
    try {
      if (sqliteTransactionOpen) sqlite.exec('ROLLBACK');
    } finally {
      sqlite.close();
    }
  }
}

export class MySqlPreparedStatement {
  private constructor(
    private readonly database: MySqlD1,
    private readonly sql: string,
    private readonly values: MySqlValue[],
  ) {}

  static create(database: MySqlD1, sql: string, values: MySqlValue[] = []): MySqlPreparedStatement {
    return new MySqlPreparedStatement(database, sql, values);
  }

  bind(...values: unknown[]): MySqlPreparedStatement {
    return new MySqlPreparedStatement(this.database, this.sql, values.map(toMySqlValue));
  }

  async first<T = Record<string, unknown>>(column?: string): Promise<T | null> {
    const { results } = await this.execute();
    const row = results[0];
    if (!row) return null;
    return (column ? row[column] ?? null : row) as T;
  }

  async all<T = Record<string, unknown>>(): Promise<D1Result & { results: T[] }> {
    const result = await this.execute();
    return result as D1Result & { results: T[] };
  }

  async run(): Promise<D1Result> {
    return this.execute();
  }

  execute(connection?: PoolConnection): Promise<D1Result> {
    return this.database.execute(this.sql, this.values, connection);
  }
}

export class MySqlD1 {
  constructor(private readonly pool: Pool) {}

  static async open(config: MySqlConfig, dataDir: string, migrationsDir: string): Promise<MySqlD1> {
    const pool = createPool({
      ...config,
      waitForConnections: true,
      connectionLimit: 5,
      queueLimit: 0,
      charset: 'utf8mb4',
      enableKeepAlive: true,
      connectTimeout: 10000,
    });
    // Without strict mode MySQL turns the NULL that translateD1Sql uses to reject a slug clash into '',
    // which would overwrite the other product instead of failing.
    pool.on('connection', (connection) => {
      void connection.query("SET SESSION sql_mode = 'STRICT_TRANS_TABLES,NO_ENGINE_SUBSTITUTION'");
    });
    const database = new MySqlD1(pool);
    try {
      await database.initialize(dataDir, migrationsDir);
      return database;
    } catch (error) {
      await database.close();
      throw error;
    }
  }

  prepare(sql: string): MySqlPreparedStatement {
    return MySqlPreparedStatement.create(this, sql);
  }

  async batch(statements: MySqlPreparedStatement[]): Promise<D1Result[]> {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const results: D1Result[] = [];
      for (const statement of statements) results.push(await statement.execute(connection));
      await connection.commit();
      return results;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async healthCheck(): Promise<void> {
    await this.pool.execute('SELECT 1');
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  async execute(sql: string, values: MySqlValue[], connection?: PoolConnection): Promise<D1Result> {
    const [result] = await (connection ?? this.pool).execute(translateD1Sql(sql), values);
    return asD1Result(result);
  }

  private async initialize(dataDir: string, migrationsDir: string): Promise<void> {
    const connection = await this.pool.getConnection();
    try {
      await connection.ping();
      await applyMigrations(connection, migrationsDir);
      const importedRows = await importExistingSqliteData(
        connection,
        path.join(dataDir, 'bakesnblooms.sqlite'),
      );
      if (importedRows) console.warn(`Imported ${importedRows} existing SQLite records into Hostinger MySQL.`);
    } finally {
      connection.release();
    }
  }
}
