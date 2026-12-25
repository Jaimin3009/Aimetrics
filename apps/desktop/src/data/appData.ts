import type { BaseSchema, BaseIssue } from 'valibot';
import type { SqlExecutor } from './db';
import type {
  Profile,
  CreateProfileInput,
  UpdateProfileInput,
  AppSettingsRow,
  ExportBundleV1,
  SessionRecord,
  PersonalBestRecord,
  CalibrationResult,
  DiagnosticRecord,
} from './schemas';
import { createSessionsRepo } from './repositories/sessionsRepo';
import { createPersonalBestsRepo } from './repositories/personalBestsRepo';
import { createCalibrationsRepo } from './repositories/calibrationsRepo';
import { createDiagnosticsRepo } from './repositories/diagnosticsRepo';
import { createSensRunsRepo } from './repositories/sensRunsRepo';
import type { SavedSensRun, SaveSensRunResultInput } from './sensRunTypes';
export type { SavedSensRun, SaveSensRunBlockInput, SaveSensRunResultInput } from './sensRunTypes';
import * as v from 'valibot';
import { createLocalStorageDataService } from './localStorageDataService';
import { createProfilesRepo } from './repositories/profilesRepo';
import { createSettingsRepo } from './repositories/settingsRepo';
import { createMaintenanceRepo } from './repositories/maintenanceRepo';

export interface StorageStats {
  tables: Record<string, number>;
  trajectoryBytes: number;
  databaseBytes: number;
}

export interface SaveTrainingSessionTrialInput {
  readonly outcome: 'hit' | 'miss' | 'timeout' | 'invalid';
  readonly metricsJson?: unknown;
  readonly trajectory: Float32Array | null;
}

export interface SaveTrainingSessionInput {
  readonly profileId: number;
  readonly mode: string;
  readonly sensUsed: number;
  readonly hfovDeg: number;
  readonly inputMode: 'unadjusted' | 'adjusted';
  readonly refreshHz: number;
  readonly seed: number;
  readonly durationMs: number;
  readonly pausedMs: number;
  readonly lowFps: boolean;
  readonly engineVersion: string;
  readonly appVersion: string;
  readonly paramsJson?: unknown;
  readonly score: number;
  readonly accuracy: number;
  readonly trials: readonly SaveTrainingSessionTrialInput[];
  readonly configHash: string;
}

export interface SaveTrainingSessionResult {
  readonly sessionId: number;
  readonly saved: boolean;
  readonly personalBestUpdated: boolean;
  readonly personalBest: PersonalBestRecord | null;
}

export function gridshotConfigHash(durationMs: number, sens: number): string {
  return `gridshot:L:${durationMs}:${sens}`;
}

/**
 * Deterministic config hash for per-mode personal-best keys.
 * `personal_bests(profile_id, mode, config_hash)` compares only like with like,
 * so the hash must separate modes and every setting that changes scoring
 * (duration, sensitivity, mode-specific options). Key order is fixed so the
 * string is stable across runs and between Tauri/localStorage implementations.
 */
/** Recursively sort object keys so key order never affects the hash. */
function sortedValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortedValue);
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record).sort()) {
      sorted[key] = sortedValue(record[key]);
    }
    return sorted;
  }
  return value;
}

export function makeTrainingConfigHash(input: {
  readonly modeId: string;
  readonly durationMs: number;
  readonly sens: number;
  readonly modeOptions?: Record<string, unknown> | null;
}): string {
  // Normalize an empty options object to null so an omitted, null, or
  // empty-object options value all hash identically. `ArenaSession` passes
  // `modeOptions ?? {}` back through `onExit`, so without this normalization
  // the same default mode (e.g. Gridshot) would hash differently when
  // returning to the menu, breaking personal-best lookup.
  const optionsInput: Record<string, unknown> | undefined | null =
    input.modeOptions !== undefined &&
    input.modeOptions !== null &&
    typeof input.modeOptions === 'object' &&
    Object.keys(input.modeOptions).length === 0
      ? null
      : input.modeOptions;

  // Default Gridshot (no mode options) keeps the historic
  // `gridshot:L:<durationMs>:<sens>` hash so dashboard and pre-existing
  // personal-best records stay compatible with the new per-mode scheme.
  if (input.modeId === 'gridshot' && !optionsInput) {
    return gridshotConfigHash(input.durationMs, input.sens);
  }
  // `null` (no options) serializes identically whether the caller omits the
  // property or passes `undefined`, so menu lookups and session saves agree.
  const options = sortedValue(optionsInput ?? null);
  const canonical: Record<string, unknown> = {
    modeId: input.modeId,
    durationMs: input.durationMs,
    sens: input.sens,
    modeOptions: options,
  };
  return `training:${JSON.stringify(canonical)}`;
}

export interface DataService {
  listProfiles(): Promise<Profile[]>;
  getActiveProfile(): Promise<Profile | null>;
  getProfileById(id: number): Promise<Profile | null>;
  createProfile(input: CreateProfileInput): Promise<Profile>;
  updateProfile(id: number, patch: UpdateProfileInput): Promise<Profile>;
  setActiveProfile(id: number): Promise<Profile>;
  deleteProfile(id: number): Promise<void>;
  ensureOwnerProfileSeeded(): Promise<{ seeded: boolean; profile: Profile }>;

  getSetting<T>(key: string): Promise<T | null>;
  setSetting(key: string, value: unknown): Promise<void>;
  deleteSetting(key: string): Promise<void>;
  getAllSettings(): Promise<AppSettingsRow[]>;

  getStorageStats(): Promise<StorageStats>;
  exportAll(): Promise<ExportBundleV1>;
  exportAllString(): Promise<string>;
  clearCachedTrajectories(): Promise<{ cleared: number }>;
  deleteAll(): Promise<{ deleted: number }>;

  isOnboardingCompleted(): Promise<boolean>;
  setOnboardingCompleted(completed: boolean): Promise<void>;

  saveTrainingSession(input: SaveTrainingSessionInput): Promise<SaveTrainingSessionResult>;
  listRecentSessions(profileId: number, limit?: number): Promise<SessionRecord[]>;
  getPersonalBest(
    profileId: number,
    mode: string,
    configHash: string
  ): Promise<PersonalBestRecord | null>;

  saveCalibration(profileId: number, kind: string, result: unknown): Promise<{ id: number }>;
  listCalibrations(profileId: number): Promise<CalibrationResult[]>;
  saveDiagnostic(profileId: number, kind: string, result: unknown): Promise<{ id: number }>;
  listDiagnostics(profileId: number): Promise<DiagnosticRecord[]>;

  saveSensRunResult(input: SaveSensRunResultInput): Promise<SavedSensRun>;
  listSensRuns(profileId: number): Promise<SavedSensRun[]>;
}

export { createLocalStorageDataService };

function unknownSchema(): BaseSchema<unknown, unknown, BaseIssue<unknown>> {
  return v.unknown() as unknown as BaseSchema<unknown, unknown, BaseIssue<unknown>>;
}

function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/* ------------------------------------------------------------------ */
/* Tauri (SQLite) implementation                                      */
/* ------------------------------------------------------------------ */

export function createTauriDataService(db: SqlExecutor): DataService {
  const profiles = createProfilesRepo(db);
  const settings = createSettingsRepo(db);
  const sessions = createSessionsRepo(db);
  const personalBests = createPersonalBestsRepo(db);
  const maintenance = createMaintenanceRepo(db);
  const calibrations = createCalibrationsRepo(db);
  const diagnostics = createDiagnosticsRepo(db);
  const sensRuns = createSensRunsRepo(db);

  async function listProfiles(): Promise<Profile[]> {
    return profiles.list();
  }

  async function getActiveProfile(): Promise<Profile | null> {
    return profiles.getActive();
  }

  async function getProfileById(id: number): Promise<Profile | null> {
    return profiles.getById(id);
  }

  async function createProfile(input: CreateProfileInput): Promise<Profile> {
    return profiles.create(input);
  }

  async function updateProfile(id: number, patch: UpdateProfileInput): Promise<Profile> {
    return profiles.update(id, patch);
  }

  async function setActiveProfile(id: number): Promise<Profile> {
    return profiles.setActive(id);
  }

  async function deleteProfile(id: number): Promise<void> {
    await profiles.delete(id);
  }

  async function ensureOwnerProfileSeeded(): Promise<{
    seeded: boolean;
    profile: Profile;
  }> {
    return profiles.ensureOwnerProfileSeeded();
  }

  async function getSetting<T>(key: string): Promise<T | null> {
    return settings.get(
      key,
      unknownSchema() as unknown as BaseSchema<unknown, T, BaseIssue<unknown>>
    );
  }

  async function setSetting(key: string, value: unknown): Promise<void> {
    await settings.set(key, value);
  }

  async function deleteSetting(key: string): Promise<void> {
    await settings.delete(key);
  }

  async function getAllSettings(): Promise<AppSettingsRow[]> {
    return settings.getAll();
  }

  async function getStorageStats(): Promise<StorageStats> {
    return maintenance.getStorageStats();
  }

  async function exportAll(): Promise<ExportBundleV1> {
    return maintenance.exportAll();
  }

  async function exportAllString(): Promise<string> {
    return maintenance.exportAllString();
  }

  async function clearCachedTrajectories(): Promise<{ cleared: number }> {
    return maintenance.clearCachedTrajectories();
  }

  async function deleteAll(): Promise<{ deleted: number }> {
    return maintenance.deleteAll();
  }

  async function isOnboardingCompleted(): Promise<boolean> {
    const row = await settings.get<boolean>(
      'onboarding.completed',
      unknownSchema() as unknown as BaseSchema<unknown, boolean, BaseIssue<unknown>>
    );
    return Boolean(row);
  }

  async function setOnboardingCompleted(completed: boolean): Promise<void> {
    await settings.set('onboarding.completed', completed);
  }

  async function saveTrainingSession(
    input: SaveTrainingSessionInput
  ): Promise<SaveTrainingSessionResult> {
    const startedAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const endedAt = startedAt;
    const { session } = await sessions.createSessionWithResultAndTrials({
      profileId: input.profileId,
      kind: 'training',
      mode: input.mode,
      sensUsed: input.sensUsed,
      hfovDeg: input.hfovDeg,
      inputMode: input.inputMode,
      refreshHz: input.refreshHz,
      seed: input.seed,
      startedAt,
      endedAt,
      durationMs: input.durationMs,
      pausedMs: input.pausedMs ?? 0,
      lowFps: input.lowFps ?? false,
      engineVersion: input.engineVersion,
      appVersion: input.appVersion,
      paramsJson: input.paramsJson,
      result: { score: input.score, accuracy: input.accuracy },
      trials: input.trials.map((trial, idx) => ({
        idx,
        outcome: trial.outcome,
        metricsJson: trial.metricsJson,
        trajectoryBlob: trial.trajectory,
      })),
    });

    const existing = await personalBests.get({
      profileId: input.profileId,
      mode: input.mode,
      configHash: input.configHash,
    });
    const personalBestUpdated = !existing || input.score > existing.best_score;
    let personalBest: PersonalBestRecord | null = existing ?? null;
    if (personalBestUpdated) {
      personalBest = await personalBests.upsert({
        profileId: input.profileId,
        mode: input.mode,
        configHash: input.configHash,
        bestScore: input.score,
        sessionId: session.id,
      });
    }

    return {
      sessionId: session.id,
      saved: true,
      personalBestUpdated,
      personalBest,
    };
  }

  async function listRecentSessions(profileId: number, limit?: number): Promise<SessionRecord[]> {
    return sessions.listByProfile(profileId, limit);
  }

  async function getPersonalBest(
    profileId: number,
    mode: string,
    configHash: string
  ): Promise<PersonalBestRecord | null> {
    return personalBests.get({ profileId, mode, configHash });
  }

  async function saveCalibration(
    profileId: number,
    kind: string,
    result: unknown
  ): Promise<{ id: number }> {
    const created = await calibrations.create({ profileId, kind, resultJson: result });
    return { id: created.id };
  }

  async function listCalibrations(profileId: number): Promise<CalibrationResult[]> {
    return calibrations.listByProfile(profileId);
  }

  async function saveDiagnostic(
    profileId: number,
    kind: string,
    result: unknown
  ): Promise<{ id: number }> {
    const created = await diagnostics.create({ profileId, kind, resultJson: result });
    return { id: created.id };
  }

  async function listDiagnostics(profileId: number): Promise<DiagnosticRecord[]> {
    return diagnostics.listByProfile(profileId);
  }

  async function saveSensRunResult(input: SaveSensRunResultInput): Promise<SavedSensRun> {
    const completedAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const created = await sensRuns.create({
      profileId: input.profileId,
      preset: input.preset,
      candidates: [...input.candidates],
      blind: input.blind,
      rounds: input.rounds,
      weights: input.weights,
      order: input.order,
      label_map: input.labelMap,
      status: input.status,
      progress: input.progress,
    });
    const run = await sensRuns.update(created.id, {
      status: input.status,
      completed_at: completedAt,
    });
    const blocks = [];
    for (const block of input.blocks) {
      blocks.push(
        await sensRuns.saveBlock({
          runId: run.id,
          candidateSens: block.candidateSens,
          label: block.label,
          round: block.round,
          position: block.position,
          status: block.status,
        })
      );
    }
    const analysis = await sensRuns.saveAnalysis({
      runId: run.id,
      composite: input.analysis.composite,
      confidence: input.analysis.confidence,
      recommendation: input.analysis.recommendation,
      warnings: input.analysis.warnings,
      algorithmVersion: input.analysis.algorithmVersion,
    });
    return { run, blocks, analysis };
  }

  async function listSensRuns(profileId: number): Promise<SavedSensRun[]> {
    const runs = await sensRuns.listByProfile(profileId);
    const results: SavedSensRun[] = [];
    for (const run of runs) {
      const [blocks, analysis] = await Promise.all([
        sensRuns.listBlocksByRun(run.id),
        sensRuns.getAnalysis(run.id),
      ]);
      results.push({ run, blocks, analysis });
    }
    return results;
  }

  return {
    listProfiles,
    getActiveProfile,
    getProfileById,
    createProfile,
    updateProfile,
    setActiveProfile,
    deleteProfile,
    ensureOwnerProfileSeeded,
    getSetting,
    setSetting,
    deleteSetting,
    getAllSettings,
    getStorageStats,
    exportAll,
    exportAllString,
    clearCachedTrajectories,
    deleteAll,
    isOnboardingCompleted,
    setOnboardingCompleted,
    saveTrainingSession,
    listRecentSessions,
    getPersonalBest,
    saveCalibration,
    listCalibrations,
    saveDiagnostic,
    listDiagnostics,
    saveSensRunResult,
    listSensRuns,
  };
}

/* ------------------------------------------------------------------ */
/* Environment detection + initialization                             */
/* ------------------------------------------------------------------ */

let _dataService: DataService | null = null;

export function initDataService(): DataService {
  if (_dataService) return _dataService;

  if (isTauri()) {
    throw new Error(
      'Tauri data service requires a SqlExecutor from the Tauri shell. Use initTauriDataService(db) instead.'
    );
  }

  _dataService = createLocalStorageDataService();
  return _dataService;
}

export function initTauriDataService(db: SqlExecutor): DataService {
  if (_dataService) return _dataService;
  _dataService = createTauriDataService(db);
  return _dataService;
}

export function getDataService(): DataService {
  if (!_dataService) {
    throw new Error(
      'Data service not initialized. Call initDataService() or initTauriDataService(db) first.'
    );
  }
  return _dataService;
}

export function resetDataServiceForTesting(): void {
  _dataService = null;
}
