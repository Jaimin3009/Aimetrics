import type { SqlExecutor } from '../db';
import * as v from 'valibot';
import {
  SessionRecordSchema,
  TrialRecordSchema,
  SessionResultSchema,
  type SessionRecord,
  type TrialRecord,
  type SessionResult,
} from '../schemas';

/**
 * Encodes a trajectory of [t_rel_ms, yaw, pitch] samples into the raw bytes
 * stored in the `trajectory_blob` BLOB column. JSON cannot carry binary, so
 * the export layer base64-encodes these bytes.
 */
export function encodeTrajectoryBlob(samples: Float32Array): Uint8Array {
  return new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);
}

/**
 * Decodes the raw bytes of a `trajectory_blob` BLOB back into a
 * Float32Array of [t_rel_ms, yaw, pitch] samples. Uses DataView so it works
 * regardless of the Uint8Array's buffer alignment.
 */
export function decodeTrajectoryBlob(bytes: Uint8Array): Float32Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = bytes.byteLength / 4;
  const samples = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    samples[i] = view.getFloat32(i * 4, true);
  }
  return samples;
}

export function createSessionsRepo(db: SqlExecutor) {
  function rowToSession(row: Record<string, unknown>): SessionRecord {
    return v.parse(SessionRecordSchema, {
      id: row['id'],
      profile_id: row['profile_id'],
      kind: row['kind'],
      mode: row['mode'],
      sens_used: row['sens_used'],
      hfov_deg: row['hfov_deg'],
      input_mode: row['input_mode'],
      refresh_hz: row['refresh_hz'],
      seed: row['seed'],
      started_at: row['started_at'],
      ended_at: row['ended_at'],
      duration_ms: row['duration_ms'],
      paused_ms: row['paused_ms'],
      low_fps: Boolean(row['low_fps']),
      engine_version: row['engine_version'],
      app_version: row['app_version'],
      params: row['params_json'] ? JSON.parse(String(row['params_json'])) : undefined,
    });
  }

  function rowToTrial(row: Record<string, unknown>): TrialRecord {
    return v.parse(TrialRecordSchema, {
      id: row['id'],
      session_id: row['session_id'],
      idx: row['idx'],
      outcome: row['outcome'],
      metrics: row['metrics_json'] ? JSON.parse(String(row['metrics_json'])) : undefined,
      trajectory: row['trajectory_blob']
        ? decodeTrajectoryBlob(row['trajectory_blob'] as Uint8Array)
        : null,
    });
  }

  async function createSessionWithResultAndTrials(input: {
    profileId: number;
    kind: 'training' | 'sens_block' | 'diagnostic';
    mode: string;
    sensUsed: number;
    hfovDeg: number;
    inputMode: string;
    refreshHz: number;
    seed: number;
    startedAt: string;
    endedAt?: string | null;
    durationMs: number;
    pausedMs?: number;
    lowFps?: boolean;
    engineVersion: string;
    appVersion: string;
    paramsJson?: unknown;
    result: { score: number; accuracy: number; summaryJson?: unknown };
    trials: {
      idx: number;
      outcome: 'hit' | 'miss' | 'timeout' | 'invalid';
      metricsJson?: unknown;
      trajectoryBlob?: Float32Array | null;
    }[];
  }): Promise<{ session: SessionRecord; result: SessionResult }> {
    return db.transaction(async tx => {
      const sessionRows = await tx.select<Record<string, unknown>>(
        `INSERT INTO sessions (profile_id, kind, mode, sens_used, hfov_deg, input_mode, refresh_hz, seed, started_at, ended_at, duration_ms, paused_ms, low_fps, engine_version, app_version, params_json)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
         RETURNING *`,
        [
          input.profileId,
          input.kind,
          input.mode,
          input.sensUsed,
          input.hfovDeg,
          input.inputMode,
          input.refreshHz,
          input.seed,
          input.startedAt,
          input.endedAt ?? null,
          input.durationMs,
          input.pausedMs ?? 0,
          (input.lowFps ?? false) ? 1 : 0,
          input.engineVersion,
          input.appVersion,
          input.paramsJson !== undefined ? JSON.stringify(input.paramsJson) : null,
        ]
      );
      const sessionRow = sessionRows[0];
      if (!sessionRow) {
        throw new Error('Failed to insert session');
      }
      const session = rowToSession(sessionRow);

      await tx.execute(
        `INSERT INTO session_results (session_id, score, accuracy, summary_json)
         VALUES ($1, $2, $3, $4)`,
        [
          session.id,
          input.result.score,
          input.result.accuracy,
          input.result.summaryJson !== undefined ? JSON.stringify(input.result.summaryJson) : null,
        ]
      );

      for (const trial of input.trials) {
        const trajectoryBytes = trial.trajectoryBlob
          ? encodeTrajectoryBlob(trial.trajectoryBlob)
          : null;
        await tx.execute(
          `INSERT INTO trials (session_id, idx, outcome, metrics_json, trajectory_blob)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            session.id,
            trial.idx,
            trial.outcome,
            trial.metricsJson !== undefined ? JSON.stringify(trial.metricsJson) : null,
            trajectoryBytes,
          ]
        );
      }

      const resultRows = await tx.select<Record<string, unknown>>(
        'SELECT * FROM session_results WHERE session_id = $1',
        [session.id]
      );
      const resultRow = resultRows[0];
      if (!resultRow) {
        throw new Error('Failed to read back session result');
      }
      const result = v.parse(SessionResultSchema, {
        session_id: resultRow['session_id'],
        score: resultRow['score'],
        accuracy: resultRow['accuracy'],
        summary: resultRow['summary_json']
          ? JSON.parse(String(resultRow['summary_json']))
          : undefined,
      });
      return { session, result };
    });
  }

  async function listByProfile(
    profileId: number,
    limit?: number,
    offset?: number
  ): Promise<SessionRecord[]> {
    let sql = 'SELECT * FROM sessions WHERE profile_id = $1 ORDER BY started_at DESC, id DESC';
    const params: unknown[] = [profileId];
    let paramIndex = 2;
    if (limit !== undefined) {
      sql += ` LIMIT $${paramIndex}`;
      params.push(limit);
      paramIndex += 1;
    }
    if (offset !== undefined) {
      sql += ` OFFSET $${paramIndex}`;
      params.push(offset);
    }
    const rows = await db.select<Record<string, unknown>>(sql, params);
    return rows.map(rowToSession);
  }

  async function getWithDetails(sessionId: number): Promise<{
    session: SessionRecord;
    result: SessionResult;
    trials: TrialRecord[];
  } | null> {
    const sessionRows = await db.select<Record<string, unknown>>(
      'SELECT * FROM sessions WHERE id = $1',
      [sessionId]
    );
    const sessionRow = sessionRows[0];
    if (!sessionRow) return null;
    const session = rowToSession(sessionRow);

    const resultRows = await db.select<Record<string, unknown>>(
      'SELECT * FROM session_results WHERE session_id = $1',
      [sessionId]
    );
    const resultRow = resultRows[0];
    if (!resultRow) {
      throw new Error('Session has no result row');
    }
    const result = v.parse(SessionResultSchema, {
      session_id: resultRow['session_id'],
      score: resultRow['score'],
      accuracy: resultRow['accuracy'],
      summary: resultRow['summary_json']
        ? JSON.parse(String(resultRow['summary_json']))
        : undefined,
    });

    const trialRows = await db.select<Record<string, unknown>>(
      'SELECT * FROM trials WHERE session_id = $1 ORDER BY idx',
      [sessionId]
    );
    const trials = trialRows.map(rowToTrial);

    return { session, result, trials };
  }

  return {
    createSessionWithResultAndTrials,
    listByProfile,
    getWithDetails,
    encodeTrajectoryBlob,
    decodeTrajectoryBlob,
  };
}
