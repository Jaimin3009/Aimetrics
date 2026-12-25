import * as v from 'valibot';
import type { BaseSchema, BaseIssue, InferOutput } from 'valibot';

function int(): BaseSchema<number, number, BaseIssue<unknown>> {
  return v.integer() as unknown as BaseSchema<number, number, BaseIssue<unknown>>;
}
function num(): BaseSchema<number, number, BaseIssue<unknown>> {
  return v.number() as unknown as BaseSchema<number, number, BaseIssue<unknown>>;
}
function bool(): BaseSchema<boolean, boolean, BaseIssue<unknown>> {
  return v.boolean() as unknown as BaseSchema<boolean, boolean, BaseIssue<unknown>>;
}
function str(): BaseSchema<string, string, BaseIssue<unknown>> {
  return v.pipe(v.string(), v.minLength(1)) as unknown as BaseSchema<
    string,
    string,
    BaseIssue<unknown>
  >;
}
function lit<T extends string>(value: T): BaseSchema<T, T, BaseIssue<unknown>> {
  return v.literal(value) as unknown as BaseSchema<T, T, BaseIssue<unknown>>;
}

export const TrackerSourceSchema = v.union([lit('mock'), lit('riot_official')]);
export type TrackerSource = InferOutput<typeof TrackerSourceSchema>;

export const SyncStatusSchema = v.union([
  lit('Connected'),
  lit('Syncing'),
  lit('Up to date'),
  lit('Rate limited'),
  lit('Auth expired'),
  lit('Disconnected'),
  lit('Unavailable'),
]);
export type SyncStatus = InferOutput<typeof SyncStatusSchema>;

export const AvailabilityStateSchema = v.union([
  lit('AVAILABLE'),
  lit('DERIVED'),
  lit('PARTIAL'),
  lit('UNAVAILABLE'),
  lit('NOT_AUTHORIZED'),
  lit('NOT_YET_SYNCED'),
]);
export type TrackerAvailabilityState = InferOutput<typeof AvailabilityStateSchema>;

export const MatchResultSchema = v.union([lit('win'), lit('loss'), lit('draw')]);
export type MatchResult = InferOutput<typeof MatchResultSchema>;

export const SyncedMatchRecordSchema = v.object({
  id: int(),
  profile_id: int(),
  match_id: str(),
  source: TrackerSourceSchema,
  is_mock: bool(),
  queue: v.nullable(v.string()),
  map_name: v.nullable(v.string()),
  started_at: str(),
  duration_ms: v.nullable(int()),
  completed: bool(),
  result: v.nullable(MatchResultSchema),
  rounds_won: v.nullable(int()),
  rounds_lost: v.nullable(int()),
  raw: v.optional(v.unknown()),
  synced_at: str(),
});
export type SyncedMatchRecord = InferOutput<typeof SyncedMatchRecordSchema>;

export const MatchPlayerStatsRecordSchema = v.object({
  id: int(),
  synced_match_id: int(),
  profile_id: int(),
  match_id: str(),
  source: TrackerSourceSchema,
  is_mock: bool(),
  agent: v.nullable(v.string()),
  kills: v.nullable(int()),
  deaths: v.nullable(int()),
  assists: v.nullable(int()),
  headshots: v.nullable(int()),
  total_hits: v.nullable(int()),
  damage_dealt: v.nullable(int()),
  score: v.nullable(int()),
  rank_tier: v.nullable(v.string()),
  rank_rr: v.nullable(int()),
  stats: v.optional(v.unknown()),
});
export type MatchPlayerStatsRecord = InferOutput<typeof MatchPlayerStatsRecordSchema>;

export const CachedContentRecordSchema = v.object({
  cache_key: str(),
  source: TrackerSourceSchema,
  is_mock: bool(),
  payload: v.unknown(),
  fetched_at: str(),
  expires_at: v.nullable(v.string()),
});
export type CachedContentRecord = InferOutput<typeof CachedContentRecordSchema>;

export const SyncStateRecordSchema = v.object({
  profile_id: int(),
  source: TrackerSourceSchema,
  is_mock: bool(),
  status: SyncStatusSchema,
  last_sync_at: v.nullable(v.string()),
  last_match_id: v.nullable(v.string()),
  cursor: v.optional(v.unknown()),
  error_message: v.nullable(v.string()),
  retry_after_at: v.nullable(v.string()),
  updated_at: str(),
});
export type SyncStateRecord = InferOutput<typeof SyncStateRecordSchema>;

export const LocalMetricSnapshotRecordSchema = v.object({
  id: int(),
  profile_id: int(),
  source: TrackerSourceSchema,
  is_mock: bool(),
  snapshot_date: str(),
  metric_id: str(),
  availability_state: AvailabilityStateSchema,
  value: v.nullable(num()),
  sample_size: int(),
  unit: v.nullable(v.string()),
  version: str(),
  meta: v.optional(v.unknown()),
});
export type LocalMetricSnapshotRecord = InferOutput<typeof LocalMetricSnapshotRecordSchema>;

export interface UpsertMatchInput {
  readonly profileId: number;
  readonly matchId: string;
  readonly source: TrackerSource;
  readonly queue?: string | null;
  readonly mapName?: string | null;
  readonly startedAt: string;
  readonly durationMs?: number | null;
  readonly completed?: boolean;
  readonly result?: MatchResult | null;
  readonly roundsWon?: number | null;
  readonly roundsLost?: number | null;
  readonly raw?: unknown;
  readonly playerStats?: {
    readonly agent?: string | null;
    readonly kills?: number | null;
    readonly deaths?: number | null;
    readonly assists?: number | null;
    readonly headshots?: number | null;
    readonly totalHits?: number | null;
    readonly damageDealt?: number | null;
    readonly score?: number | null;
    readonly rankTier?: string | null;
    readonly rankRr?: number | null;
    readonly stats?: unknown;
  };
}

export interface ListMatchesQuery {
  readonly profileId: number;
  readonly source?: TrackerSource;
  readonly mapName?: string;
  readonly agent?: string;
  readonly result?: MatchResult;
  readonly queue?: string;
  readonly dateFrom?: string;
  readonly dateTo?: string;
  readonly sortBy?: 'started_at' | 'kills' | 'deaths' | 'score';
  readonly sortDir?: 'asc' | 'desc';
  readonly limit?: number;
  readonly offset?: number;
}

export interface SyncedMatchWithStats {
  readonly match: SyncedMatchRecord;
  readonly stats: MatchPlayerStatsRecord | null;
}

export function parseTrackerJson(raw: unknown): unknown {
  return raw !== null && raw !== undefined ? JSON.parse(String(raw)) : undefined;
}

export function rowToSyncedMatch(row: Record<string, unknown>): SyncedMatchRecord {
  return v.parse(SyncedMatchRecordSchema, {
    id: row['id'],
    profile_id: row['profile_id'],
    match_id: row['match_id'],
    source: row['source'],
    is_mock: Boolean(row['is_mock']),
    queue: row['queue'] ?? null,
    map_name: row['map_name'] ?? null,
    started_at: row['started_at'],
    duration_ms: row['duration_ms'] ?? null,
    completed: Boolean(row['completed']),
    result: row['result'] ?? null,
    rounds_won: row['rounds_won'] ?? null,
    rounds_lost: row['rounds_lost'] ?? null,
    raw: parseTrackerJson(row['raw_json']),
    synced_at: row['synced_at'],
  });
}

export function rowToMatchStats(row: Record<string, unknown>): MatchPlayerStatsRecord {
  return v.parse(MatchPlayerStatsRecordSchema, {
    id: row['id'],
    synced_match_id: row['synced_match_id'],
    profile_id: row['profile_id'],
    match_id: row['match_id'],
    source: row['source'],
    is_mock: Boolean(row['is_mock']),
    agent: row['agent'] ?? null,
    kills: row['kills'] ?? null,
    deaths: row['deaths'] ?? null,
    assists: row['assists'] ?? null,
    headshots: row['headshots'] ?? null,
    total_hits: row['total_hits'] ?? null,
    damage_dealt: row['damage_dealt'] ?? null,
    score: row['score'] ?? null,
    rank_tier: row['rank_tier'] ?? null,
    rank_rr: row['rank_rr'] ?? null,
    stats: parseTrackerJson(row['stats_json']),
  });
}
