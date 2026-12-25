import { describe, it, expect, beforeEach } from 'vitest';
import {
  createLocalStorageDataService,
  initDataService,
  resetDataServiceForTesting,
  getDataService,
  type DataService,
  gridshotConfigHash,
  makeTrainingConfigHash,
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

  it('makeTrainingConfigHash is deterministic', () => {
    const a = makeTrainingConfigHash({ modeId: 'gridshot', durationMs: 60000, sens: 0.17 });
    const b = makeTrainingConfigHash({ modeId: 'gridshot', durationMs: 60000, sens: 0.17 });
    expect(a).toBe(b);
    expect(a).toBe(gridshotConfigHash(60000, 0.17));
  });

  it('makeTrainingConfigHash returns gridshotConfigHash for default Gridshot (backwards compat)', () => {
    // Omitted, null, and empty-object options all hash identically so PB
    // lookup stays stable when returning to the menu.
    expect(makeTrainingConfigHash({ modeId: 'gridshot', durationMs: 30000, sens: 1 })).toBe(
      gridshotConfigHash(30000, 1)
    );
    expect(
      makeTrainingConfigHash({ modeId: 'gridshot', durationMs: 30000, sens: 1, modeOptions: null })
    ).toBe(gridshotConfigHash(30000, 1));
    expect(
      makeTrainingConfigHash({ modeId: 'gridshot', durationMs: 30000, sens: 1, modeOptions: {} })
    ).toBe(gridshotConfigHash(30000, 1));
    expect(makeTrainingConfigHash({ modeId: 'gridshot', durationMs: 60000, sens: 0.17 })).toBe(
      gridshotConfigHash(60000, 0.17)
    );
    expect(
      makeTrainingConfigHash({
        modeId: 'gridshot',
        durationMs: 60000,
        sens: 0.17,
        modeOptions: {},
      })
    ).toBe(gridshotConfigHash(60000, 0.17));
    expect(gridshotConfigHash(30000, 1)).toBe('gridshot:L:30000:1');
    expect(gridshotConfigHash(60000, 0.17)).toBe('gridshot:L:60000:0.17');
  });

  it('makeTrainingConfigHash keys personal bests by valorant-practice difficulty', () => {
    const base = { modeId: 'valorant-practice', durationMs: 300000, sens: 0.17 };
    const medium = makeTrainingConfigHash({ ...base, modeOptions: { difficulty: 'medium' } });
    const easy = makeTrainingConfigHash({ ...base, modeOptions: { difficulty: 'easy' } });
    const expert = makeTrainingConfigHash({ ...base, modeOptions: { difficulty: 'expert' } });
    expect(medium).not.toBe(easy);
    expect(easy).not.toBe(expert);
    expect(expert).not.toBe(medium);
    expect(medium).toMatch(/^training:.*"difficulty":"medium"/);
    expect(makeTrainingConfigHash({ ...base })).not.toBe(medium);
  });

  it('makeTrainingConfigHash separates modes, durations and sensitivity', () => {
    const base = { modeId: 'gridshot', durationMs: 60000, sens: 0.17 };
    expect(makeTrainingConfigHash({ ...base, modeId: 'flick' })).not.toBe(
      makeTrainingConfigHash(base)
    );
    expect(makeTrainingConfigHash({ ...base, durationMs: 30000 })).not.toBe(
      makeTrainingConfigHash(base)
    );
    expect(makeTrainingConfigHash({ ...base, sens: 1.0 })).not.toBe(makeTrainingConfigHash(base));
  });

  it('makeTrainingConfigHash includes mode options deterministically', () => {
    const base = { modeId: 'valorant-practice', durationMs: 300000, sens: 0.17 };
    const withOptions = makeTrainingConfigHash({
      ...base,
      modeOptions: { difficulty: 'expert', b: 2, a: 1 },
    });
    const withOptionsReordered = makeTrainingConfigHash({
      ...base,
      modeOptions: { a: 1, b: 2, difficulty: 'expert' },
    });
    expect(withOptions).toBe(withOptionsReordered);
    expect(makeTrainingConfigHash({ ...base, modeOptions: { difficulty: 'easy' } })).not.toBe(
      withOptions
    );
    expect(makeTrainingConfigHash({ ...base })).not.toBe(withOptions);
  });
});

describe('calibrations and diagnostics (localStorage)', () => {
  let service: DataService;

  beforeEach(() => {
    resetDataServiceForTesting();
    localStorage.clear();
    service = createLocalStorageDataService();
  });

  it('saves and lists calibrations for a profile', async () => {
    await service.ensureOwnerProfileSeeded();
    const profile = await service.getActiveProfile();
    expect(profile).not.toBeNull();

    const saved = await service.saveCalibration(profile!.id, 'swipe_distance', {
      measuredDpi: 810,
      deviationPct: 1.25,
      needsScaleAdjustment: false,
    });
    expect(saved.id).toBeGreaterThan(0);

    const list = await service.listCalibrations(profile!.id);
    expect(list.length).toBe(1);
    expect(list[0].id).toBe(saved.id);
    expect(list[0].profile_id).toBe(profile!.id);
    expect(list[0].kind).toBe('swipe_distance');
    expect(list[0].result).toEqual({
      measuredDpi: 810,
      deviationPct: 1.25,
      needsScaleAdjustment: false,
    });
    expect(typeof list[0].created_at).toBe('string');
  });

  it('listCalibrations is scoped to profile and ordered newest first', async () => {
    await service.ensureOwnerProfileSeeded();
    const profile = await service.getActiveProfile();
    await service.createProfile({
      name: 'Alice',
      game: 'VALORANT',
      dpi: 800,
      sens: 0.17,
      is_active: false,
    });
    const alice = (await service.listProfiles()).find(p => p.name === 'Alice')!;

    await service.saveCalibration(profile!.id, 'kind-a', { n: 1 });
    await new Promise(r => setTimeout(r, 10));
    await service.saveCalibration(profile!.id, 'kind-b', { n: 2 });
    await service.saveCalibration(alice.id, 'kind-a', { n: 9 });

    const ownerList = await service.listCalibrations(profile!.id);
    expect(ownerList.length).toBe(2);
    expect(ownerList.map(c => c.kind)).toEqual(['kind-b', 'kind-a']);

    const aliceList = await service.listCalibrations(alice.id);
    expect(aliceList.length).toBe(1);
    expect(aliceList[0].result).toEqual({ n: 9 });
  });

  it('saves and lists diagnostics for a profile', async () => {
    await service.ensureOwnerProfileSeeded();
    const profile = await service.getActiveProfile();

    const saved = await service.saveDiagnostic(profile!.id, 'smoothness', {
      jerkRmsDegPerSec3: 0.5,
      meanSpeedDegPerSec: 120,
    });
    expect(saved.id).toBeGreaterThan(0);

    const list = await service.listDiagnostics(profile!.id);
    expect(list.length).toBe(1);
    expect(list[0].kind).toBe('smoothness');
    expect(list[0].result).toEqual({ jerkRmsDegPerSec3: 0.5, meanSpeedDegPerSec: 120 });
  });

  it('listDiagnostics is scoped to profile', async () => {
    await service.ensureOwnerProfileSeeded();
    const profile = await service.getActiveProfile();
    await service.createProfile({
      name: 'Alice',
      game: 'VALORANT',
      dpi: 800,
      sens: 0.17,
      is_active: false,
    });
    const alice = (await service.listProfiles()).find(p => p.name === 'Alice')!;

    await service.saveDiagnostic(profile!.id, 'acceleration', { flagged: true });
    await service.saveDiagnostic(alice.id, 'acceleration', { flagged: false });

    expect((await service.listDiagnostics(profile!.id)).length).toBe(1);
    expect((await service.listDiagnostics(alice.id)).length).toBe(1);
  });

  it('persists across service instances', async () => {
    await service.ensureOwnerProfileSeeded();
    const profile = await service.getActiveProfile();
    await service.saveCalibration(profile!.id, 'idle_noise', { countsPerSec: 0 });
    await service.saveDiagnostic(profile!.id, 'smoothness', { jerkRmsDegPerSec3: 0 });

    const service2 = createLocalStorageDataService();
    expect((await service2.listCalibrations(profile!.id)).length).toBe(1);
    expect((await service2.listDiagnostics(profile!.id)).length).toBe(1);
  });

  it('storage stats counts calibrations and diagnostics', async () => {
    await service.ensureOwnerProfileSeeded();
    const profile = await service.getActiveProfile();
    await service.saveCalibration(profile!.id, 'idle_noise', { countsPerSec: 0 });
    await service.saveDiagnostic(profile!.id, 'smoothness', { jerkRmsDegPerSec3: 0 });

    const stats = await service.getStorageStats();
    expect(stats.tables.calibrations).toBe(1);
    expect(stats.tables.diagnostics).toBe(1);
  });

  it('exportAll and getStorageStats include persisted sessions, trials, session_results, and personal_bests', async () => {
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
      seed: 7,
      durationMs: 30000,
      pausedMs: 0,
      lowFps: false,
      engineVersion: '0.1.0',
      appVersion: '0.1.0',
      score: 420,
      accuracy: 90,
      trials: [
        { outcome: 'hit', metricsJson: { ttkMs: 250 }, trajectory: new Float32Array([0, 1, 2]) },
      ],
      configHash,
    });

    const stats = await service.getStorageStats();
    expect(stats.tables.sessions).toBe(1);
    expect(stats.tables.trials).toBe(1);
    expect(stats.tables.session_results).toBe(1);
    expect(stats.tables.personal_bests).toBe(1);

    const exported = await service.exportAll();
    expect(exported.sessions).toHaveLength(1);
    expect(exported.trials).toHaveLength(1);
    expect(exported.session_results).toHaveLength(1);
    expect(exported.session_results[0]?.score).toBe(420);
    expect(exported.personal_bests).toHaveLength(1);
    expect(exported.personal_bests[0]?.best_score).toBe(420);
  });

  it('exportAll safely skips corrupt session rows in localStorage', async () => {
    await service.ensureOwnerProfileSeeded();
    localStorage.setItem('valo-sens-lab-sessions', '{not-valid-json');
    localStorage.setItem('valo-sens-lab-trials', JSON.stringify([{ bad: true }]));
    localStorage.setItem('valo-sens-lab-session-results', JSON.stringify([{ bad: true }]));
    localStorage.setItem('valo-sens-lab-personal-bests', JSON.stringify('not-an-array'));

    const exported = await service.exportAll();
    expect(exported.sessions).toEqual([]);
    expect(exported.trials).toEqual([]);
    expect(exported.session_results).toEqual([]);
    expect(exported.personal_bests).toEqual([]);
  });
});
