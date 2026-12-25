import type {
  LeaderboardParams,
  MatchListParams,
  RecentMatchesParams,
  RiotAdapter,
} from './adapter.js';
import {
  AdapterError,
  type ContentCatalog,
  type LeaderboardResponse,
  type MatchDetails,
  type MatchListResponse,
  type PlatformStatus,
  type VerifiedAccount,
} from './types.js';

function notImplemented(method: string): never {
  throw new AdapterError(
    'NOT_IMPLEMENTED_UNTIL_APPROVED',
    `RealRiotAdapter.${method} is disabled until Riot production API approval is confirmed.`
  );
}

/**
 * Stage 3 placeholder adapter. Contains zero endpoints, keys, or network calls.
 * Every method throws `AdapterError('NOT_IMPLEMENTED_UNTIL_APPROVED')`.
 */
export class RealRiotAdapter implements RiotAdapter {
  readonly isMock = false;

  async getVerifiedAccount(): Promise<VerifiedAccount> {
    return notImplemented('getVerifiedAccount');
  }

  async getMatchList(_params?: MatchListParams): Promise<MatchListResponse> {
    return notImplemented('getMatchList');
  }

  async getMatchDetails(_matchId: string): Promise<MatchDetails> {
    return notImplemented('getMatchDetails');
  }

  async getRecentMatches(_params?: RecentMatchesParams): Promise<MatchDetails[]> {
    return notImplemented('getRecentMatches');
  }

  async getContent(): Promise<ContentCatalog> {
    return notImplemented('getContent');
  }

  async getLeaderboard(_params?: LeaderboardParams): Promise<LeaderboardResponse> {
    return notImplemented('getLeaderboard');
  }

  async getPlatformStatus(): Promise<PlatformStatus> {
    return notImplemented('getPlatformStatus');
  }
}
