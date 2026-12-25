import * as v from 'valibot';
import { nowIso, type SqlExecutor } from '../db';
import {
  CachedContentRecordSchema,
  LocalMetricSnapshotRecordSchema,
  SyncStateRecordSchema,
  parseTrackerJson,
  rowToMatchStats,
  rowToSyncedMatch,
  type CachedContentRecord,
  type ListMatchesQuery,
  type LocalMetricSnapshotRecord,
  type MatchPlayerStatsRecord,
  type SyncStateRecord,
  type SyncStatus,
  type SyncedMatchWithStats,
  type TrackerAvailabilityState,
  type TrackerSource,
  type UpsertMatchInput,
} from './trackerSchemas';

export type {
  CachedContentRecord,
  ListMatchesQuery,
  LocalMetricSnapshotRecord,
  MatchPlayerStatsRecord,
  MatchResult,
  SyncStateRecord,
  SyncStatus,
  SyncedMatchRecord,
  SyncedMatchWithStats,
  TrackerAvailabilityState,
  TrackerSource,
  UpsertMatchInput,
} from './trackerSchemas';

export function createTrackerRepo(db: SqlExecutor) {
  async function upsertMatch(input: UpsertMatchInput): Promise<SyncedMatchWithStats> {
    const isMockInt = input.source === 'mock' ? 1 : 0;
    const syncedAt = nowIso();
    return db.transaction(async tx => {
      const matchRows = await tx.select<Record<string, unknown>>(
        `INSERT INTO synced_matches
           (profile_id, match_id, source, is_mock, queue, map_name, started_at, duration_ms, completed, result, rounds_won, rounds_lost, raw_json, synced_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         ON CONFLICT(profile_id, source, match_id) DO UPDATE SET
           queue = excluded.queue,
           map_name = excluded.map_name,
           started_at = excluded.started_at,
           duration_ms = excluded.duration_ms,
           completed = excluded.completed,
           result = excluded.result,
           rounds_won = excluded.rounds_won,
           rounds_lost = excluded.rounds_lost,
           raw_json = excluded.raw_json,
           synced_at = excluded.synced_at
         RETURNING *`,
        [
          input.profileId,
          input.matchId,
          input.source,
          isMockInt,
          input.queue ?? null,
          input.mapName ?? null,
          input.startedAt,
          input.durationMs ?? null,
          (input.completed ?? true) ? 1 : 0,
          input.result ?? null,
          input.roundsWon ?? null,
          input.roundsLost ?? null,
          input.raw !== undefined ? JSON.stringify(input.raw) : null,
          syncedAt,
        ]
      );
      const match = rowToSyncedMatch(matchRows[0]!);
      let stats: MatchPlayerStatsRecord | null = null;
      if (input.playerStats) {
        const ps = input.playerStats;
        const statsRows = await tx.select<Record<string, unknown>>(
          `INSERT INTO match_player_stats
             (synced_match_id, profile_id, match_id, source, is_mock, agent, kills, deaths, assists, headshots, total_hits, damage_dealt, score, rank_tier, rank_rr, stats_json)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
           ON CONFLICT(synced_match_id, profile_id) DO UPDATE SET
             agent = excluded.agent,
             kills = excluded.kills,
             deaths = excluded.deaths,
             assists = excluded.assists,
             headshots = excluded.headshots,
             total_hits = excluded.total_hits,
             damage_dealt = excluded.damage_dealt,
             score = excluded.score,
             rank_tier = excluded.rank_tier,
             rank_rr = excluded.rank_rr,
             stats_json = excluded.stats_json
           RETURNING *`,
          [
            match.id,
            input.profileId,
            input.matchId,
            input.source,
            isMockInt,
            ps.agent ?? null,
            ps.kills ?? null,
            ps.deaths ?? null,
            ps.assists ?? null,
            ps.headshots ?? null,
            ps.totalHits ?? null,
            ps.damageDealt ?? null,
            ps.score ?? null,
            ps.rankTier ?? null,
            ps.rankRr ?? null,
            ps.stats !== undefined ? JSON.stringify(ps.stats) : null,
          ]
        );
        stats = rowToMatchStats(statsRows[0]!);
      }
      return { match, stats };
    });
  }

  async function getMatchByMatchId(
    profileId: number,
    source: TrackerSource,
    matchId: string
  ): Promise<SyncedMatchWithStats | null> {
    const matchRows = await db.select<Record<string, unknown>>(
      'SELECT * FROM synced_matches WHERE profile_id = $1 AND source = $2 AND match_id = $3',
      [profileId, source, matchId]
    );
    if (!matchRows[0]) return null;
    const match = rowToSyncedMatch(matchRows[0]);
    const statsRows = await db.select<Record<string, unknown>>(
      'SELECT * FROM match_player_stats WHERE synced_match_id = $1 AND profile_id = $2',
      [match.id, profileId]
    );
    return { match, stats: statsRows[0] ? rowToMatchStats(statsRows[0]) : null };
  }

  async function listMatches(
    query: ListMatchesQuery
  ): Promise<{ items: SyncedMatchWithStats[]; total: number }> {
    const where: string[] = ['m.profile_id = $1'];
    const params: unknown[] = [query.profileId];
    let p = 2;
    for (const [col, val] of [
      ['m.source =', query.source],
      ['m.map_name =', query.mapName],
      ['s.agent =', query.agent],
      ['m.result =', query.result],
      ['m.queue =', query.queue],
      ['m.started_at >=', query.dateFrom],
      ['m.started_at <=', query.dateTo],
    ] as const) {
      if (val !== undefined) {
        where.push(`${col} $${p++}`);
        params.push(val);
      }
    }
    const whereSql = where.join(' AND ');
    const sortColumn =
      query.sortBy === 'kills'
        ? 's.kills'
        : query.sortBy === 'deaths'
          ? 's.deaths'
          : query.sortBy === 'score'
            ? 's.score'
            : 'm.started_at';
    const sortDir = query.sortDir === 'asc' ? 'ASC' : 'DESC';

    const countRows = await db.select<{ count: number }>(
      `SELECT COUNT(*) AS count
       FROM synced_matches m
       LEFT JOIN match_player_stats s ON s.synced_match_id = m.id AND s.profile_id = m.profile_id
       WHERE ${whereSql}`,
      params
    );
    const limit = Math.max(1, Math.min(200, query.limit ?? 25));
    const offset = Math.max(0, query.offset ?? 0);

    const rows = await db.select<Record<string, unknown>>(
      `SELECT m.*, s.id AS s_id, s.agent AS s_agent, s.kills AS s_kills, s.deaths AS s_deaths,
              s.assists AS s_assists, s.headshots AS s_headshots, s.total_hits AS s_total_hits,
              s.damage_dealt AS s_damage_dealt, s.score AS s_score, s.rank_tier AS s_rank_tier,
              s.rank_rr AS s_rank_rr, s.stats_json AS s_stats_json
       FROM synced_matches m
       LEFT JOIN match_player_stats s ON s.synced_match_id = m.id AND s.profile_id = m.profile_id
       WHERE ${whereSql}
       ORDER BY ${sortColumn} ${sortDir}, m.id DESC
       LIMIT $${p++} OFFSET $${p}`,
      [...params, limit, offset]
    );

    const items: SyncedMatchWithStats[] = rows.map(row => {
      const match = rowToSyncedMatch(row);
      const stats =
        row['s_id'] !== null && row['s_id'] !== undefined
          ? rowToMatchStats({
              id: row['s_id'],
              synced_match_id: match.id,
              profile_id: match.profile_id,
              match_id: match.match_id,
              source: match.source,
              is_mock: match.is_mock,
              agent: row['s_agent'],
              kills: row['s_kills'],
              deaths: row['s_deaths'],
              assists: row['s_assists'],
              headshots: row['s_headshots'],
              total_hits: row['s_total_hits'],
              damage_dealt: row['s_damage_dealt'],
              score: row['s_score'],
              rank_tier: row['s_rank_tier'],
              rank_rr: row['s_rank_rr'],
              stats_json: row['s_stats_json'],
            })
          : null;
      return { match, stats };
    });
    return { items, total: Number(countRows[0]?.count ?? 0) };
  }

  async function getSyncState(
    profileId: number,
    source: TrackerSource
  ): Promise<SyncStateRecord | null> {
    const rows = await db.select<Record<string, unknown>>(
      'SELECT * FROM sync_state WHERE profile_id = $1 AND source = $2',
      [profileId, source]
    );
    const row = rows[0];
    if (!row) return null;
    return v.parse(SyncStateRecordSchema, {
      profile_id: row['profile_id'],
      source: row['source'],
      is_mock: Boolean(row['is_mock']),
      status: row['status'],
      last_sync_at: row['last_sync_at'] ?? null,
      last_match_id: row['last_match_id'] ?? null,
      cursor: parseTrackerJson(row['cursor_json']),
      error_message: row['error_message'] ?? null,
      retry_after_at: row['retry_after_at'] ?? null,
      updated_at: row['updated_at'],
    });
  }

  async function setSyncState(input: {
    profileId: number;
    source: TrackerSource;
    status: SyncStatus;
    lastSyncAt?: string | null;
    lastMatchId?: string | null;
    cursor?: unknown;
    errorMessage?: string | null;
    retryAfterAt?: string | null;
  }): Promise<SyncStateRecord> {
    const isMockInt = input.source === 'mock' ? 1 : 0;
    const updatedAt = nowIso();
    await db.execute(
      `INSERT INTO sync_state
         (profile_id, source, is_mock, status, last_sync_at, last_match_id, cursor_json, error_message, retry_after_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT(profile_id, source) DO UPDATE SET
         status = excluded.status,
         last_sync_at = excluded.last_sync_at,
         last_match_id = excluded.last_match_id,
         cursor_json = excluded.cursor_json,
         error_message = excluded.error_message,
         retry_after_at = excluded.retry_after_at,
         updated_at = excluded.updated_at`,
      [
        input.profileId,
        input.source,
        isMockInt,
        input.status,
        input.lastSyncAt ?? null,
        input.lastMatchId ?? null,
        input.cursor !== undefined ? JSON.stringify(input.cursor) : null,
        input.errorMessage ?? null,
        input.retryAfterAt ?? null,
        updatedAt,
      ]
    );
    return (await getSyncState(input.profileId, input.source))!;
  }

  async function getCachedContent(cacheKey: string): Promise<CachedContentRecord | null> {
    const rows = await db.select<Record<string, unknown>>(
      'SELECT * FROM cached_content WHERE cache_key = $1',
      [cacheKey]
    );
    const row = rows[0];
    if (!row) return null;
    return v.parse(CachedContentRecordSchema, {
      cache_key: row['cache_key'],
      source: row['source'],
      is_mock: Boolean(row['is_mock']),
      payload: JSON.parse(String(row['payload_json'])),
      fetched_at: row['fetched_at'],
      expires_at: row['expires_at'] ?? null,
    });
  }

  async function setCachedContent(input: {
    cacheKey: string;
    source: TrackerSource;
    payload: unknown;
    expiresAt?: string | null;
  }): Promise<CachedContentRecord> {
    const isMockInt = input.source === 'mock' ? 1 : 0;
    const fetchedAt = nowIso();
    await db.execute(
      `INSERT INTO cached_content (cache_key, source, is_mock, payload_json, fetched_at, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT(cache_key) DO UPDATE SET
         source = excluded.source,
         is_mock = excluded.is_mock,
         payload_json = excluded.payload_json,
         fetched_at = excluded.fetched_at,
         expires_at = excluded.expires_at`,
      [
        input.cacheKey,
        input.source,
        isMockInt,
        JSON.stringify(input.payload),
        fetchedAt,
        input.expiresAt ?? null,
      ]
    );
    return (await getCachedContent(input.cacheKey))!;
  }

  async function saveMetricSnapshot(input: {
    profileId: number;
    source: TrackerSource;
    snapshotDate: string;
    metricId: string;
    availabilityState: TrackerAvailabilityState;
    value: number | null;
    sampleSize: number;
    unit?: string | null;
    version: string;
    meta?: unknown;
  }): Promise<LocalMetricSnapshotRecord> {
    const isMockInt = input.source === 'mock' ? 1 : 0;
    const rows = await db.select<Record<string, unknown>>(
      `INSERT INTO local_metric_snapshots
         (profile_id, source, is_mock, snapshot_date, metric_id, availability_state, value, sample_size, unit, version, meta_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        input.profileId,
        input.source,
        isMockInt,
        input.snapshotDate,
        input.metricId,
        input.availabilityState,
        input.value,
        input.sampleSize,
        input.unit ?? null,
        input.version,
        input.meta !== undefined ? JSON.stringify(input.meta) : null,
      ]
    );
    const row = rows[0]!;
    return v.parse(LocalMetricSnapshotRecordSchema, {
      id: row['id'],
      profile_id: row['profile_id'],
      source: row['source'],
      is_mock: Boolean(row['is_mock']),
      snapshot_date: row['snapshot_date'],
      metric_id: row['metric_id'],
      availability_state: row['availability_state'],
      value: row['value'] ?? null,
      sample_size: row['sample_size'],
      unit: row['unit'] ?? null,
      version: row['version'],
      meta: parseTrackerJson(row['meta_json']),
    });
  }

  async function listMetricSnapshots(
    profileId: number,
    options?: { source?: TrackerSource; metricId?: string; limit?: number }
  ): Promise<LocalMetricSnapshotRecord[]> {
    const where: string[] = ['profile_id = $1'];
    const params: unknown[] = [profileId];
    let p = 2;
    if (options?.source) {
      where.push(`source = $${p++}`);
      params.push(options.source);
    }
    if (options?.metricId) {
      where.push(`metric_id = $${p++}`);
      params.push(options.metricId);
    }
    const limit = Math.max(1, Math.min(500, options?.limit ?? 100));
    const rows = await db.select<Record<string, unknown>>(
      `SELECT * FROM local_metric_snapshots WHERE ${where.join(' AND ')} ORDER BY snapshot_date DESC, id DESC LIMIT $${p}`,
      [...params, limit]
    );
    return rows.map(row =>
      v.parse(LocalMetricSnapshotRecordSchema, {
        id: row['id'],
        profile_id: row['profile_id'],
        source: row['source'],
        is_mock: Boolean(row['is_mock']),
        snapshot_date: row['snapshot_date'],
        metric_id: row['metric_id'],
        availability_state: row['availability_state'],
        value: row['value'] ?? null,
        sample_size: row['sample_size'],
        unit: row['unit'] ?? null,
        version: row['version'],
        meta: parseTrackerJson(row['meta_json']),
      })
    );
  }

  async function clearTrackerData(
    profileId: number,
    source?: TrackerSource
  ): Promise<{ deleted: number }> {
    return db.transaction(async tx => {
      let deleted = 0;
      const where = source ? 'profile_id = $1 AND source = $2' : 'profile_id = $1';
      const params = source ? [profileId, source] : [profileId];
      for (const table of [
        'match_player_stats',
        'synced_matches',
        'sync_state',
        'local_metric_snapshots',
      ]) {
        const res = await tx.execute(`DELETE FROM ${table} WHERE ${where}`, params);
        deleted += res.rowsAffected;
      }
      if (source) {
        const res = await tx.execute('DELETE FROM cached_content WHERE source = $1', [source]);
        deleted += res.rowsAffected;
      }
      return { deleted };
    });
  }

  return {
    upsertMatch,
    getMatchByMatchId,
    listMatches,
    getSyncState,
    setSyncState,
    getCachedContent,
    setCachedContent,
    saveMetricSnapshot,
    listMetricSnapshots,
    clearTrackerData,
  };
}
