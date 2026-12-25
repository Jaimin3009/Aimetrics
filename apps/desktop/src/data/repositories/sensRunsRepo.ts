import type { SqlExecutor } from '../db';
import * as v from 'valibot';
import {
  SensAnalysisRecordSchema,
  SensBlockRecordSchema,
  SensRunRecordSchema,
  type SensAnalysisRecord,
  type SensBlockRecord,
  type SensRunRecord,
} from '../schemas';

export function createSensRunsRepo(db: SqlExecutor) {
  async function listByProfile(profileId: number): Promise<SensRunRecord[]> {
    const rows = await db.select<Record<string, unknown>>(
      'SELECT * FROM sens_runs WHERE profile_id = $1 ORDER BY created_at DESC, id DESC',
      [profileId]
    );
    return rows.map(row =>
      v.parse(SensRunRecordSchema, {
        id: row['id'],
        profile_id: row['profile_id'],
        preset: row['preset'],
        candidates: JSON.parse(String(row['candidates_json'])),
        blind: Boolean(row['blind']),
        rounds: row['rounds'],
        weights: row['weights_json'] ? JSON.parse(String(row['weights_json'])) : undefined,
        order: row['order_json'] ? JSON.parse(String(row['order_json'])) : undefined,
        label_map: row['label_map_json'] ? JSON.parse(String(row['label_map_json'])) : undefined,
        status: row['status'],
        progress: row['progress_json'] ? JSON.parse(String(row['progress_json'])) : undefined,
        created_at: row['created_at'],
        completed_at: row['completed_at'],
      })
    );
  }

  async function getById(id: number): Promise<SensRunRecord | null> {
    const rows = await db.select<Record<string, unknown>>('SELECT * FROM sens_runs WHERE id = $1', [
      id,
    ]);
    const row = rows[0];
    if (!row) return null;
    return v.parse(SensRunRecordSchema, {
      id: row['id'],
      profile_id: row['profile_id'],
      preset: row['preset'],
      candidates: JSON.parse(String(row['candidates_json'])),
      blind: Boolean(row['blind']),
      rounds: row['rounds'],
      weights: row['weights_json'] ? JSON.parse(String(row['weights_json'])) : undefined,
      order: row['order_json'] ? JSON.parse(String(row['order_json'])) : undefined,
      label_map: row['label_map_json'] ? JSON.parse(String(row['label_map_json'])) : undefined,
      status: row['status'],
      progress: row['progress_json'] ? JSON.parse(String(row['progress_json'])) : undefined,
      created_at: row['created_at'],
      completed_at: row['completed_at'],
    });
  }

  async function create(input: {
    profileId: number;
    preset: string;
    candidates: number[];
    blind?: boolean;
    rounds: number;
    weights?: unknown;
    order?: unknown;
    label_map?: unknown;
    status: string;
    progress?: unknown;
  }): Promise<SensRunRecord> {
    const result = await db.execute(
      `INSERT INTO sens_runs (profile_id, preset, candidates_json, blind, rounds, weights_json, order_json, label_map_json, status, progress_json, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        input.profileId,
        input.preset,
        JSON.stringify(input.candidates),
        (input.blind ?? false) ? 1 : 0,
        input.rounds,
        input.weights !== undefined ? JSON.stringify(input.weights) : null,
        input.order !== undefined ? JSON.stringify(input.order) : null,
        input.label_map !== undefined ? JSON.stringify(input.label_map) : null,
        input.status,
        input.progress !== undefined ? JSON.stringify(input.progress) : null,
        new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
      ]
    );
    const created = await getById(Number(result.lastInsertId ?? 0));
    if (!created) {
      throw new Error('Failed to read back newly created sens run');
    }
    return created;
  }

  async function update(
    id: number,
    patch: {
      status?: string;
      progress?: unknown;
      completed_at?: string | null;
    }
  ): Promise<SensRunRecord> {
    const sets: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;
    if (patch.status !== undefined) {
      sets.push(`status = $${paramIndex}`);
      params.push(patch.status);
      paramIndex += 1;
    }
    if (patch.progress !== undefined) {
      sets.push(`progress_json = $${paramIndex}`);
      params.push(JSON.stringify(patch.progress));
      paramIndex += 1;
    }
    if (patch.completed_at !== undefined) {
      sets.push(`completed_at = $${paramIndex}`);
      params.push(patch.completed_at);
      paramIndex += 1;
    }
    if (sets.length === 0) {
      return (await getById(id))!;
    }
    params.push(id);
    await db.execute(`UPDATE sens_runs SET ${sets.join(', ')} WHERE id = $${paramIndex}`, params);
    const updated = await getById(id);
    if (!updated) {
      throw new Error(`Sens run ${id} not found`);
    }
    return updated;
  }

  async function del(id: number): Promise<void> {
    await db.execute('DELETE FROM sens_runs WHERE id = $1', [id]);
  }

  async function saveBlock(input: {
    runId: number;
    candidateSens: number;
    label: string | null;
    round: number;
    position: number;
    sessionId?: number | null;
    status: string;
  }): Promise<SensBlockRecord> {
    const result = await db.execute(
      `INSERT INTO sens_blocks (run_id, candidate_sens, label, round, position, session_id, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        input.runId,
        input.candidateSens,
        input.label,
        input.round,
        input.position,
        input.sessionId ?? null,
        input.status,
      ]
    );
    return v.parse(SensBlockRecordSchema, {
      id: Number(result.lastInsertId ?? 0),
      run_id: input.runId,
      candidate_sens: input.candidateSens,
      label: input.label,
      round: input.round,
      position: input.position,
      session_id: input.sessionId ?? null,
      status: input.status,
    });
  }

  async function listBlocksByRun(runId: number): Promise<SensBlockRecord[]> {
    const rows = await db.select<Record<string, unknown>>(
      'SELECT * FROM sens_blocks WHERE run_id = $1 ORDER BY round ASC, position ASC',
      [runId]
    );
    return rows.map(row =>
      v.parse(SensBlockRecordSchema, {
        id: row['id'],
        run_id: row['run_id'],
        candidate_sens: row['candidate_sens'],
        label: row['label'],
        round: row['round'],
        position: row['position'],
        session_id: row['session_id'],
        status: row['status'],
      })
    );
  }

  async function saveAnalysis(input: {
    runId: number;
    composite: unknown;
    confidence: string;
    recommendation?: unknown;
    warnings?: unknown;
    algorithmVersion: string;
  }): Promise<SensAnalysisRecord> {
    const createdAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    await db.execute(
      `INSERT OR REPLACE INTO sens_analysis (run_id, composite_json, confidence, recommendation_json, warnings_json, algorithm_version, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        input.runId,
        JSON.stringify(input.composite),
        input.confidence,
        input.recommendation !== undefined ? JSON.stringify(input.recommendation) : null,
        input.warnings !== undefined ? JSON.stringify(input.warnings) : null,
        input.algorithmVersion,
        createdAt,
      ]
    );
    return v.parse(SensAnalysisRecordSchema, {
      run_id: input.runId,
      composite: input.composite,
      confidence: input.confidence,
      recommendation: input.recommendation,
      warnings: input.warnings,
      algorithm_version: input.algorithmVersion,
      created_at: createdAt,
    });
  }

  async function getAnalysis(runId: number): Promise<SensAnalysisRecord | null> {
    const rows = await db.select<Record<string, unknown>>(
      'SELECT * FROM sens_analysis WHERE run_id = $1',
      [runId]
    );
    const row = rows[0];
    if (!row) return null;
    return v.parse(SensAnalysisRecordSchema, {
      run_id: row['run_id'],
      composite: JSON.parse(String(row['composite_json'])),
      confidence: row['confidence'],
      recommendation: row['recommendation_json']
        ? JSON.parse(String(row['recommendation_json']))
        : undefined,
      warnings: row['warnings_json'] ? JSON.parse(String(row['warnings_json'])) : undefined,
      algorithm_version: row['algorithm_version'],
      created_at: row['created_at'],
    });
  }

  return {
    listByProfile,
    getById,
    create,
    update,
    delete: del,
    saveBlock,
    listBlocksByRun,
    saveAnalysis,
    getAnalysis,
  };
}
