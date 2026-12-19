import type { BaseSchema, BaseIssue } from 'valibot';
import * as v from 'valibot';
import type { SqlExecutor } from '../db';
import { AppSettingsRowSchema, type AppSettingsRow } from '../schemas';

export function createSettingsRepo(db: SqlExecutor) {
  async function get<T>(
    key: string,
    schema: BaseSchema<unknown, T, BaseIssue<unknown>>
  ): Promise<T | null> {
    const rows = await db.select<AppSettingsRow>(
      'SELECT key, value_json FROM app_settings WHERE key = $1',
      [key]
    );
    const row = rows[0];
    if (!row) return null;
    const parsed = JSON.parse(String(row['value_json']));
    return v.parse(schema, parsed);
  }

  async function set(key: string, value: unknown): Promise<void> {
    const existing = await db.select<{ key: string }>(
      'SELECT key FROM app_settings WHERE key = $1',
      [key]
    );
    if (existing.length > 0) {
      await db.execute('UPDATE app_settings SET value_json = $1 WHERE key = $2', [
        JSON.stringify(value),
        key,
      ]);
      return;
    }
    await db.execute('INSERT INTO app_settings (key, value_json) VALUES ($1, $2)', [
      key,
      JSON.stringify(value),
    ]);
  }

  async function getAll(): Promise<AppSettingsRow[]> {
    const rows = await db.select<AppSettingsRow>(
      'SELECT key, value_json FROM app_settings ORDER BY key'
    );
    return rows.map(row => v.parse(AppSettingsRowSchema, row));
  }

  async function del(key: string): Promise<void> {
    await db.execute('DELETE FROM app_settings WHERE key = $1', [key]);
  }

  return { get, set, getAll, delete: del };
}
