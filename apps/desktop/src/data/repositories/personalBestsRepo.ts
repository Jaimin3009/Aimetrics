import type { SqlExecutor } from '../db';
import * as v from 'valibot';
import { PersonalBestRecordSchema, type PersonalBestRecord } from '../schemas';

export function createPersonalBestsRepo(db: SqlExecutor) {
  async function listByProfile(profileId: number): Promise<PersonalBestRecord[]> {
    const rows = await db.select<Record<string, unknown>>(
      'SELECT * FROM personal_bests WHERE profile_id = $1 ORDER BY mode, config_hash',
      [profileId]
    );
    return rows.map(row =>
      v.parse(PersonalBestRecordSchema, {
        profile_id: row['profile_id'],
        mode: row['mode'],
        config_hash: row['config_hash'],
        best_score: row['best_score'],
        session_id: row['session_id'],
      })
    );
  }

  async function get(input: {
    profileId: number;
    mode: string;
    configHash: string;
  }): Promise<PersonalBestRecord | null> {
    const rows = await db.select<Record<string, unknown>>(
      'SELECT * FROM personal_bests WHERE profile_id = $1 AND mode = $2 AND config_hash = $3',
      [input.profileId, input.mode, input.configHash]
    );
    const row = rows[0];
    if (!row) return null;
    return v.parse(PersonalBestRecordSchema, {
      profile_id: row['profile_id'],
      mode: row['mode'],
      config_hash: row['config_hash'],
      best_score: row['best_score'],
      session_id: row['session_id'],
    });
  }

  /**
   * Upsert: insert a new personal best, or update the existing row when the
   * new score is better (higher). Returns the stored record.
   */
  async function upsert(input: {
    profileId: number;
    mode: string;
    configHash: string;
    bestScore: number;
    sessionId?: number | null;
  }): Promise<PersonalBestRecord> {
    await db.execute(
      `INSERT INTO personal_bests (profile_id, mode, config_hash, best_score, session_id)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT(profile_id, mode, config_hash) DO UPDATE SET
         best_score = CASE WHEN excluded.best_score > personal_bests.best_score THEN excluded.best_score ELSE personal_bests.best_score END,
         session_id = CASE WHEN excluded.best_score > personal_bests.best_score THEN excluded.session_id ELSE personal_bests.session_id END`,
      [input.profileId, input.mode, input.configHash, input.bestScore, input.sessionId ?? null]
    );
    const stored = await get(input);
    if (!stored) {
      throw new Error('Failed to read back personal best');
    }
    return stored;
  }

  async function del(input: {
    profileId: number;
    mode: string;
    configHash: string;
  }): Promise<void> {
    await db.execute(
      'DELETE FROM personal_bests WHERE profile_id = $1 AND mode = $2 AND config_hash = $3',
      [input.profileId, input.mode, input.configHash]
    );
  }

  return { listByProfile, get, upsert, delete: del };
}
