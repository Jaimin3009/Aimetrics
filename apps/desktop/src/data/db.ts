import Database from '@tauri-apps/plugin-sql';

/**
 * Current UTC time as ISO-8601 text without milliseconds, matching the
 * migration's `strftime('%Y-%m-%dT%H:%M:%SZ', 'now')` default.
 */
export function nowIso(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}
/**
 * Abstraction over a SQL connection so the repository layer stays free of
 * Tauri and node:sqlite. All statements use sqlx-style `$1`, `$2`, ...
 * placeholders (native to the Tauri SQLite plugin); the node:sqlite test
 * adapter converts them to `?`.
 */
export interface SqlExecutor {
  execute(
    sql: string,
    params?: unknown[]
  ): Promise<{
    rowsAffected: number;
    lastInsertId: number | undefined;
  }>;
  select<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/**
 * Production adapter wrapping @tauri-apps/plugin-sql.
 * Loads `sqlite:valo_sens_lab.db` and enforces foreign keys on open.
 */
export class TauriSqlExecutor implements SqlExecutor {
  private db: Database;

  private constructor(db: Database) {
    this.db = db;
  }

  static async load(path = 'sqlite:valo_sens_lab.db'): Promise<TauriSqlExecutor> {
    const db = await Database.load(path);
    await db.execute('PRAGMA foreign_keys = ON;');
    return new TauriSqlExecutor(db);
  }

  async execute(
    sql: string,
    params?: unknown[]
  ): Promise<{
    rowsAffected: number;
    lastInsertId: number | undefined;
  }> {
    const result = await this.db.execute(sql, params);
    return { rowsAffected: result.rowsAffected, lastInsertId: result.lastInsertId };
  }

  async select<T = unknown>(sql: string, params?: unknown[]): Promise<T[]> {
    return this.db.select<T[]>(sql, params);
  }

  async transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
    await this.execute('BEGIN IMMEDIATE');
    try {
      const result = await fn(this);
      await this.execute('COMMIT');
      return result;
    } catch (error) {
      await this.execute('ROLLBACK').catch(() => {
        // Swallow rollback errors so the original failure surfaces.
      });
      throw error;
    }
  }

  async close(): Promise<void> {
    await this.db.close();
  }
}
