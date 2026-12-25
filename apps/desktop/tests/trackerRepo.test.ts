import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { NodeSqliteExecutor } from './helpers/nodeSqliteExecutor';
import { createProfilesRepo, createTrackerRepo } from '../src/data/repositories';

const MIGRATION_001 = readFileSync(
  path.resolve(process.cwd(), 'apps/desktop/src-tauri/migrations/001_initial.sql'),
  'utf8'
);
const MIGRATION_002 = readFileSync(
  path.resolve(process.cwd(), 'apps/desktop/src-tauri/migrations/002_stage2_tracker.sql'),
  'utf8'
);

async function freshDb() {
  return NodeSqliteExecutor.inMemory(`${MIGRATION_001}\n${MIGRATION_002}`);
}

describe('trackerRepo (Stage 2 migration 002)', () => {
  let executor: NodeSqliteExecutor;
  let profileId: number;

  beforeEach(async () => {
    executor = await freshDb();
    const { profile } = await createProfilesRepo(executor).ensureOwnerProfileSeeded();
    profileId = profile.id;
  });

  afterEach(async () => {
    await executor.destroy();
  });

  it('upserts matches and stats idempotently without duplicates', async () => {
    const tracker = createTrackerRepo(executor);

    const first = await tracker.upsertMatch({
      profileId,
      matchId: 'mock-match-001',
      source: 'mock',
      queue: 'competitive',
      mapName: 'Ascent',
      startedAt: '2026-12-20T18:00:00Z',
      durationMs: 2100000,
      completed: true,
      result: 'win',
      roundsWon: 13,
      roundsLost: 9,
      raw: { sample: true },
      playerStats: {
        agent: 'Phoenix',
        kills: 20,
        deaths: 14,
        assists: 6,
        headshots: null,
        totalHits: null,
        damageDealt: 3100,
        score: 5200,
        rankTier: 'Gold 2',
        rankRr: 48,
      },
    });
    expect(first.match.is_mock).toBe(true);
    expect(first.stats?.agent).toBe('Phoenix');
    expect(first.stats?.headshots).toBeNull();

    // Re-sync same match_id with updated kills -> updates in place, count stays 1.
    const second = await tracker.upsertMatch({
      profileId,
      matchId: 'mock-match-001',
      source: 'mock',
      queue: 'competitive',
      mapName: 'Ascent',
      startedAt: '2026-12-20T18:00:00Z',
      result: 'win',
      roundsWon: 13,
      roundsLost: 9,
      playerStats: { agent: 'Phoenix', kills: 22, deaths: 14, assists: 6, score: 5600 },
    });
    expect(second.match.id).toBe(first.match.id);
    expect(second.stats?.kills).toBe(22);

    const fetched = await tracker.getMatchByMatchId(profileId, 'mock', 'mock-match-001');
    expect(fetched?.stats?.kills).toBe(22);
    const list = await tracker.listMatches({ profileId, source: 'mock' });
    expect(list.total).toBe(1);
  });

  it('supports filtering, sorting, date range, and pagination', async () => {
    const tracker = createTrackerRepo(executor);
    await tracker.upsertMatch({
      profileId,
      matchId: 'm1',
      source: 'mock',
      mapName: 'Ascent',
      result: 'win',
      startedAt: '2026-12-10T10:00:00Z',
      playerStats: { agent: 'Phoenix', kills: 15, deaths: 12, score: 3800 },
    });
    await tracker.upsertMatch({
      profileId,
      matchId: 'm2',
      source: 'mock',
      mapName: 'Haven',
      result: 'loss',
      startedAt: '2026-12-15T10:00:00Z',
      playerStats: { agent: 'Jett', kills: 24, deaths: 18, score: 6100 },
    });
    await tracker.upsertMatch({
      profileId,
      matchId: 'm3',
      source: 'mock',
      mapName: 'Ascent',
      result: 'win',
      startedAt: '2026-12-20T10:00:00Z',
      playerStats: { agent: 'Phoenix', kills: 19, deaths: 10, score: 5000 },
    });

    const filtered = await tracker.listMatches({
      profileId,
      mapName: 'Ascent',
      agent: 'Phoenix',
      result: 'win',
      dateFrom: '2026-12-12T00:00:00Z',
    });
    expect(filtered.total).toBe(1);
    expect(filtered.items[0]?.match.match_id).toBe('m3');

    const sorted = await tracker.listMatches({
      profileId,
      sortBy: 'kills',
      sortDir: 'desc',
      limit: 2,
      offset: 0,
    });
    expect(sorted.total).toBe(3);
    expect(sorted.items.map(i => i.match.match_id)).toEqual(['m2', 'm3']);

    const page2 = await tracker.listMatches({
      profileId,
      sortBy: 'kills',
      sortDir: 'desc',
      limit: 2,
      offset: 2,
    });
    expect(page2.items.map(i => i.match.match_id)).toEqual(['m1']);
  });

  it('enforces mock vs official consistency CHECK constraint in SQLite', async () => {
    await expect(
      executor.execute(
        `INSERT INTO synced_matches (profile_id, match_id, source, is_mock, started_at)
         VALUES ($1, 'bad-1', 'mock', 0, '2026-12-20T00:00:00Z')`,
        [profileId]
      )
    ).rejects.toThrow();
    await expect(
      executor.execute(
        `INSERT INTO synced_matches (profile_id, match_id, source, is_mock, started_at)
         VALUES ($1, 'bad-2', 'riot_official', 1, '2026-12-20T00:00:00Z')`,
        [profileId]
      )
    ).rejects.toThrow();
  });

  it('persists sync_state, cached_content, local_metric_snapshots (with null unavailable), and clears cleanly', async () => {
    const tracker = createTrackerRepo(executor);

    const state = await tracker.setSyncState({
      profileId,
      source: 'mock',
      status: 'Up to date',
      lastSyncAt: '2026-12-25T10:00:00Z',
      lastMatchId: 'm3',
      cursor: { page: 1 },
    });
    expect(state.is_mock).toBe(true);
    expect(state.status).toBe('Up to date');
    expect((await tracker.getSyncState(profileId, 'mock'))?.last_match_id).toBe('m3');

    await tracker.setCachedContent({
      cacheKey: 'mock:content:v1',
      source: 'mock',
      payload: { agents: ['Phoenix', 'Jett'], sample: true },
      expiresAt: '2026-12-26T00:00:00Z',
    });
    const content = await tracker.getCachedContent('mock:content:v1');
    expect(content?.is_mock).toBe(true);
    expect(content?.payload).toEqual({ agents: ['Phoenix', 'Jett'], sample: true });

    await tracker.saveMetricSnapshot({
      profileId,
      source: 'mock',
      snapshotDate: '2026-12-25T10:00:00Z',
      metricId: 'headshot_pct',
      availabilityState: 'UNAVAILABLE',
      value: null,
      sampleSize: 0,
      unit: '%',
      version: '1.0.0',
    });
    await tracker.saveMetricSnapshot({
      profileId,
      source: 'mock',
      snapshotDate: '2026-12-25T10:01:00Z',
      metricId: 'kd_ratio',
      availabilityState: 'DERIVED',
      value: 1.45,
      sampleSize: 3,
      version: '1.0.0',
    });
    const snapshots = await tracker.listMetricSnapshots(profileId, { source: 'mock' });
    expect(snapshots).toHaveLength(2);
    expect(snapshots[0]?.metric_id).toBe('kd_ratio');
    expect(snapshots[1]?.value).toBeNull();
    expect(snapshots[1]?.availability_state).toBe('UNAVAILABLE');

    await tracker.upsertMatch({
      profileId,
      matchId: 'm-clear',
      source: 'mock',
      startedAt: '2026-12-20T00:00:00Z',
      playerStats: { agent: 'Sova', kills: 10, deaths: 10 },
    });

    const cleared = await tracker.clearTrackerData(profileId, 'mock');
    expect(cleared.deleted).toBeGreaterThanOrEqual(4);
    expect((await tracker.listMatches({ profileId, source: 'mock' })).total).toBe(0);
    expect(await tracker.getSyncState(profileId, 'mock')).toBeNull();
    expect(await tracker.getCachedContent('mock:content:v1')).toBeNull();
    expect(await tracker.listMetricSnapshots(profileId, { source: 'mock' })).toHaveLength(0);
  });

  it('cascades deletes when the owning profile is deleted', async () => {
    const tracker = createTrackerRepo(executor);
    await tracker.upsertMatch({
      profileId,
      matchId: 'm-cascade',
      source: 'mock',
      startedAt: '2026-12-20T00:00:00Z',
      playerStats: { agent: 'Phoenix', kills: 10, deaths: 5 },
    });
    await tracker.setSyncState({ profileId, source: 'mock', status: 'Connected' });

    await createProfilesRepo(executor).delete(profileId);
    expect((await tracker.listMatches({ profileId })).total).toBe(0);
    expect(await tracker.getSyncState(profileId, 'mock')).toBeNull();
  });
});
