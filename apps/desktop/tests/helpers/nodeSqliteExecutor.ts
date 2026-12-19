import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { SqlExecutor } from '../../src/data/db';
import { nowIso } from '../../src/data/db';

function convertToNodeSql(sql: string): string {
  return sql.replace(/\$(\d+)/g, '?');
}

/**
 * Test-only adapter backed by Node's built-in `node:sqlite` (`DatabaseSync`).
 * Runs `apps/desktop/src-tauri/migrations/001_initial.sql` on a temporary
 * SQLite file (or `:memory:`). Not part of production code.
 */
export class NodeSqliteExecutor implements SqlExecutor {
  private db: DatabaseSync;
  private dbPath: string | null;
  private constructor(db: DatabaseSync, dbPath: string | null) {
    this.db = db;
    this.dbPath = dbPath;
  }

  static async create(migrationSql: string, dbPath?: string): Promise<NodeSqliteExecutor> {
    const file =
      dbPath ??
      path.join(
        os.tmpdir(),
        `valo_sens_lab_test_${nowIso().replace(/[-:]/g, '')}_${Date.now()}.db`
      );
    const db = new DatabaseSync(file);
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(migrationSql);
    return new NodeSqliteExecutor(db, file);
  }

  static async inMemory(migrationSql: string): Promise<NodeSqliteExecutor> {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(migrationSql);
    return new NodeSqliteExecutor(db, null);
  }

  async execute(
    sql: string,
    params?: unknown[]
  ): Promise<{
    rowsAffected: number;
    lastInsertId?: number;
  }> {
    const stmt = this.db.prepare(convertToNodeSql(sql));
    const result = stmt.run(...(params ?? []));
    return { rowsAffected: result.changes, lastInsertId: result.lastInsertRowid };
  }

  async select<T = unknown>(sql: string, params?: unknown[]): Promise<T[]> {
    const stmt = this.db.prepare(convertToNodeSql(sql));
    return stmt.all(...(params ?? [])) as T[];
  }

  async transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = await fn(this);
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  async close(): Promise<void> {
    this.db.close();
  }

  /** Closes the connection and deletes the temp file, if any. */
  async destroy(): Promise<void> {
    const file = this.dbPath;
    await this.close();
    if (file) {
      try {
        fs.unlinkSync(file);
      } catch {
        // File may already be gone.
      }
    }
  }
}
