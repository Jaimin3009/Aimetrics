import type {
  Profile,
  CreateProfileInput,
  UpdateProfileInput,
  AppSettingsRow,
  ExportBundleV1,
  SessionRecord,
  TrialRecord,
  SessionResult,
  PersonalBestRecord,
  CalibrationResult,
  DiagnosticRecord,
} from './schemas';
import { parseExportBundle } from './schemas';
import type { DataService, SaveTrainingSessionInput, SaveTrainingSessionResult } from './appData';

const PROFILES_KEY = 'valo-sens-lab-profiles';
const ACTIVE_PROFILE_ID_KEY = 'valo-sens-lab-active-profile-id';
const SETTINGS_PREFIX = 'valo-sens-lab-setting:';
const SESSIONS_KEY = 'valo-sens-lab-sessions';
const SESSION_RESULTS_KEY = 'valo-sens-lab-session-results';
const TRIALS_KEY = 'valo-sens-lab-trials';
const PERSONAL_BESTS_KEY = 'valo-sens-lab-personal-bests';
const CALIBRATIONS_KEY = 'valo-sens-lab-calibrations';
const DIAGNOSTICS_KEY = 'valo-sens-lab-diagnostics';

const OWNER_PROFILE: Omit<Profile, 'id' | 'created_at' | 'updated_at'> = {
  name: 'Owner',
  game: 'VALORANT',
  dpi: 800,
  sens: 0.17,
  count_scale: 1.0,
  mousepad: 'Extra Large',
  aim_style: null,
  agent: 'Phoenix',
  playstyle: 'Aggressive, entry-fragging',
  weaknesses: ['Shaky crosshair', 'Close-range flicks'],
  hfov_deg: 103.0,
  is_active: true,
};

interface StoredCalibration {
  readonly id: number;
  readonly profile_id: number;
  readonly kind: string;
  readonly result: unknown;
  readonly created_at: string;
}

interface StoredDiagnostic {
  readonly id: number;
  readonly profile_id: number;
  readonly kind: string;
  readonly result: unknown;
  readonly created_at: string;
}

function nowIso(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function readProfiles(): Profile[] {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as Profile[];
  } catch {
    return [];
  }
}

function writeProfiles(profiles: Profile[]): void {
  localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
}

function readActiveProfileId(): number | null {
  try {
    const raw = localStorage.getItem(ACTIVE_PROFILE_ID_KEY);
    if (!raw) return null;
    const id = Number(raw);
    return Number.isFinite(id) ? id : null;
  } catch {
    return null;
  }
}

function writeActiveProfileId(id: number | null): void {
  if (id === null) {
    localStorage.removeItem(ACTIVE_PROFILE_ID_KEY);
  } else {
    localStorage.setItem(ACTIVE_PROFILE_ID_KEY, String(id));
  }
}

function readSetting<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(SETTINGS_PREFIX + key);
    if (raw === null) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeSetting(key: string, value: unknown): void {
  localStorage.setItem(SETTINGS_PREFIX + key, JSON.stringify(value));
}

function deleteSettingKey(key: string): void {
  localStorage.removeItem(SETTINGS_PREFIX + key);
}

function readJsonArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as T[];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(key: string, items: T[]): void {
  localStorage.setItem(key, JSON.stringify(items));
}

function nextId<T extends { readonly id: number }>(items: T[]): number {
  let max = 0;
  for (const item of items) {
    const id = item.id;
    if (id > max) max = id;
  }
  return max + 1;
}

function readAllSettings(): { key: string; value_json: unknown }[] {
  const result: { key: string; value_json: unknown }[] = [];
  const prefix = SETTINGS_PREFIX;
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key && key.startsWith(prefix)) {
      const actualKey = key.slice(prefix.length);
      try {
        result.push({
          key: actualKey,
          value_json: JSON.parse(localStorage.getItem(key) ?? 'null'),
        });
      } catch {
        // skip corrupt entries
      }
    }
  }
  return result.sort((a, b) => a.key.localeCompare(b.key));
}

function seedOwnerProfileIfNeeded(profiles: Profile[]): Profile[] {
  if (profiles.length > 0) return profiles;

  const now = nowIso();
  const owner: Profile = {
    ...OWNER_PROFILE,
    id: 1,
    created_at: now,
    updated_at: now,
  };
  writeProfiles([owner]);
  writeActiveProfileId(1);
  return [owner];
}

export function createLocalStorageDataService(): DataService {
  function ensureSeeded(): Profile[] {
    return seedOwnerProfileIfNeeded(readProfiles());
  }

  async function listProfiles(): Promise<Profile[]> {
    return ensureSeeded();
  }

  async function getActiveProfile(): Promise<Profile | null> {
    const profiles = ensureSeeded();
    const activeId = readActiveProfileId();
    if (activeId !== null) {
      const found = profiles.find(p => p.id === activeId);
      if (found) return found;
    }
    return profiles[0] ?? null;
  }

  async function getProfileById(id: number): Promise<Profile | null> {
    const profiles = ensureSeeded();
    return profiles.find(p => p.id === id) ?? null;
  }

  async function createProfile(input: CreateProfileInput): Promise<Profile> {
    const profiles = ensureSeeded();
    const now = nowIso();
    const maxId = profiles.reduce((max, p) => Math.max(max, p.id), 0);
    const newProfile: Profile = {
      id: maxId + 1,
      name: input.name,
      game: input.game ?? 'VALORANT',
      dpi: input.dpi,
      sens: input.sens,
      count_scale: input.count_scale ?? 1.0,
      mousepad: input.mousepad ?? null,
      aim_style: input.aim_style ?? null,
      agent: input.agent ?? null,
      playstyle: input.playstyle ?? null,
      weaknesses: input.weaknesses ?? [],
      hfov_deg: input.hfov_deg ?? 103.0,
      is_active: Boolean(input.is_active),
      created_at: now,
      updated_at: now,
    };
    const next = [...profiles, newProfile];
    writeProfiles(next);
    if (newProfile.is_active) {
      writeActiveProfileId(newProfile.id);
      const deactivated = next.map(p =>
        p.id === newProfile.id ? p : { ...p, is_active: false, updated_at: now }
      );
      writeProfiles(deactivated);
    }
    return newProfile;
  }

  async function updateProfile(id: number, patch: UpdateProfileInput): Promise<Profile> {
    const profiles = ensureSeeded();
    const index = profiles.findIndex(p => p.id === id);
    if (index === -1) {
      throw new Error(`Profile ${id} not found`);
    }
    const now = nowIso();
    const updated = {
      id: profiles[index]!.id,
      ...profiles[index],
      ...patch,
      weaknesses: patch.weaknesses ?? profiles[index]!.weaknesses,
      updated_at: now,
    } as Profile;
    const next = profiles.map((p, i) => (i === index ? updated : p));
    writeProfiles(next);
    return updated;
  }

  async function setActiveProfile(id: number): Promise<Profile> {
    const profiles = ensureSeeded();
    const now = nowIso();
    const found = profiles.find(p => p.id === id);
    if (!found) {
      throw new Error(`Profile ${id} not found`);
    }
    const next = profiles.map(p => ({
      ...p,
      is_active: p.id === id,
      updated_at: p.id === id ? now : p.updated_at,
    }));
    writeProfiles(next);
    writeActiveProfileId(id);
    return next.find(p => p.id === id)!;
  }

  async function deleteProfile(id: number): Promise<void> {
    const profiles = ensureSeeded();
    const next = profiles.filter(p => p.id !== id);
    writeProfiles(next);
    const activeId = readActiveProfileId();
    if (activeId === id) {
      if (next.length > 0) {
        writeActiveProfileId(next[0]!.id);
        const activated = next.map((p, i) => ({
          ...p,
          is_active: i === 0,
          updated_at: nowIso(),
        }));
        writeProfiles(activated);
      } else {
        writeActiveProfileId(null);
      }
    }
  }

  async function ensureOwnerProfileSeeded(): Promise<{
    seeded: boolean;
    profile: Profile;
  }> {
    const profiles = readProfiles();
    if (profiles.length > 0) {
      return { seeded: false, profile: profiles[0]! };
    }
    const seededList = ensureSeeded();
    return { seeded: true, profile: seededList[0]! };
  }

  async function getSetting<T>(key: string): Promise<T | null> {
    return readSetting<T>(key);
  }

  async function setSetting(key: string, value: unknown): Promise<void> {
    writeSetting(key, value);
  }

  async function deleteSetting(key: string): Promise<void> {
    deleteSettingKey(key);
  }

  async function getAllSettings(): Promise<AppSettingsRow[]> {
    return readAllSettings() as AppSettingsRow[];
  }

  async function getStorageStats(): Promise<{
    tables: Record<string, number>;
    trajectoryBytes: number;
    databaseBytes: number;
  }> {
    const profiles = ensureSeeded();
    const settings = readAllSettings();
    const tables: Record<string, number> = {
      profiles: profiles.length,
      app_settings: settings.length,
      calibrations: readJsonArray<StoredCalibration>(CALIBRATIONS_KEY).length,
      sessions: 0,
      trials: 0,
      session_results: 0,
      sens_runs: 0,
      sens_blocks: 0,
      sens_analysis: 0,
      personal_bests: 0,
      training_plans: 0,
      diagnostics: readJsonArray<StoredDiagnostic>(DIAGNOSTICS_KEY).length,
    };
    return {
      tables,
      trajectoryBytes: 0,
      databaseBytes: new Blob([JSON.stringify({ profiles, settings })]).size,
    };
  }

  async function exportAll(): Promise<ExportBundleV1> {
    const profiles = ensureSeeded();
    const app_settings = readAllSettings();
    const bundle = {
      version: '1',
      exported_at: nowIso(),
      app_settings: app_settings as AppSettingsRow[],
      profiles,
      calibrations: readJsonArray<StoredCalibration>(CALIBRATIONS_KEY) as CalibrationResult[],
      sessions: [],
      trials: [],
      session_results: [],
      sens_runs: [],
      sens_blocks: [],
      sens_analysis: [],
      personal_bests: [],
      training_plans: [],
      diagnostics: readJsonArray<StoredDiagnostic>(DIAGNOSTICS_KEY) as DiagnosticRecord[],
    };
    return parseExportBundle(bundle);
  }

  async function exportAllString(): Promise<string> {
    const bundle = await exportAll();
    return JSON.stringify(bundle);
  }

  async function clearCachedTrajectories(): Promise<{ cleared: number }> {
    return { cleared: 0 };
  }

  async function deleteAll(): Promise<{ deleted: number }> {
    localStorage.removeItem(PROFILES_KEY);
    localStorage.removeItem(ACTIVE_PROFILE_ID_KEY);
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(SETTINGS_PREFIX)) {
        localStorage.removeItem(key);
        i -= 1;
      }
    }
    return { deleted: 0 };
  }

  async function isOnboardingCompleted(): Promise<boolean> {
    return Boolean(readSetting<boolean>('onboarding.completed'));
  }

  async function setOnboardingCompleted(completed: boolean): Promise<void> {
    writeSetting('onboarding.completed', completed);
  }

  async function saveTrainingSession(
    input: SaveTrainingSessionInput
  ): Promise<SaveTrainingSessionResult> {
    const now = nowIso();
    const sessions = readJsonArray<SessionRecord>(SESSIONS_KEY);
    const sessionId = nextId(sessions);
    const session: SessionRecord = {
      id: sessionId,
      profile_id: input.profileId,
      kind: 'training',
      mode: input.mode,
      sens_used: input.sensUsed,
      hfov_deg: input.hfovDeg,
      input_mode: input.inputMode,
      refresh_hz: input.refreshHz,
      seed: input.seed,
      started_at: now,
      ended_at: now,
      duration_ms: input.durationMs,
      paused_ms: input.pausedMs ?? 0,
      low_fps: input.lowFps ?? false,
      engine_version: input.engineVersion,
      app_version: input.appVersion,
      params: input.paramsJson,
    };
    const result: SessionResult = {
      session_id: sessionId,
      score: input.score,
      accuracy: input.accuracy,
      summary: undefined,
    };
    const allTrials = readJsonArray<TrialRecord>(TRIALS_KEY);
    const trialIdBase = nextId(allTrials);
    const trials: TrialRecord[] = input.trials.map((trial, idx) => ({
      id: trialIdBase + idx,
      session_id: sessionId,
      idx,
      outcome: trial.outcome,
      metrics: trial.metricsJson,
      trajectory: trial.trajectory ? Array.from(trial.trajectory) : null,
    }));

    writeJsonArray(SESSIONS_KEY, [...sessions, session]);
    writeJsonArray(SESSION_RESULTS_KEY, [
      ...readJsonArray<SessionResult>(SESSION_RESULTS_KEY),
      result,
    ]);
    writeJsonArray(TRIALS_KEY, [...allTrials, ...trials]);

    const pbs = readJsonArray<PersonalBestRecord>(PERSONAL_BESTS_KEY);
    const existing = pbs.find(
      pb =>
        pb.profile_id === input.profileId &&
        pb.mode === input.mode &&
        pb.config_hash === input.configHash
    );
    const personalBestUpdated = !existing || input.score > existing!.best_score;
    let personalBest: PersonalBestRecord | null = existing ?? null;
    if (personalBestUpdated) {
      const pb: PersonalBestRecord = {
        profile_id: input.profileId,
        mode: input.mode,
        config_hash: input.configHash,
        best_score: input.score,
        session_id: sessionId,
      };
      const idx = pbs.findIndex(
        pb =>
          pb.profile_id === input.profileId &&
          pb.mode === input.mode &&
          pb.config_hash === input.configHash
      );
      if (idx === -1) pbs.push(pb);
      else pbs[idx] = pb;
      writeJsonArray(PERSONAL_BESTS_KEY, pbs);
      personalBest = pb;
    }

    return { sessionId, saved: true, personalBestUpdated, personalBest };
  }

  async function listRecentSessions(profileId: number, limit?: number): Promise<SessionRecord[]> {
    const sessions = readJsonArray<SessionRecord>(SESSIONS_KEY)
      .filter(s => s.profile_id === profileId)
      .sort((a, b) => (b.started_at ?? '').localeCompare(a.started_at ?? ''));
    return limit !== undefined ? sessions.slice(0, limit) : sessions;
  }

  async function getPersonalBest(
    profileId: number,
    mode: string,
    configHash: string
  ): Promise<PersonalBestRecord | null> {
    const pbs = readJsonArray<PersonalBestRecord>(PERSONAL_BESTS_KEY);
    const found = pbs.find(
      pb => pb.profile_id === profileId && pb.mode === mode && pb.config_hash === configHash
    );
    return found ?? null;
  }

  async function saveCalibration(
    profileId: number,
    kind: string,
    result: unknown
  ): Promise<{ id: number }> {
    const items = readJsonArray<StoredCalibration>(CALIBRATIONS_KEY);
    const id = nextId(items);
    const entry: StoredCalibration = {
      id,
      profile_id: profileId,
      kind,
      result,
      created_at: nowIso(),
    };
    writeJsonArray(CALIBRATIONS_KEY, [...items, entry]);
    return { id };
  }

  async function listCalibrations(profileId: number): Promise<CalibrationResult[]> {
    const items = readJsonArray<StoredCalibration>(CALIBRATIONS_KEY)
      .filter(c => c.profile_id === profileId)
      .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '') || b.id - a.id);
    return items.map(c => ({
      id: c.id,
      profile_id: c.profile_id,
      kind: c.kind,
      result: c.result,
      created_at: c.created_at,
    }));
  }

  async function saveDiagnostic(
    profileId: number,
    kind: string,
    result: unknown
  ): Promise<{ id: number }> {
    const items = readJsonArray<StoredDiagnostic>(DIAGNOSTICS_KEY);
    const id = nextId(items);
    const entry: StoredDiagnostic = {
      id,
      profile_id: profileId,
      kind,
      result,
      created_at: nowIso(),
    };
    writeJsonArray(DIAGNOSTICS_KEY, [...items, entry]);
    return { id };
  }

  async function listDiagnostics(profileId: number): Promise<DiagnosticRecord[]> {
    const items = readJsonArray<StoredDiagnostic>(DIAGNOSTICS_KEY)
      .filter(d => d.profile_id === profileId)
      .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '') || b.id - a.id);
    return items.map(d => ({
      id: d.id,
      profile_id: d.profile_id,
      kind: d.kind,
      result: d.result,
      created_at: d.created_at,
    }));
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
  };
}
