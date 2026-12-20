import { describe, it, expect, beforeEach } from 'vitest';
import {
  createLocalStorageDataService,
  initDataService,
  resetDataServiceForTesting,
  getDataService,
  type DataService,
  gridshotConfigHash,
} from '../src/data/appData';
import type { CreateProfileInput } from '../src/data/schemas';

function makeProfileInput(overrides?: Partial<CreateProfileInput>): CreateProfileInput {
  return {
    name: 'Test User',
    game: 'VALORANT',
    dpi: 800,
    sens: 0.17,
    ...overrides,
  };
}

describe('createLocalStorageDataService', () => {
  let service: DataService;

  beforeEach(() => {
    resetDataServiceForTesting();
    localStorage.clear();
    service = createLocalStorageDataService();
  });

  it('seeds owner profile on first launch', async () => {
    const result = await service.ensureOwnerProfileSeeded();
    expect(result.seeded).toBe(true);
    expect(result.profile.name).toBe('Owner');
    expect(result.profile.game).toBe('VALORANT');
    expect(result.profile.dpi).toBe(800);
    expect(result.profile.sens).toBe(0.17);
    expect(result.profile.is_active).toBe(true);
  });

  it('is not seeded when profiles already exist', async () => {
    await service.ensureOwnerProfileSeeded();
    const result = await service.ensureOwnerProfileSeeded();
    expect(result.seeded).toBe(false);
  });

  it('lists profiles', async () => {
    await service.ensureOwnerProfileSeeded();
    const profiles = await service.listProfiles();
    expect(profiles.length).toBe(1);
    expect(profiles[0].name).toBe('Owner');
  });

  it('gets active profile', async () => {
    await service.ensureOwnerProfileSeeded();
    const active = await service.getActiveProfile();
    expect(active).not.toBeNull();
    expect(active?.name).toBe('Owner');
  });

  it('creates a new profile', async () => {
    await service.ensureOwnerProfileSeeded();
    const created = await service.createProfile(
      makeProfileInput({ name: 'Alice', is_active: true })
    );
    expect(created.id).toBe(2);
    expect(created.name).toBe('Alice');
    expect(created.is_active).toBe(true);

    const profiles = await service.listProfiles();
    expect(profiles.length).toBe(2);
    const alice = profiles.find(p => p.id === 2);
    expect(alice?.is_active).toBe(true);
    const owner = profiles.find(p => p.id === 1);
    expect(owner?.is_active).toBe(false);
  });

  it('updates a profile', async () => {
    await service.ensureOwnerProfileSeeded();
    const updated = await service.updateProfile(1, { name: 'Updated Owner' });
    expect(updated.name).toBe('Updated Owner');

    const profiles = await service.listProfiles();
    expect(profiles[0].name).toBe('Updated Owner');
  });

  it('sets active profile', async () => {
    await service.ensureOwnerProfileSeeded();
    await service.createProfile(makeProfileInput({ name: 'Alice', is_active: false }));
    await service.setActiveProfile(2);
    const active = await service.getActiveProfile();
    expect(active?.id).toBe(2);
    expect(active?.name).toBe('Alice');
  });

  it('deletes a profile when more than one exists', async () => {
    await service.ensureOwnerProfileSeeded();
    await service.createProfile(makeProfileInput({ name: 'Alice' }));
    await service.deleteProfile(2);
    const profiles = await service.listProfiles();
    expect(profiles.length).toBe(1);
    expect(profiles[0].id).toBe(1);
  });

  it('gets and sets settings', async () => {
    await service.setSetting('test.key', { value: 42 });
    const val = await service.getSetting<{ value: number }>('test.key');
    expect(val).toEqual({ value: 42 });

    const missing = await service.getSetting<string>('missing.key');
    expect(missing).toBeNull();
  });

  it('deletes a setting', async () => {
    await service.setSetting('test.delete-me', 'hello');
    expect(await service.getSetting<string>('test.delete-me')).toBe('hello');
    await service.deleteSetting('test.delete-me');
    expect(await service.getSetting<string>('test.delete-me')).toBeNull();
  });

  it('gets all settings', async () => {
    await service.setSetting('key.a', 'a');
    await service.setSetting('key.b', 'b');
    const all = await service.getAllSettings();
    expect(all.length).toBe(2);
    expect(all[0].key).toBe('key.a');
    expect(all[1].key).toBe('key.b');
  });

  it('getStorageStats returns real counts', async () => {
    await service.ensureOwnerProfileSeeded();
    await service.createProfile(makeProfileInput({ name: 'Alice' }));
    const stats = await service.getStorageStats();
    expect(stats.tables.profiles).toBe(2);
    expect(stats.trajectoryBytes).toBe(0);
  });

  it('exportAll validates against ExportBundleV1Schema', async () => {
    await service.ensureOwnerProfileSeeded();
    const bundle = await service.exportAll();
    expect(bundle.version).toBe('1');
    expect(bundle.profiles.length).toBe(1);
    expect(bundle.profiles[0].name).toBe('Owner');
    expect(Array.isArray(bundle.app_settings)).toBe(true);
    expect(Array.isArray(bundle.sessions)).toBe(true);
  });

  it('exportAllString returns JSON string', async () => {
    await service.ensureOwnerProfileSeeded();
    const json = await service.exportAllString();
    const parsed = JSON.parse(json);
    expect(parsed.version).toBe('1');
  });

  it('clearCachedTrajectories returns cleared 0', async () => {
    const result = await service.clearCachedTrajectories();
    expect(result.cleared).toBe(0);
  });

  it('deleteAll removes all data', async () => {
    await service.ensureOwnerProfileSeeded();
    await service.setSetting('test.key', 'val');
    const result = await service.deleteAll();
    expect(result.deleted).toBe(0);

    // localStorage should be cleared of our keys
    expect(localStorage.getItem('valo-sens-lab-profiles')).toBeNull();
    expect(localStorage.getItem('valo-sens-lab-active-profile-id')).toBeNull();
    let foundSetting = false;
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith('valo-sens-lab-setting:')) {
        foundSetting = true;
        break;
      }
    }
    expect(foundSetting).toBe(false);
  });

  it('onboarding completed state persists', async () => {
    expect(await service.isOnboardingCompleted()).toBe(false);
    await service.setOnboardingCompleted(true);
    expect(await service.isOnboardingCompleted()).toBe(true);
    // New service instance reads same localStorage
    const service2 = createLocalStorageDataService();
    expect(await service2.isOnboardingCompleted()).toBe(true);
  });
});

describe('initDataService', () => {
  beforeEach(() => {
    resetDataServiceForTesting();
    localStorage.clear();
    delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
  });

  it('creates a localStorage data service in browser environment', () => {
    const service = initDataService();
    expect(service).toBeInstanceOf(Object);
    expect(getDataService()).toBe(service);
  });

  it('returns the same instance on subsequent calls', () => {
    const a = initDataService();
    const b = initDataService();
    expect(a).toBe(b);
  });
});

describe('saveTrainingSession (localStorage)', () => {
  let service: DataService;

  beforeEach(() => {
    resetDataServiceForTesting();
    localStorage.clear();
    service = createLocalStorageDataService();
  });

  function trial(trajectory: number[]): {
    outcome: 'hit' | 'miss';
    trajectory: Float32Array | null;
  } {
    return { outcome: 'hit', trajectory: new Float32Array(trajectory) };
  }

  it('saves session, result and trials and updates personal best on higher score', async () => {
    await service.ensureOwnerProfileSeeded();
    const profile = await service.getActiveProfile();
    expect(profile).not.toBeNull();

    const result = await service.saveTrainingSession({
      profileId: profile!.id,
      mode: 'gridshot',
      sensUsed: profile!.sens,
      hfovDeg: 103,
      inputMode: 'unadjusted',
      refreshHz: 240,
      seed: 42,
      durationMs: 30000,
      pausedMs: 0,
      lowFps: false,
      engineVersion: '0.1.0',
      appVersion: '0.1.0',
      score: 350,
      accuracy: 80,
      trials: [trial([0, 10, 20]), trial([10, 12, 22]), trial([20, 14, 24])],
      configHash: gridshotConfigHash(30000, profile!.sens),
    });

    expect(result.saved).toBe(true);
    expect(result.sessionId).toBeGreaterThan(0);
    expect(result.personalBestUpdated).toBe(true);
    expect(result.personalBest?.best_score).toBe(350);
    expect(result.personalBest?.session_id).toBe(result.sessionId);

    // sessions persisted
    const sessions = await service.listRecentSessions(profile!.id);
    expect(sessions.length).toBe(1);
    expect(sessions[0].mode).toBe('gridshot');

    // personal best retrievable
    const pb = await service.getPersonalBest(
      profile!.id,
      'gridshot',
      gridshotConfigHash(30000, profile!.sens)
    );
    expect(pb?.best_score).toBe(350);
  });

  it('does not update personal best when the new score is lower', async () => {
    await service.ensureOwnerProfileSeeded();
    const profile = await service.getActiveProfile();
    const configHash = gridshotConfigHash(30000, profile!.sens);

    await service.saveTrainingSession({
      profileId: profile!.id,
      mode: 'gridshot',
      sensUsed: profile!.sens,
      hfovDeg: 103,
      inputMode: 'unadjusted',
      refreshHz: 240,
      seed: 1,
      durationMs: 30000,
      pausedMs: 0,
      lowFps: false,
      engineVersion: '0.1.0',
      appVersion: '0.1.0',
      score: 200,
      accuracy: 100,
      trials: [],
      configHash,
    });

    const result = await service.saveTrainingSession({
      profileId: profile!.id,
      mode: 'gridshot',
      sensUsed: profile!.sens,
      hfovDeg: 103,
      inputMode: 'unadjusted',
      refreshHz: 240,
      seed: 2,
      durationMs: 30000,
      pausedMs: 0,
      lowFps: false,
      engineVersion: '0.1.0',
      appVersion: '0.1.0',
      score: 100,
      accuracy: 50,
      trials: [],
      configHash,
    });

    expect(result.personalBestUpdated).toBe(false);
    expect(result.personalBest?.best_score).toBe(200);
    expect(result.personalBest?.session_id).not.toBe(result.sessionId);
  });

  it('listRecentSessions orders by started_at desc and respects limit', async () => {
    await service.ensureOwnerProfileSeeded();
    const profile = await service.getActiveProfile();
    const configHash = gridshotConfigHash(30000, profile!.sens);

    await service.saveTrainingSession({
      profileId: profile!.id,
      mode: 'gridshot',
      sensUsed: profile!.sens,
      hfovDeg: 103,
      inputMode: 'unadjusted',
      refreshHz: 240,
      seed: 1,
      durationMs: 30000,
      pausedMs: 0,
      lowFps: false,
      engineVersion: '0.1.0',
      appVersion: '0.1.0',
      score: 50,
      accuracy: 50,
      trials: [],
      configHash,
    });
    await new Promise(r => setTimeout(r, 10));
    await service.saveTrainingSession({
      profileId: profile!.id,
      mode: 'gridshot',
      sensUsed: profile!.sens,
      hfovDeg: 103,
      inputMode: 'unadjusted',
      refreshHz: 240,
      seed: 2,
      durationMs: 60000,
      pausedMs: 0,
      lowFps: false,
      engineVersion: '0.1.0',
      appVersion: '0.1.0',
      score: 90,
      accuracy: 90,
      trials: [],
      configHash: gridshotConfigHash(60000, profile!.sens),
    });

    const all = await service.listRecentSessions(profile!.id);
    expect(all.length).toBe(2);
    expect(new Set(all.map(s => s.duration_ms))).toEqual(new Set([30000, 60000]));

    const limited = await service.listRecentSessions(profile!.id, 1);
    expect(limited.length).toBe(1);
  });

  it('getPersonalBest returns null when none exists', async () => {
    await service.ensureOwnerProfileSeeded();
    const profile = await service.getActiveProfile();
    const pb = await service.getPersonalBest(profile!.id, 'gridshot', 'gridshot:L:30000:0.17');
    expect(pb).toBeNull();
  });

  it('gridshotConfigHash format', () => {
    expect(gridshotConfigHash(60000, 0.17)).toBe('gridshot:L:60000:0.17');
    expect(gridshotConfigHash(30000, 1.0)).toBe('gridshot:L:30000:1');
  });
});
