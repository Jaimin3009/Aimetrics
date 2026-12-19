import type { SqlExecutor } from '../db';
import * as v from 'valibot';
import { DiagnosticRecordSchema, type DiagnosticRecord } from '../schemas';

export function createDiagnosticsRepo(db: SqlExecutor) {
  async function listByProfile(profileId: number): Promise<DiagnosticRecord[]> {
    const rows = await db.select<Record<string, unknown>>(
      'SELECT * FROM diagnostics WHERE profile_id = $1 ORDER BY created_at DESC, id DESC',
      [profileId]
    );
    return rows.map(row =>
      v.parse(DiagnosticRecordSchema, {
        id: row['id'],
        profile_id: row['profile_id'],
        kind: row['kind'],
        result: JSON.parse(String(row['result_json'])),
        created_at: row['created_at'],
      })
    );
  }

  async function create(input: {
    profileId: number;
    kind: string;
    resultJson: unknown;
  }): Promise<DiagnosticRecord> {
    const result = await db.execute(
      `INSERT INTO diagnostics (profile_id, kind, result_json, created_at)
       VALUES ($1, $2, $3, $4)`,
      [
        input.profileId,
        input.kind,
        JSON.stringify(input.resultJson),
        new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
      ]
    );
    const rows = await db.select<Record<string, unknown>>(
      'SELECT * FROM diagnostics WHERE id = $1',
      [Number(result.lastInsertId ?? 0)]
    );
    const row = rows[0];
    if (!row) {
      throw new Error('Failed to read back newly created diagnostic');
    }
    return v.parse(DiagnosticRecordSchema, {
      id: row['id'],
      profile_id: row['profile_id'],
      kind: row['kind'],
      result: JSON.parse(String(row['result_json'])),
      created_at: row['created_at'],
    });
  }

  async function del(id: number): Promise<void> {
    await db.execute('DELETE FROM diagnostics WHERE id = $1', [id]);
  }

  return { listByProfile, create, delete: del };
}
