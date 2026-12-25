import type {
  ContentCatalog,
  LeaderboardResponse,
  MatchDetails,
  MatchListResponse,
  PlatformStatus,
  VerifiedAccount,
} from './types.js';

export interface MatchListParams {
  readonly startIndex?: number;
  readonly endIndex?: number;
  readonly queue?: string;
}

export interface RecentMatchesParams {
  readonly count?: number;
  readonly queue?: string;
}

export interface LeaderboardParams {
  readonly actId?: string;
  readonly size?: number;
  readonly startIndex?: number;
}

/**
 * Typed Riot API adapter contract (Section 19.2).
 * Implemented by `MockRiotAdapter` in Stage 2 and stubbed by `RealRiotAdapter`
 * until Riot production API approval is confirmed for Stage 3.
 */
export interface RiotAdapter {
  readonly isMock: boolean;
  getVerifiedAccount(): Promise<VerifiedAccount>;
  getMatchList(params?: MatchListParams): Promise<MatchListResponse>;
  getMatchDetails(matchId: string): Promise<MatchDetails>;
  getRecentMatches(params?: RecentMatchesParams): Promise<MatchDetails[]>;
  getContent(): Promise<ContentCatalog>;
  getLeaderboard(params?: LeaderboardParams): Promise<LeaderboardResponse>;
  getPlatformStatus(): Promise<PlatformStatus>;
}
