import {
  FICTIONAL_SAMPLE_LABEL,
  MockRiotAdapter,
  runManualSync,
  type ContentCatalog,
  type MatchDetails,
  type MatchPlayerStat,
  type PlatformStatus,
  type SyncStateKind,
  type SyncStateRecord,
  type VerifiedAccount,
} from '@valo-sens-lab/riot-adapter';
import {
  summarizeMatches,
  type AggregatedTrackerSummary,
  type MatchStatsInput,
} from '@valo-sens-lab/metric-registry';

export interface StoredTrackerMatch {
  readonly matchId: string;
  readonly queue: string;
  readonly map: string;
  readonly startedAt: string;
  readonly durationSec: number;
  readonly roundsPlayed: number;
  readonly winningTeam: 'Blue' | 'Red';
  readonly isMock: boolean;
  readonly sampleLabel: string | null;
  readonly player: MatchPlayerStat;
}

export interface TrackerSnapshot {
  readonly account: VerifiedAccount | null;
  readonly matches: readonly StoredTrackerMatch[];
  readonly content: ContentCatalog | null;
  readonly platformStatus: PlatformStatus | null;
  readonly syncState: SyncStateRecord;
  readonly rankAuthorized: boolean;
}

export interface PublicProfileSettings {
  readonly isPublished: boolean;
  readonly slug: string;
  readonly showDisplayName: boolean;
  readonly showKdRatio: boolean;
  readonly showWinRate: boolean;
  readonly showAgentPool: boolean;
  readonly showRecentMatches: boolean;
  readonly showRank: boolean;
}

export const DEFAULT_PUBLIC_PROFILE_SETTINGS: PublicProfileSettings = {
  isPublished: false,
  slug: 'sample-player',
  showDisplayName: true,
  showKdRatio: true,
  showWinRate: true,
  showAgentPool: false,
  showRecentMatches: false,
  showRank: false,
};

const STORAGE_KEY_PREFIX = 'valo-sens-lab-tracker:';
const PUBLIC_PROFILE_KEY_PREFIX = 'valo-sens-lab-public-profile:';

function storageKey(profileId: number): string {
  return `${STORAGE_KEY_PREFIX}${profileId}`;
}

function publicProfileKey(profileId: number): string {
  return `${PUBLIC_PROFILE_KEY_PREFIX}${profileId}`;
}

function emptySyncState(): SyncStateRecord {
  return {
    state: 'Disconnected',
    updatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    lastSyncAt: null,
    isMock: true,
    message: 'Not yet synced. Click "Sync Sample Data" to run a manual mock sync.',
  };
}

export function emptyTrackerSnapshot(): TrackerSnapshot {
  return {
    account: null,
    matches: [],
    content: null,
    platformStatus: null,
    syncState: emptySyncState(),
    rankAuthorized: false,
  };
}

function toStoredMatch(detail: MatchDetails, puuid: string): StoredTrackerMatch | null {
  const player = detail.players.find(p => p.puuid === puuid) ?? detail.players[0];
  if (!player) return null;
  return {
    matchId: detail.matchId,
    queue: detail.queue,
    map: detail.map,
    startedAt: detail.startedAt,
    durationSec: detail.durationSec,
    roundsPlayed: detail.roundsPlayed,
    winningTeam: detail.winningTeam,
    isMock: detail.isMock,
    sampleLabel: detail.sampleLabel,
    player,
  };
}

export function loadTrackerSnapshot(profileId: number): TrackerSnapshot {
  try {
    const raw = localStorage.getItem(storageKey(profileId));
    if (!raw) return emptyTrackerSnapshot();
    const parsed = JSON.parse(raw) as Partial<TrackerSnapshot>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.matches)) {
      return emptyTrackerSnapshot();
    }
    return {
      account: parsed.account ?? null,
      matches: parsed.matches,
      content: parsed.content ?? null,
      platformStatus: parsed.platformStatus ?? null,
      syncState: parsed.syncState ?? emptySyncState(),
      rankAuthorized: Boolean(parsed.rankAuthorized),
    };
  } catch {
    return emptyTrackerSnapshot();
  }
}

function persistTrackerSnapshot(profileId: number, snapshot: TrackerSnapshot): void {
  localStorage.setItem(storageKey(profileId), JSON.stringify(snapshot));
}

export function clearTrackerSnapshot(profileId: number): TrackerSnapshot {
  localStorage.removeItem(storageKey(profileId));
  return emptyTrackerSnapshot();
}

export function loadPublicProfileSettings(profileId: number): PublicProfileSettings {
  try {
    const raw = localStorage.getItem(publicProfileKey(profileId));
    if (!raw) return { ...DEFAULT_PUBLIC_PROFILE_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<PublicProfileSettings>;
    return {
      isPublished: Boolean(parsed.isPublished),
      slug:
        typeof parsed.slug === 'string' && parsed.slug.trim()
          ? parsed.slug.trim()
          : 'sample-player',
      showDisplayName: parsed.showDisplayName ?? true,
      showKdRatio: parsed.showKdRatio ?? true,
      showWinRate: parsed.showWinRate ?? true,
      showAgentPool: Boolean(parsed.showAgentPool),
      showRecentMatches: Boolean(parsed.showRecentMatches),
      showRank: Boolean(parsed.showRank),
    };
  } catch {
    return { ...DEFAULT_PUBLIC_PROFILE_SETTINGS };
  }
}

export function savePublicProfileSettings(
  profileId: number,
  settings: PublicProfileSettings
): PublicProfileSettings {
  localStorage.setItem(publicProfileKey(profileId), JSON.stringify(settings));
  return settings;
}

/**
 * Runs a single manual mock sync via `MockRiotAdapter` + `runManualSync`.
 * ZERO network calls, ZERO polling, clearly labeled FICTIONAL SAMPLE DATA.
 */
export async function syncMockTracker(
  profileId: number,
  mode: 'initial' | 'incremental' = 'incremental'
): Promise<{
  readonly snapshot: TrackerSnapshot;
  readonly inserted: number;
  readonly skipped: number;
  readonly status: SyncStateKind;
  readonly message: string;
}> {
  const adapter = new MockRiotAdapter();
  const current = loadTrackerSnapshot(profileId);
  const byId = new Map<string, StoredTrackerMatch>(current.matches.map(m => [m.matchId, m]));
  const account = await adapter.getVerifiedAccount();
  let nextContent: ContentCatalog | null = current.content;
  let nextSyncState: SyncStateRecord = current.syncState;

  const result = await runManualSync(
    {
      adapter,
      clock: {
        nowIso: () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
        nowMs: () => Date.now(),
      },
      sleep: async () => Promise.resolve(),
      store: {
        async getExistingMatchIds() {
          return new Set(byId.keys());
        },
        async upsertMatches(details) {
          let inserted = 0;
          let skipped = 0;
          for (const detail of details) {
            const stored = toStoredMatch(detail, account.puuid);
            if (!stored) {
              skipped++;
              continue;
            }
            if (byId.has(stored.matchId)) skipped++;
            else inserted++;
            byId.set(stored.matchId, stored);
          }
          return { inserted, skipped };
        },
        async saveSyncState(record) {
          nextSyncState = record;
        },
        async saveContent(content) {
          nextContent = content;
        },
      },
    },
    { mode, includeContent: true }
  );

  const platformStatus = await adapter.getPlatformStatus();
  const matches = [...byId.values()].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const snapshot: TrackerSnapshot = {
    account: { ...account, isMock: true, sampleLabel: FICTIONAL_SAMPLE_LABEL },
    matches,
    content: nextContent,
    platformStatus,
    syncState: nextSyncState,
    rankAuthorized: false,
  };
  persistTrackerSnapshot(profileId, snapshot);

  return {
    snapshot,
    inserted: result.inserted,
    skipped: result.skipped,
    status: result.state,
    message: result.message,
  };
}

export function summarizeStoredMatches(
  matches: readonly StoredTrackerMatch[]
): AggregatedTrackerSummary {
  const inputs: MatchStatsInput[] = matches.map(m => ({
    kills: m.player.kills,
    deaths: m.player.deaths,
    assists: m.player.assists,
    score: m.player.score,
    roundsPlayed: m.roundsPlayed,
    won: m.player.won,
    completed: m.player.completed,
    damageDealt: m.player.damageDealt ?? null,
    headshots: m.player.headshots ?? null,
    totalHits: m.player.totalHits ?? null,
    agent: m.player.agent,
    map: m.map,
  }));
  return summarizeMatches(inputs);
}
