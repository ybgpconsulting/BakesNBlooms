/// <reference types="@cloudflare/workers-types" />
/**
 * SQLite database exposed through the subset of the Cloudflare D1 API that worker/ uses,
 * so the same backend code runs on Cloudflare and on a Node host.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite';

const MAX_CACHED_STATEMENTS = 200;
const BACKUPS_TO_KEEP = 7;

type Row = Record<string, unknown>;

function toSqlValue(value: unknown): SQLInputValue {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value as SQLInputValue;
}

class PreparedStatement {
  constructor(
    private readonly database: SqliteD1,
    private readonly sql: string,
    private readonly params: SQLInputValue[] = [],
  ) {}

  bind(...params: unknown[]): PreparedStatement {
    return new PreparedStatement(this.database, this.sql, params.map(toSqlValue));
  }

  async first(column?: string): Promise<unknown> {
    const row = this.database.statement(this.sql).get(...this.params) as Row | undefined;
    if (!row) return null;
    return column ? row[column] ?? null : { ...row };
  }

  async all(): Promise<unknown> {
    return this.execute();
  }

  async run(): Promise<unknown> {
    return this.execute();
  }

  /** Synchronous on purpose: batch() must not yield between BEGIN and COMMIT. */
  execute(): { success: true; results: Row[]; meta: Record<string, number> } {
    const statement = this.database.statement(this.sql);
    if (statement.columns().length > 0) {
      const results = statement.all(...this.params).map((row) => ({ ...(row as Row) }));
      return { success: true, results, meta: { changes: results.length } };
    }
    const info = statement.run(...this.params);
    return {
      success: true,
      results: [],
      meta: { changes: Number(info.changes), last_row_id: Number(info.lastInsertRowid) },
    };
  }
}

export class SqliteD1 {
  readonly raw: DatabaseSync;
  private readonly statements = new Map<string, StatementSync>();

  constructor(file: string) {
    this.raw = new DatabaseSync(file);
    this.raw.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');
  }

  statement(sql: string): StatementSync {
    const cached = this.statements.get(sql);
    if (cached) return cached;
    const statement = this.raw.prepare(sql);
    if (this.statements.size >= MAX_CACHED_STATEMENTS) {
      this.statements.delete(this.statements.keys().next().value!);
    }
    this.statements.set(sql, statement);
    return statement;
  }

  prepare(sql: string): PreparedStatement {
    return new PreparedStatement(this, sql);
  }

  healthCheck(): void {
    this.raw.prepare('SELECT 1').get();
  }

  async batch(statements: PreparedStatement[]): Promise<unknown[]> {
    return this.transaction(() => statements.map((statement) => statement.execute()));
  }

  transaction<T>(work: () => T): T {
    this.raw.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      this.raw.exec('COMMIT');
      return result;
    } catch (err) {
      if (this.raw.isTransaction) this.raw.exec('ROLLBACK');
      throw err;
    }
  }

  close(): void {
    this.statements.clear();
    if (this.raw.isOpen) this.raw.close();
  }
}

/**
 * Applies new files from migrations/ in order. Uses Wrangler's d1_migrations table, so a database
 * exported from Cloudflare D1 continues from where it was.
 */
export function applyMigrations(database: SqliteD1, directory: string): string[] {
  const { raw } = database;
  raw.exec('CREATE TABLE IF NOT EXISTS d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)');
  const files = readdirSync(directory).filter((name) => name.endsWith('.sql')).sort();
  const applied: string[] = [];
  for (const name of files) {
    database.transaction(() => {
      // Checked inside the write lock, so two processes starting together cannot both apply it.
      if (raw.prepare('SELECT 1 FROM d1_migrations WHERE name = ?').get(name)) return;
      raw.exec(readFileSync(path.join(directory, name), 'utf8'));
      raw.prepare('INSERT INTO d1_migrations (name) VALUES (?)').run(name);
      applied.push(name);
    });
  }
  return applied;
}

function pendingMigrations(database: SqliteD1, directory: string): boolean {
  const { raw } = database;
  const tracked = raw.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'd1_migrations'").get();
  if (!tracked) return false;
  const names = new Set(raw.prepare('SELECT name FROM d1_migrations').all().map((row) => String(row.name)));
  return readdirSync(directory).some((name) => name.endsWith('.sql') && !names.has(name));
}

/** Writes one consistent copy of the database per day (UTC) and keeps the latest seven. */
export function backupIfDue(database: SqliteD1, directory: string, now = new Date(), label = ''): string | null {
  mkdirSync(directory, { recursive: true });
  const target = path.join(directory, `bakesnblooms-${now.toISOString().slice(0, 10)}${label}.sqlite`);
  if (existsSync(target)) return null;
  const partial = `${target}.${process.pid}.tmp`;
  rmSync(partial, { force: true });
  database.raw.prepare('VACUUM INTO ?').run(partial);
  renameSync(partial, target);
  const daily = readdirSync(directory).filter((name) => /^bakesnblooms-\d{4}-\d{2}-\d{2}\.sqlite$/.test(name)).sort();
  for (const name of daily.slice(0, -BACKUPS_TO_KEEP)) rmSync(path.join(directory, name), { force: true });
  return target;
}

export function openDatabase(dataDir: string, migrationsDir: string): SqliteD1 {
  mkdirSync(dataDir, { recursive: true });
  const database = new SqliteD1(path.join(dataDir, 'bakesnblooms.sqlite'));
  if (pendingMigrations(database, migrationsDir)) {
    backupIfDue(database, path.join(dataDir, 'backups'), new Date(), '-before-update');
  }
  applyMigrations(database, migrationsDir);
  return database;
}
