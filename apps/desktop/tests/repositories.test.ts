import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as v from 'valibot';
import { NodeSqliteExecutor } from './helpers/nodeSqliteExecutor';
import {
  createProfilesRepo,
  createSettingsRepo,
  createSessionsRepo,
  createMaintenanceRepo,
  createPersonalBestsRepo,
  createSensRunsRepo,
} from '../src/data/repositories';
import { parseExportBundle, computedProfileFields } from '../src/data/schemas';
import { encodeTrajectoryBlob, decodeTrajectoryBlob } from '../src/data/repositories/sessionsRepo';

const MIGRATION_SQL = readFileSync(
  path.resolve(process.cwd(), 'apps/desktop/src-tauri/migrations/001_initial.sql'),
  'utf8'
);

async function freshDb() {
  return NodeSqliteExecutor.inMemory(MIGRATION_SQL);
}

describe('repositories (node:sqlite)', () => {
  let executor: NodeSqliteExecutor;

  beforeEach(async () => {
    executor = await freshDb();
  });

  afterEach(async () => {
    await executor.destroy();
  });

  describe('owner profile seeding', () => {
    it('seeds the owner profile idempotently with Section 1.1 values', async () => {
      const profiles = createProfilesRepo(executor);

      const first = await profiles.ensureOwnerProfileSeeded();
      expect(first.seeded).toBe(true);
      expect(first.profile).toMatchObject({
        name: 'Owner',
        game: 'VALORANT',
        dpi: 800,
        sens: 0.17,
        count_scale: 1.0,
        mousepad: 'Extra Large',
        agent: 'Phoenix',
        playstyle: 'Aggressive, entry-fragging',
        weaknesses: ['Shaky crosshair', 'Close-range flicks'],
        hfov_deg: 103,
        is_active: true,
      });
      expect(first.profile.id).toBeDefined();

      const second = await profiles.ensureOwnerProfileSeeded();
      expect(second.seeded).toBe(false);
      expect(second.profile.id).toBe(first.profile.id);

      const all = await profiles.list();
      expect(all).toHaveLength(1);
    });

    it('seeds default candidate sensitivities and owner goal in app_settings', async () => {
      const profiles = createProfilesRepo(executor);

      await profiles.ensureOwnerProfileSeeded();

      const raw = await executor.select<{ value_json: string }>(
        'SELECT value_json FROM app_settings WHERE key = $1',
        ['sens_lab.candidates']
      );
      expect(JSON.parse(raw[0].value_json)).toEqual([
        0.14, 0.15, 0.16, 0.17, 0.18, 0.19, 0.2, 0.21,
      ]);

      const goalRaw = await executor.select<{ value_json: string }>(
        'SELECT value_json FROM app_settings WHERE key = $1',
        ['owner.goal']
      );
      expect(JSON.parse(goalRaw[0].value_json)).toContain('Stable micro-adjustments');
    });
  });

  describe('profilesRepo', () => {
    it('CRUD + setActive transaction', async () => {
      const profiles = createProfilesRepo(executor);

      const a = await profiles.create({
        name: 'A',
        dpi: 800,
        sens: 0.15,
        count_scale: 1.0,
        mousepad: 'Large',
        agent: 'Jett',
        playstyle: 'Entry',
        weaknesses: ['Shaky crosshair'],
        hfov_deg: 103,
        is_active: false,
      });
      const b = await profiles.create({
        name: 'B',
        dpi: 400,
        sens: 2.0,
        is_active: false,
      });

      expect(await profiles.list()).toHaveLength(2);

      const activated = await profiles.setActive(b.id);
      expect(activated.id).toBe(b.id);
      expect(activated.is_active).toBe(true);
      const aAfter = await profiles.getById(a.id);
      expect(aAfter!.is_active).toBe(false);

      const active = await profiles.getActive();
      expect(active?.id).toBe(b.id);

      const updated = await profiles.update(a.id, { sens: 0.18, name: 'A2' });
      expect(updated.sens).toBe(0.18);
      expect(updated.name).toBe('A2');

      await profiles.delete(a.id);
      expect(await profiles.list()).toHaveLength(1);
      expect(await profiles.getById(a.id)).toBeNull();
    });

    it('eDPI is computed, never stored', async () => {
      const profiles = createProfilesRepo(executor);
      const profile = await profiles.create({
        name: 'Owner',
        dpi: 800,
        sens: 0.17,
        count_scale: 1.0,
        hfov_deg: 103,
      });

      expect(computedProfileFields(profile).eDPI).toBe(136);
      expect(computedProfileFields(profile).cmPer360).toBeCloseTo(96.05, 2);

      // Confirm no eDPI column exists in the profiles table.
      const columns = await executor.select<{ name: string }>(
        `SELECT name FROM pragma_table_info('profiles')`
      );
      expect(columns.map(c => c.name)).not.toContain('edpi');
      expect(columns.map(c => c.name)).not.toContain('eDPI');
    });
  });

  describe('settingsRepo', () => {
    it('get/set/getAll/delete with valibot validation', async () => {
      const settings = createSettingsRepo(executor);

      expect(await settings.get('missing', v.string())).toBeNull();

      await settings.set('theme', 'dark');
      await settings.set('volume', 0.7);
      await settings.set('theme', 'light'); // update

      const theme = await settings.get('theme', v.string());
      expect(theme).toBe('light');

      const all = await settings.getAll();
      expect(all.map(row => row.key).sort()).toEqual(['theme', 'volume']);

      await settings.delete('volume');
      expect(await settings.getAll()).toHaveLength(1);
    });
  });

  describe('foreign key enforcement', () => {
    it('rejects a child row with an invalid profile_id', async () => {
      await expect(
        executor.execute(
          'INSERT INTO calibrations (profile_id, kind, result_json, created_at) VALUES ($1, $2, $3, $4)',
          [99999, 'dpi_check', '{}', '2026-01-01T00:00:00Z']
        )
      ).rejects.toThrow();
    });

    it('cascades deletes when a profile is removed', async () => {
      const profiles = createProfilesRepo(executor);
      await profiles.ensureOwnerProfileSeeded();
      const [owner] = [(await profiles.list())[0]];

      await executor.execute(
        'INSERT INTO sessions (profile_id, kind, mode, sens_used, hfov_deg, input_mode, refresh_hz, seed, started_at, duration_ms, paused_ms, low_fps, engine_version, app_version) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)',
        [
          owner!.id,
          'training',
          'flick',
          0.17,
          103,
          'unadjusted',
          240,
          1,
          '2026-01-01T00:00:00Z',
          1000,
          0,
          0,
          'v1',
          'v1',
        ]
      );

      await profiles.delete(owner!.id);
      const sessions = await executor.select<{ id: number }>('SELECT id FROM sessions');
      expect(sessions).toHaveLength(0);
    });
  });

  describe('sessionsRepo', () => {
    it('transactional save + Float32Array trajectory round-trip', async () => {
      const sessions = createSessionsRepo(executor);
      const profiles = createProfilesRepo(executor);
      await profiles.ensureOwnerProfileSeeded();
      const ownerId = (await profiles.getActive())!.id;
      const trajectory = new Float32Array([0, 10.5, -2.0, 16, 11.0, -1.5, 32, 11.5, -1.0]);

      const created = await sessions.createSessionWithResultAndTrials({
        profileId: ownerId,
        kind: 'training',
        mode: 'flick',
        sensUsed: 0.17,
        hfovDeg: 103,
        inputMode: 'unadjusted',
        refreshHz: 240,
        seed: 42,
        startedAt: '2026-01-01T00:00:00Z',
        durationMs: 1000,
        engineVersion: 'v1',
        appVersion: 'v1',
        result: { score: 85, accuracy: 0.9 },
        trials: [
          { idx: 0, outcome: 'hit', metricsJson: { ea: 0.2 }, trajectoryBlob: trajectory },
          { idx: 1, outcome: 'miss', metricsJson: null, trajectoryBlob: null },
        ],
      });

      expect(created.session.id).toBeDefined();
      expect(created.session.profile_id).toBe(ownerId);
      expect(created.result.score).toBe(85);

      const details = await sessions.getWithDetails(created.session.id);
      expect(details).not.toBeNull();
      expect(details!.trials).toHaveLength(2);

      const stored = details!.trials[0];
      expect(stored.trajectory).not.toBeNull();
      const roundTrip = decodeTrajectoryBlob(
        encodeTrajectoryBlob(stored.trajectory as Float32Array)
      );
      expect(Array.from(roundTrip)).toEqual(Array.from(trajectory));
      expect(details!.trials[1].trajectory).toBeNull();
    });

    it('listByProfile supports limit and offset', async () => {
      const sessions = createSessionsRepo(executor);
      // profile 1 does not exist; sessions require a valid profile FK. Seed owner first.
      const profiles = createProfilesRepo(executor);
      await profiles.ensureOwnerProfileSeeded();
      const ownerId = (await profiles.getActive())!.id;

      for (let i = 0; i < 5; i += 1) {
        await sessions.createSessionWithResultAndTrials({
          profileId: ownerId,
          kind: 'training',
          mode: 'flick',
          sensUsed: 0.17,
          hfovDeg: 103,
          inputMode: 'unadjusted',
          refreshHz: 240,
          seed: i,
          startedAt: `2026-01-01T00:00:0${i}Z`,
          durationMs: 1000,
          engineVersion: 'v1',
          appVersion: 'v1',
          result: { score: i, accuracy: 0.5 },
          trials: [],
        });
      }

      const firstPage = await sessions.listByProfile(ownerId, 2, 0);
      expect(firstPage).toHaveLength(2);
      const secondPage = await sessions.listByProfile(ownerId, 2, 2);
      expect(secondPage).toHaveLength(2);
      expect(firstPage[0].id).not.toBe(secondPage[0].id);
    });
  });

  describe('transaction rollback on failure', () => {
    it('persists zero partial rows when a transaction throws mid-way', async () => {
      const profiles = createProfilesRepo(executor);

      await expect(
        executor.transaction(async tx => {
          await tx.execute(
            'INSERT INTO profiles (name, game, dpi, sens, count_scale, hfov_deg, is_active, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
            [
              'Temp',
              'VALORANT',
              800,
              0.17,
              1.0,
              103,
              0,
              '2026-01-01T00:00:00Z',
              '2026-01-01T00:00:00Z',
            ]
          );
          throw new Error('injected failure');
        })
      ).rejects.toThrow('injected failure');

      expect(await profiles.list()).toHaveLength(0);
    });
  });

  describe('personalBestsRepo', () => {
    it('upsert keeps the best score', async () => {
      const personalBests = createPersonalBestsRepo(executor);
      const profiles = createProfilesRepo(executor);
      await profiles.ensureOwnerProfileSeeded();
      const profileId = (await profiles.getActive())!.id;

      await personalBests.upsert({
        profileId,
        mode: 'gridshot',
        configHash: 'abc',
        bestScore: 50,
        sessionId: null,
      });
      await personalBests.upsert({
        profileId,
        mode: 'gridshot',
        configHash: 'abc',
        bestScore: 80,
        sessionId: null,
      });

      const stored = await personalBests.get({ profileId, mode: 'gridshot', configHash: 'abc' });
      expect(stored).not.toBeNull();
      expect(stored!.best_score).toBe(80);

      // Lower score must not overwrite.
      await personalBests.upsert({
        profileId,
        mode: 'gridshot',
        configHash: 'abc',
        bestScore: 60,
        sessionId: null,
      });
      expect(
        (await personalBests.get({ profileId, mode: 'gridshot', configHash: 'abc' }))!.best_score
      ).toBe(80);
    });
  });

  describe('sensRunsRepo', () => {
    it('CRUD', async () => {
      const sensRuns = createSensRunsRepo(executor);
      const profiles = createProfilesRepo(executor);
      await profiles.ensureOwnerProfileSeeded();
      const profileId = (await profiles.getActive())!.id;

      const created = await sensRuns.create({
        profileId,
        preset: 'Quick',
        candidates: [0.16, 0.17, 0.18],
        blind: true,
        rounds: 2,
        status: 'planning',
      });
      expect(created.id).toBeDefined();
      expect(created.candidates).toEqual([0.16, 0.17, 0.18]);
      expect(created.blind).toBe(true);

      const fetched = await sensRuns.getById(created.id);
      expect(fetched!.status).toBe('planning');

      const updated = await sensRuns.update(created.id, { status: 'completed' });
      expect(updated.status).toBe('completed');

      const list = await sensRuns.listByProfile(profileId);
      expect(list).toHaveLength(1);

      await sensRuns.delete(created.id);
      expect(await sensRuns.listByProfile(profileId)).toHaveLength(0);
    });
  });

  describe('maintenanceRepo', () => {
    it('exportAll validates against ExportBundleV1 and base64-encodes trajectories', async () => {
      const maintenance = createMaintenanceRepo(executor);
      const profiles = createProfilesRepo(executor);
      await profiles.ensureOwnerProfileSeeded();

      const bundle = await maintenance.exportAll();
      const validated = parseExportBundle(bundle);
      expect(validated.version).toBe('1');
      expect(validated.profiles).toHaveLength(1);
      expect(validated.profiles[0].name).toBe('Owner');

      const json = JSON.stringify(bundle);
      const roundTrip = parseExportBundle(JSON.parse(json));
      expect(roundTrip).toEqual(bundle);
    });

    it('clearCachedTrajectories keeps sens_block blobs and clears training blobs', async () => {
      const maintenance = createMaintenanceRepo(executor);
      const profiles = createProfilesRepo(executor);
      await profiles.ensureOwnerProfileSeeded();
      const ownerId = (await profiles.getActive())!.id;

      const insertSession = (kind: string, mode: string) => {
        return executor
          .select<{ id: number }>(
            `INSERT INTO sessions (profile_id, kind, mode, sens_used, hfov_deg, input_mode, refresh_hz, seed, started_at, duration_ms, paused_ms, low_fps, engine_version, app_version)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
           RETURNING id`,
            [
              ownerId,
              kind,
              mode,
              0.17,
              103,
              'unadjusted',
              240,
              1,
              '2026-01-01T00:00:00Z',
              1000,
              0,
              0,
              'v1',
              'v1',
            ]
          )
          .then(rows => rows[0].id);
      };

      const trainingSessionId = await insertSession('training', 'flick');
      const sensBlockSessionId = await insertSession('sens_block', 'flick');
      const stabilitySessionId = await insertSession('training', 'crosshair-stability');

      const blob = encodeTrajectoryBlob(new Float32Array([0, 1, 2]));
      for (const sessionId of [trainingSessionId, sensBlockSessionId, stabilitySessionId]) {
        await executor.execute(
          'INSERT INTO trials (session_id, idx, outcome, trajectory_blob) VALUES ($1, $2, $3, $4)',
          [sessionId, 0, 'hit', blob]
        );
      }

      const before = await executor.select<{ trajectory_blob: Uint8Array | null }>(
        'SELECT trajectory_blob FROM trials ORDER BY session_id'
      );
      expect(before.every(r => r.trajectory_blob !== null)).toBe(true);

      await maintenance.clearCachedTrajectories();

      const after = await executor.select<{
        session_id: number;
        trajectory_blob: Uint8Array | null;
      }>('SELECT session_id, trajectory_blob FROM trials ORDER BY session_id');
      const bySession = Object.fromEntries(after.map(r => [r.session_id, r.trajectory_blob]));
      expect(bySession[trainingSessionId]).toBeNull(); // cleared
      expect(bySession[sensBlockSessionId]).not.toBeNull(); // kept
      expect(bySession[stabilitySessionId]).not.toBeNull(); // kept
    });

    it('deleteAll clears every table', async () => {
      const maintenance = createMaintenanceRepo(executor);
      const profiles = createProfilesRepo(executor);
      await profiles.ensureOwnerProfileSeeded();

      // Add a row to several tables.
      await executor.execute(
        'INSERT INTO calibrations (profile_id, kind, result_json, created_at) VALUES ($1, $2, $3, $4)',
        [1, 'k', '{}', '2026-01-01T00:00:00Z']
      );
      await executor.execute('INSERT INTO app_settings (key, value_json) VALUES ($1, $2)', [
        'k',
        '{}',
      ]);

      const result = await maintenance.deleteAll();
      expect(result.deleted).toBeGreaterThan(0);

      const tables = [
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
      for (const table of tables) {
        const rows = await executor.select<{ count: number }>(
          `SELECT COUNT(*) AS count FROM ${table}`
        );
        expect(rows[0].count).toBe(0);
      }
    });

    it('getStorageStats returns real row counts and trajectory bytes', async () => {
      const maintenance = createMaintenanceRepo(executor);
      await profilesSeed(executor);

      const stats = await maintenance.getStorageStats();
      expect(typeof stats.tables.profiles).toBe('number');
      expect(stats.tables.profiles).toBeGreaterThanOrEqual(1);
      expect(typeof stats.trajectoryBytes).toBe('number');
      expect(typeof stats.databaseBytes).toBe('number');
      expect(stats.databaseBytes).toBeGreaterThanOrEqual(0);
    });
  });
});

async function profilesSeed(executor: NodeSqliteExecutor) {
  const profiles = createProfilesRepo(executor);
  await profiles.ensureOwnerProfileSeeded();
}
