import type { RiotAdapter } from './adapter.js';
import {
  AdapterError,
  type Clock,
  type ContentCatalog,
  type MatchDetails,
  type RateLimitHeaders,
  type SyncStateKind,
} from './types.js';

export interface SyncStateRecord {
  readonly state: SyncStateKind;
  readonly updatedAt: string;
  readonly lastSyncAt: string | null;
  readonly isMock: boolean;
  readonly message: string | null;
  readonly retryAfterSec?: number;
}

export interface SyncRepositoryPort {
  getExistingMatchIds(): Promise<ReadonlySet<string>>;
  upsertMatches(
    matches: readonly MatchDetails[]
  ): Promise<{ readonly inserted: number; readonly skipped: number }>;
  saveSyncState(record: SyncStateRecord): Promise<void>;
  saveContent?(content: ContentCatalog): Promise<void>;
}

export interface ManualSyncOptions {
  readonly mode: 'initial' | 'incremental';
  readonly includeContent?: boolean;
  readonly queue?: string;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
}

export interface SyncResult {
  readonly state: SyncStateKind;
  readonly mode: 'initial' | 'incremental';
  readonly fetched: number;
  readonly inserted: number;
  readonly skipped: number;
  readonly retries: number;
  readonly isMock: boolean;
  readonly lastSyncAt: string | null;
  readonly errorCode?: string;
  readonly message: string;
}

/** Parses Riot-compatible rate limit and Retry-After headers case-insensitively. */
export function parseRateLimitHeaders(
  headers: Readonly<Record<string, string | undefined>>
): RateLimitHeaders {
  const lower = new Map<string, string>();
  for (const [k, v] of Object.entries(headers)) {
    if (v !== undefined) lower.set(k.toLowerCase(), v.trim());
  }
  const retryRaw = lower.get('retry-after');
  const retryNum = retryRaw !== undefined ? Number(retryRaw) : Number.NaN;
  const appRateLimit = lower.get('x-app-rate-limit');
  const appRateLimitCount = lower.get('x-app-rate-limit-count');
  const methodRateLimit = lower.get('x-method-rate-limit');
  const methodRateLimitCount = lower.get('x-method-rate-limit-count');
  return {
    ...(Number.isFinite(retryNum) && retryNum >= 0 ? { retryAfterSec: retryNum } : {}),
    ...(appRateLimit ? { appRateLimit } : {}),
    ...(appRateLimitCount ? { appRateLimitCount } : {}),
    ...(methodRateLimit ? { methodRateLimit } : {}),
    ...(methodRateLimitCount ? { methodRateLimitCount } : {}),
  };
}

/**
 * Checks whether an `X-App-Rate-Limit-Count` header is near its corresponding
 * `X-App-Rate-Limit` ceiling (e.g. `18:10,95:120` vs `20:10,100:120`).
 */
export function isRateLimitNearExhaustion(
  rateLimit: RateLimitHeaders,
  thresholdRatio = 0.9
): boolean {
  if (!rateLimit.appRateLimit || !rateLimit.appRateLimitCount) return false;
  const parseBuckets = (raw: string): Map<string, number> => {
    const out = new Map<string, number>();
    for (const part of raw.split(',')) {
      const [countStr, windowStr] = part.trim().split(':');
      const count = Number(countStr);
      if (windowStr && Number.isFinite(count) && count > 0) out.set(windowStr, count);
    }
    return out;
  };
  const limits = parseBuckets(rateLimit.appRateLimit);
  const counts = parseBuckets(rateLimit.appRateLimitCount);
  for (const [windowSec, limit] of limits) {
    const used = counts.get(windowSec);
    if (used !== undefined && used / limit >= thresholdRatio) return true;
  }
  return false;
}

/** Computes exponential backoff delay while strictly honoring `Retry-After` when present. */
export function computeBackoffDelayMs(
  attempt: number,
  baseDelayMs: number,
  maxDelayMs: number,
  retryAfterSec?: number
): number {
  if (retryAfterSec !== undefined && Number.isFinite(retryAfterSec) && retryAfterSec >= 0) {
    return Math.min(maxDelayMs, Math.round(retryAfterSec * 1000));
  }
  const exp = Math.pow(2, Math.max(0, attempt));
  return Math.min(maxDelayMs, Math.round(baseDelayMs * exp));
}

function errorToState(err: AdapterError): SyncStateKind {
  if (err.code === 'RATE_LIMITED') return 'Rate limited';
  if (err.code === 'AUTH_EXPIRED') return 'Auth expired';
  if (err.code === 'NOT_IMPLEMENTED_UNTIL_APPROVED') return 'Unavailable';
  return 'Unavailable';
}

/**
 * Pure, manual-only sync engine (no continuous polling / no timers).
 * Deduplicates by `matchId`, writes idempotently via `store`, and retries
 * transient 429/unavailable failures with injected `sleep` and `clock`.
 */
export async function runManualSync(
  deps: {
    readonly adapter: RiotAdapter;
    readonly store: SyncRepositoryPort;
    readonly clock: Clock;
    readonly sleep: (ms: number) => Promise<void>;
  },
  options: ManualSyncOptions
): Promise<SyncResult> {
  const { adapter, store, clock, sleep } = deps;
  const maxRetries = options.maxRetries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 500;
  const maxDelayMs = options.maxDelayMs ?? 15_000;
  let retries = 0;

  await store.saveSyncState({
    state: 'Syncing',
    updatedAt: clock.nowIso(),
    lastSyncAt: null,
    isMock: adapter.isMock,
    message: `Starting ${options.mode} sync`,
  });

  const withRetry = async <T>(op: () => Promise<T>): Promise<T> => {
    let attempt = 0;
    while (true) {
      try {
        return await op();
      } catch (err) {
        const isTransient =
          err instanceof AdapterError &&
          (err.code === 'RATE_LIMITED' || err.code === 'UNAVAILABLE');
        if (!isTransient || attempt >= maxRetries) throw err;
        const delay = computeBackoffDelayMs(
          attempt,
          baseDelayMs,
          maxDelayMs,
          err.rateLimit?.retryAfterSec
        );
        retries++;
        attempt++;
        await sleep(delay);
      }
    }
  };

  try {
    const existingIds = await store.getExistingMatchIds();
    const list = await withRetry(() =>
      adapter.getMatchList(options.queue !== undefined ? { queue: options.queue } : {})
    );

    const seenInBatch = new Set<string>();
    const toFetch: string[] = [];
    let skipped = 0;
    for (const summary of list.matches) {
      if (seenInBatch.has(summary.matchId)) {
        skipped++;
        continue;
      }
      seenInBatch.add(summary.matchId);
      if (options.mode === 'incremental' && existingIds.has(summary.matchId)) {
        skipped++;
        continue;
      }
      toFetch.push(summary.matchId);
    }

    const fetchedMatches: MatchDetails[] = [];
    for (const matchId of toFetch) {
      const detail = await withRetry(() => adapter.getMatchDetails(matchId));
      fetchedMatches.push(detail);
    }

    const writeResult = await store.upsertMatches(fetchedMatches);
    if (options.includeContent && store.saveContent) {
      const content = await withRetry(() => adapter.getContent());
      await store.saveContent(content);
    }

    const syncedAt = clock.nowIso();
    await store.saveSyncState({
      state: 'Up to date',
      updatedAt: syncedAt,
      lastSyncAt: syncedAt,
      isMock: adapter.isMock,
      message: `Synced ${writeResult.inserted} new match(es), skipped ${skipped + writeResult.skipped}.`,
    });

    return {
      state: 'Up to date',
      mode: options.mode,
      fetched: fetchedMatches.length,
      inserted: writeResult.inserted,
      skipped: skipped + writeResult.skipped,
      retries,
      isMock: adapter.isMock,
      lastSyncAt: syncedAt,
      message: `Up to date (${writeResult.inserted} inserted, ${skipped + writeResult.skipped} skipped).`,
    };
  } catch (err) {
    const state = err instanceof AdapterError ? errorToState(err) : 'Unavailable';
    const message = err instanceof Error ? err.message : 'Sync failed.';
    const retryAfterSec = err instanceof AdapterError ? err.rateLimit?.retryAfterSec : undefined;
    await store.saveSyncState({
      state,
      updatedAt: clock.nowIso(),
      lastSyncAt: null,
      isMock: adapter.isMock,
      message,
      ...(retryAfterSec !== undefined ? { retryAfterSec } : {}),
    });
    return {
      state,
      mode: options.mode,
      fetched: 0,
      inserted: 0,
      skipped: 0,
      retries,
      isMock: adapter.isMock,
      lastSyncAt: null,
      ...(err instanceof AdapterError ? { errorCode: err.code } : {}),
      message,
    };
  }
}
