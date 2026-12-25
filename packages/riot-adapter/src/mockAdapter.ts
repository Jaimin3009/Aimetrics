import type {
  LeaderboardParams,
  MatchListParams,
  RecentMatchesParams,
  RiotAdapter,
} from './adapter.js';
import {
  FICTIONAL_ACCOUNT,
  FICTIONAL_CONTENT,
  FICTIONAL_LEADERBOARD,
  FICTIONAL_MATCH_DETAILS,
  FICTIONAL_PLATFORM_STATUS,
  FICTIONAL_SAMPLE_LABEL,
} from './fixtures/fictionalFixtures.js';
import {
  AdapterError,
  type ContentCatalog,
  type LeaderboardResponse,
  type MatchDetails,
  type MatchListResponse,
  type PlatformStatus,
  type VerifiedAccount,
} from './types.js';

export interface MockRiotAdapterOptions {
  readonly account?: VerifiedAccount;
  readonly matches?: readonly MatchDetails[];
  /** Optional fault queue consumed on successive calls (for deterministic retry tests). */
  readonly faults?: readonly AdapterError[];
}

/**
 * Stage 2 mock Riot adapter backed strictly by fictional fixtures.
 * Makes zero network calls and labels every response as `FICTIONAL SAMPLE DATA`.
 */
export class MockRiotAdapter implements RiotAdapter {
  readonly isMock = true;
  private readonly account: VerifiedAccount;
  private readonly matches: readonly MatchDetails[];
  private readonly faultQueue: AdapterError[];

  constructor(options: MockRiotAdapterOptions = {}) {
    this.account = options.account ?? FICTIONAL_ACCOUNT;
    this.matches = options.matches ?? FICTIONAL_MATCH_DETAILS;
    this.faultQueue = [...(options.faults ?? [])];
  }

  private maybeThrowFault(): void {
    const next = this.faultQueue.shift();
    if (next) throw next;
  }

  async getVerifiedAccount(): Promise<VerifiedAccount> {
    this.maybeThrowFault();
    return { ...this.account, isMock: true, sampleLabel: FICTIONAL_SAMPLE_LABEL };
  }

  async getMatchList(params: MatchListParams = {}): Promise<MatchListResponse> {
    this.maybeThrowFault();
    const filtered = params.queue
      ? this.matches.filter(m => m.queue === params.queue)
      : this.matches;
    const sorted = [...filtered].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
    const start = Math.max(0, params.startIndex ?? 0);
    const end = params.endIndex !== undefined ? Math.max(start, params.endIndex) : sorted.length;
    const sliced = sorted.slice(start, end);
    return {
      isMock: true,
      sampleLabel: FICTIONAL_SAMPLE_LABEL,
      puuid: this.account.puuid,
      total: sorted.length,
      matches: sliced.map(m => ({
        matchId: m.matchId,
        queue: m.queue,
        map: m.map,
        startedAt: m.startedAt,
        durationSec: m.durationSec,
        isMock: true,
      })),
    };
  }

  async getMatchDetails(matchId: string): Promise<MatchDetails> {
    this.maybeThrowFault();
    const found = this.matches.find(m => m.matchId === matchId);
    if (!found) {
      throw new AdapterError('NOT_FOUND', `Mock match not found: ${matchId}`, { status: 404 });
    }
    return { ...found, isMock: true, sampleLabel: FICTIONAL_SAMPLE_LABEL };
  }

  async getRecentMatches(params: RecentMatchesParams = {}): Promise<MatchDetails[]> {
    this.maybeThrowFault();
    const list = await this.getMatchList({
      startIndex: 0,
      endIndex: params.count ?? this.matches.length,
      ...(params.queue !== undefined ? { queue: params.queue } : {}),
    });
    const details: MatchDetails[] = [];
    for (const item of list.matches) {
      details.push(await this.getMatchDetails(item.matchId));
    }
    return details;
  }

  async getContent(): Promise<ContentCatalog> {
    this.maybeThrowFault();
    return { ...FICTIONAL_CONTENT, isMock: true, sampleLabel: FICTIONAL_SAMPLE_LABEL };
  }

  async getLeaderboard(params: LeaderboardParams = {}): Promise<LeaderboardResponse> {
    this.maybeThrowFault();
    const start = Math.max(0, params.startIndex ?? 0);
    const size = Math.max(0, params.size ?? FICTIONAL_LEADERBOARD.entries.length);
    return {
      ...FICTIONAL_LEADERBOARD,
      isMock: true,
      sampleLabel: FICTIONAL_SAMPLE_LABEL,
      actId: params.actId ?? FICTIONAL_LEADERBOARD.actId,
      entries: FICTIONAL_LEADERBOARD.entries.slice(start, start + size),
    };
  }

  async getPlatformStatus(): Promise<PlatformStatus> {
    this.maybeThrowFault();
    return { ...FICTIONAL_PLATFORM_STATUS, isMock: true, sampleLabel: FICTIONAL_SAMPLE_LABEL };
  }
}
