export type RiotRegion = 'americas' | 'europe' | 'asia';
export type ValorantShard = 'na' | 'eu' | 'ap' | 'kr' | 'br' | 'latam';

export type SyncStateKind =
  | 'Connected'
  | 'Syncing'
  | 'Up to date'
  | 'Rate limited'
  | 'Auth expired'
  | 'Disconnected'
  | 'Unavailable';

export interface RateLimitHeaders {
  readonly retryAfterSec?: number;
  readonly appRateLimit?: string;
  readonly appRateLimitCount?: string;
  readonly methodRateLimit?: string;
  readonly methodRateLimitCount?: string;
}

export type AdapterErrorCode =
  'NOT_IMPLEMENTED_UNTIL_APPROVED' | 'RATE_LIMITED' | 'AUTH_EXPIRED' | 'UNAVAILABLE' | 'NOT_FOUND';

export class AdapterError extends Error {
  readonly code: AdapterErrorCode;
  readonly status?: number;
  readonly rateLimit?: RateLimitHeaders;

  constructor(
    code: AdapterErrorCode,
    message: string,
    options: { readonly status?: number; readonly rateLimit?: RateLimitHeaders } = {}
  ) {
    super(message);
    this.name = 'AdapterError';
    this.code = code;
    if (options.status !== undefined) this.status = options.status;
    if (options.rateLimit !== undefined) this.rateLimit = options.rateLimit;
  }
}

export interface Clock {
  nowIso(): string;
  nowMs(): number;
}

export interface MockTag {
  readonly isMock: boolean;
  readonly sampleLabel: string | null;
}

export interface VerifiedAccount extends MockTag {
  readonly puuid: string;
  readonly gameName: string;
  readonly tagLine: string;
  readonly region: RiotRegion;
  readonly shard: ValorantShard;
}

export interface MatchSummary {
  readonly matchId: string;
  readonly queue: string;
  readonly map: string;
  readonly startedAt: string;
  readonly durationSec: number;
  readonly isMock: boolean;
}

export interface MatchListResponse extends MockTag {
  readonly puuid: string;
  readonly matches: readonly MatchSummary[];
  readonly total: number;
}

export interface MatchPlayerStat {
  readonly puuid: string;
  readonly gameName: string;
  readonly tagLine: string;
  readonly team: 'Blue' | 'Red';
  readonly agent: string;
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
  readonly score: number;
  readonly roundsPlayed: number;
  readonly won: boolean;
  readonly completed: boolean;
  readonly damageDealt?: number | null;
  readonly headshots?: number | null;
  readonly totalHits?: number | null;
}

export interface MatchDetails extends MockTag {
  readonly matchId: string;
  readonly queue: string;
  readonly map: string;
  readonly startedAt: string;
  readonly durationSec: number;
  readonly roundsPlayed: number;
  readonly winningTeam: 'Blue' | 'Red';
  readonly players: readonly MatchPlayerStat[];
}

export interface ContentCatalog extends MockTag {
  readonly version: string;
  readonly agents: readonly string[];
  readonly maps: readonly string[];
  readonly queues: readonly string[];
}

export interface LeaderboardEntry {
  readonly rank: number;
  readonly puuid: string;
  readonly gameName: string;
  readonly tagLine: string;
  readonly rankedRating: number;
  readonly numberOfWins: number;
}

export interface LeaderboardResponse extends MockTag {
  readonly shard: ValorantShard;
  readonly actId: string;
  readonly entries: readonly LeaderboardEntry[];
  readonly totalPlayers: number;
}

export interface PlatformStatusIncident {
  readonly id: string;
  readonly title: string;
  readonly severity: 'info' | 'warning' | 'critical';
  readonly status: 'active' | 'resolved';
}

export interface PlatformStatus extends MockTag {
  readonly shard: ValorantShard;
  readonly operational: boolean;
  readonly updatedAt: string;
  readonly incidents: readonly PlatformStatusIncident[];
}
