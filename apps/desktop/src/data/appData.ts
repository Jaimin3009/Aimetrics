import type { BaseSchema, BaseIssue } from 'valibot';
import type { SqlExecutor } from './db';
import type {
  Profile,
  CreateProfileInput,
  UpdateProfileInput,
  AppSettingsRow,
  ExportBundleV1,
} from './schemas';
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
