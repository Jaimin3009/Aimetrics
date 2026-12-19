import type { SqlExecutor } from '../db';
import * as v from 'valibot';
import {
  parseExportBundle,
  AppSettingsRowSchema,
  ProfileSchema,
  CalibrationResultSchema,
  SessionRecordSchema,
  TrialRecordSchema,
  SessionResultSchema,
  SensRunRecordSchema,
  SensBlockRecordSchema,
  SensAnalysisRecordSchema,
  PersonalBestRecordSchema,
  TrainingPlanRecordSchema,
  DiagnosticRecordSchema,
  type Profile,
  type AppSettingsRow,
  type SessionRecord,
  type ExportBundleV1,
} from '../schemas';

/** Stability-hold sessions keep their trajectory blobs; other training sessions do not. */
const STABILITY_HOLD_MODE = 'crosshair-stability';

function toUint8Array(value: unknown): Uint8Array | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  // Tauri may return an ArrayBuffer-backed object; copy its bytes.
  if (ArrayBuffer.isView(value))
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  return null;
}

function base64Encode(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function base64Decode(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function profileRowToExport(row: Record<string, unknown>): Profile {
  return v.parse(ProfileSchema, {
    id: row['id'],
    name: row['name'],
    game: row['game'],
    dpi: row['dpi'],
    sens: row['sens'],
    count_scale: row['count_scale'],
    mousepad: row['mousepad'],
    aim_style: row['aim_style'],
    agent: row['agent'],
    playstyle: row['playstyle'],
    weaknesses: JSON.parse(String(row['weaknesses_json'] ?? '[]')),
    hfov_deg: row['hfov_deg'],
    is_active: Boolean(row['is_active']),
    created_at: row['created_at'],
    updated_at: row['updated_at'],
  });
}

function sessionRowToExport(row: Record<string, unknown>): SessionRecord {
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

export function createMaintenanceRepo(db: SqlExecutor) {
  async function exportAll(): Promise<ExportBundleV1> {
    return db.transaction(async tx => {
      const exportedAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

      const app_settings = (
        await tx.select<AppSettingsRow>('SELECT key, value_json FROM app_settings ORDER BY key')
      ).map(row =>
        v.parse(AppSettingsRowSchema, {
          key: row.key,
          value_json: JSON.parse(String(row.value_json)),
        })
      );

      const profiles = (
        await tx.select<Record<string, unknown>>('SELECT * FROM profiles ORDER BY id')
      ).map(profileRowToExport);

      const calibrations = (
        await tx.select<Record<string, unknown>>('SELECT * FROM calibrations ORDER BY id')
      ).map(row =>
        v.parse(CalibrationResultSchema, {
          id: row['id'],
          profile_id: row['profile_id'],
          kind: row['kind'],
          result: JSON.parse(String(row['result_json'])),
          created_at: row['created_at'],
        })
      );

      const sessions = (
        await tx.select<Record<string, unknown>>('SELECT * FROM sessions ORDER BY id')
      ).map(sessionRowToExport);

      const trials = (
        await tx.select<Record<string, unknown>>('SELECT * FROM trials ORDER BY id')
      ).map(row => {
        const base = v.parse(TrialRecordSchema, {
          id: row['id'],
          session_id: row['session_id'],
          idx: row['idx'],
          outcome: row['outcome'],
          metrics: row['metrics_json'] ? JSON.parse(String(row['metrics_json'])) : undefined,
          trajectory: null,
        });
        return {
          ...base,
          trajectory: row['trajectory_blob']
            ? base64Encode(toUint8Array(row['trajectory_blob'])!)
            : null,
        };
      });

      const session_results = (
        await tx.select<Record<string, unknown>>(
          'SELECT * FROM session_results ORDER BY session_id'
        )
      ).map(row =>
        v.parse(SessionResultSchema, {
          session_id: row['session_id'],
          score: row['score'],
          accuracy: row['accuracy'],
          summary: row['summary_json'] ? JSON.parse(String(row['summary_json'])) : undefined,
        })
      );

      const sens_runs = (
        await tx.select<Record<string, unknown>>('SELECT * FROM sens_runs ORDER BY id')
      ).map(row =>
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

      const sens_blocks = (
        await tx.select<Record<string, unknown>>('SELECT * FROM sens_blocks ORDER BY id')
      ).map(row =>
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

      const sens_analysis = (
        await tx.select<Record<string, unknown>>('SELECT * FROM sens_analysis ORDER BY run_id')
      ).map(row =>
        v.parse(SensAnalysisRecordSchema, {
          run_id: row['run_id'],
          composite: JSON.parse(String(row['composite_json'])),
          confidence: row['confidence'],
          recommendation: row['recommendation_json']
            ? JSON.parse(String(row['recommendation_json']))
            : undefined,
          warnings: row['warnings_json'] ? JSON.parse(String(row['warnings_json'])) : undefined,
          algorithm_version: row['algorithm_version'],
          created_at: row['created_at'],
        })
      );

      const personal_bests = (
        await tx.select<Record<string, unknown>>(
          'SELECT * FROM personal_bests ORDER BY profile_id, mode, config_hash'
        )
      ).map(row =>
        v.parse(PersonalBestRecordSchema, {
          profile_id: row['profile_id'],
          mode: row['mode'],
          config_hash: row['config_hash'],
          best_score: row['best_score'],
          session_id: row['session_id'],
        })
      );

      const training_plans = (
        await tx.select<Record<string, unknown>>('SELECT * FROM training_plans ORDER BY id')
      ).map(row =>
        v.parse(TrainingPlanRecordSchema, {
          id: row['id'],
          profile_id: row['profile_id'],
          plan_date: row['plan_date'],
          plan: JSON.parse(String(row['plan_json'])),
          completed: row['completed_json'] ? JSON.parse(String(row['completed_json'])) : undefined,
        })
      );

      const diagnostics = (
        await tx.select<Record<string, unknown>>('SELECT * FROM diagnostics ORDER BY id')
      ).map(row =>
        v.parse(DiagnosticRecordSchema, {
          id: row['id'],
          profile_id: row['profile_id'],
          kind: row['kind'],
          result: JSON.parse(String(row['result_json'])),
          created_at: row['created_at'],
        })
      );

      const bundle = {
        version: '1',
        exported_at: exportedAt,
        app_settings,
        profiles,
        calibrations,
        sessions,
        trials,
        session_results,
        sens_runs,
        sens_blocks,
        sens_analysis,
        personal_bests,
        training_plans,
        diagnostics,
      };
      return parseExportBundle(bundle);
    });
  }

  async function exportAllString(): Promise<string> {
    const bundle = await exportAll();
    return JSON.stringify(bundle);
  }

  async function deleteAll(): Promise<{ deleted: number }> {
    return db.transaction(async tx => {
      const tables = [
        'session_results',
        'trials',
        'sens_blocks',
        'sens_analysis',
        'calibrations',
        'personal_bests',
        'training_plans',
        'diagnostics',
        'sessions',
        'sens_runs',
        'profiles',
        'app_settings',
      ];
      let deleted = 0;
      for (const table of tables) {
        const result = await tx.execute(`DELETE FROM ${table}`);
        deleted += result.rowsAffected;
      }
      return { deleted };
    });
  }

  async function clearCachedTrajectories(): Promise<{ cleared: number }> {
    const result = await db.execute(
      `UPDATE trials SET trajectory_blob = NULL
       WHERE session_id IN (
         SELECT id FROM sessions WHERE kind = 'training' AND mode <> $1
       )`,
      [STABILITY_HOLD_MODE]
    );
    return { cleared: result.rowsAffected };
  }

  async function getStorageStats(): Promise<{
    tables: Record<string, number>;
    trajectoryBytes: number;
    databaseBytes: number;
  }> {
    const tableNames = [
      'app_settings',
      'profiles',
      'calibrations',
      'sessions',
      'trials',
      'session_results',
      'sens_runs',
      'sens_blocks',
      'sens_analysis',
      'personal_bests',
      'training_plans',
      'diagnostics',
    ];
    const tables: Record<string, number> = {};
    for (const name of tableNames) {
      const rows = await db.select<{ count: number }>(`SELECT COUNT(*) AS count FROM ${name}`);
      tables[name] = rows[0]?.count ?? 0;
    }
    const trajRows = await db.select<{ total: number }>(
      'SELECT COALESCE(SUM(LENGTH(trajectory_blob)), 0) AS total FROM trials'
    );
    const trajectoryBytes = trajRows[0]?.total ?? 0;
    const pageRows = await db.select<{ page_count: number }>('PRAGMA page_count');
    const sizeRows = await db.select<{ page_size: number }>('PRAGMA page_size');
    const databaseBytes = (pageRows[0]?.page_count ?? 0) * (sizeRows[0]?.page_size ?? 0);
    return { tables, trajectoryBytes, databaseBytes };
  }

  return {
    exportAll,
    exportAllString,
    deleteAll,
    clearCachedTrajectories,
    getStorageStats,
    // Exposed for tests that need to round-trip trajectory bytes.
    base64Encode,
    base64Decode,
  };
}
