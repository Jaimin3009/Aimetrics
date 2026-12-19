import type { BaseSchema, BaseIssue } from 'valibot';
import type { SqlExecutor } from './db';
import type {
  Profile,
  CreateProfileInput,
  UpdateProfileInput,
  AppSettingsRow,
  ExportBundleV1,
} from './schemas';
import { parseExportBundle } from './schemas';
import * as v from 'valibot';

function unknownSchema(): BaseSchema<unknown, unknown, BaseIssue<unknown>> {
  return v.unknown() as unknown as BaseSchema<unknown, unknown, BaseIssue<unknown>>;
}
import { createProfilesRepo } from './repositories/profilesRepo';
import { createSettingsRepo } from './repositories/settingsRepo';
import { createMaintenanceRepo } from './repositories/maintenanceRepo';

export interface StorageStats {
  tables: Record<string, number>;
  trajectoryBytes: number;
  databaseBytes: number;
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
  const maintenance = createMaintenanceRepo(db);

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
  };
}

/* ------------------------------------------------------------------ */
/* localStorage (browser / Vite dev / Playwright E2E) implementation  */
/* ------------------------------------------------------------------ */

const PROFILES_KEY = 'valo-sens-lab-profiles';
const ACTIVE_PROFILE_ID_KEY = 'valo-sens-lab-active-profile-id';
const SETTINGS_PREFIX = 'valo-sens-lab-setting:';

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

  async function getStorageStats(): Promise<StorageStats> {
    const profiles = ensureSeeded();
    const settings = readAllSettings();
    const tables: Record<string, number> = {
      profiles: profiles.length,
      app_settings: settings.length,
      calibrations: 0,
      sessions: 0,
      trials: 0,
      session_results: 0,
      sens_runs: 0,
      sens_blocks: 0,
      sens_analysis: 0,
      personal_bests: 0,
      training_plans: 0,
      diagnostics: 0,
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
      calibrations: [],
      sessions: [],
      trials: [],
      session_results: [],
      sens_runs: [],
      sens_blocks: [],
      sens_analysis: [],
      personal_bests: [],
      training_plans: [],
      diagnostics: [],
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
