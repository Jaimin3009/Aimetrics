import { describe, it, expect } from 'vitest';
import {
  AdapterError,
  FICTIONAL_MATCH_DETAILS,
  MockRiotAdapter,
  RealRiotAdapter,
  computeBackoffDelayMs,
  isRateLimitNearExhaustion,
  parseRateLimitHeaders,
  runManualSync,
  type Clock,
  type ContentCatalog,
  type MatchDetails,
  type SyncRepositoryPort,
  type SyncStateRecord,
} from '../src/index.js';

function createClock(iso = '2026-12-25T10:00:00Z', ms = 1_766_656_800_000): Clock {
  return { nowIso: () => iso, nowMs: () => ms };
}

function createMemoryStore() {
  const matches = new Map<string, MatchDetails>();
  const states: SyncStateRecord[] = [];
  let savedContent: ContentCatalog | null = null;
  const store: SyncRepositoryPort = {
    async getExistingMatchIds() {
      return new Set(matches.keys());
    },
    async upsertMatches(incoming) {
      let inserted = 0;
      let skipped = 0;
      for (const m of incoming) {
        if (matches.has(m.matchId)) skipped++;
        else {
          matches.set(m.matchId, m);
          inserted++;
        }
      }
      return { inserted, skipped };
    },
    async saveSyncState(record) {
      states.push(record);
    },
    async saveContent(content) {
      savedContent = content;
    },
  };
  return { store, matches, states, getContent: () => savedContent };
}

describe('rate limit helpers', () => {
  it('parses Retry-After and X-App-Rate-Limit headers case-insensitively', () => {
    const parsed = parseRateLimitHeaders({
      'Retry-After': '3',
      'X-App-Rate-Limit': '20:10,100:120',
      'x-app-rate-limit-count': '19:10,40:120',
    });
    expect(parsed.retryAfterSec).toBe(3);
    expect(isRateLimitNearExhaustion(parsed)).toBe(true);
    expect(
      isRateLimitNearExhaustion({
        appRateLimit: '20:10,100:120',
        appRateLimitCount: '5:10,10:120',
      })
    ).toBe(false);
  });

  it('computes exponential backoff and honors Retry-After', () => {
    expect(computeBackoffDelayMs(0, 500, 10_000)).toBe(500);
    expect(computeBackoffDelayMs(1, 500, 10_000)).toBe(1000);
    expect(computeBackoffDelayMs(5, 500, 5000)).toBe(5000);
    expect(computeBackoffDelayMs(0, 500, 10_000, 4)).toBe(4000);
  });
});

describe('runManualSync', () => {
  it('performs initial sync, saves content, and deduplicates on incremental re-sync', async () => {
    const adapter = new MockRiotAdapter({
      matches: [...FICTIONAL_MATCH_DETAILS, FICTIONAL_MATCH_DETAILS[0]!],
    });
    const mem = createMemoryStore();
    const sleeps: number[] = [];

    const first = await runManualSync(
      { adapter, store: mem.store, clock: createClock(), sleep: async ms => void sleeps.push(ms) },
      { mode: 'initial', includeContent: true }
    );
    expect(first).toMatchObject({
      state: 'Up to date',
      fetched: FICTIONAL_MATCH_DETAILS.length,
      inserted: FICTIONAL_MATCH_DETAILS.length,
      skipped: 1,
      isMock: true,
    });
    expect(mem.getContent()?.isMock).toBe(true);
    expect(mem.states.map(s => s.state)).toEqual(['Syncing', 'Up to date']);

    const second = await runManualSync(
      { adapter, store: mem.store, clock: createClock(), sleep: async ms => void sleeps.push(ms) },
      { mode: 'incremental' }
    );
    expect(second).toMatchObject({
      state: 'Up to date',
      fetched: 0,
      inserted: 0,
      skipped: FICTIONAL_MATCH_DETAILS.length + 1,
    });
    expect(sleeps).toHaveLength(0);
  });

  it('retries 429 RATE_LIMITED honoring Retry-After header and recovers', async () => {
    const adapter = new MockRiotAdapter({
      matches: [FICTIONAL_MATCH_DETAILS[0]!],
      faults: [
        new AdapterError('RATE_LIMITED', '429 Too Many Requests', {
          status: 429,
          rateLimit: { retryAfterSec: 2 },
        }),
      ],
    });
    const mem = createMemoryStore();
    const sleeps: number[] = [];

    const result = await runManualSync(
      { adapter, store: mem.store, clock: createClock(), sleep: async ms => void sleeps.push(ms) },
      { mode: 'initial', maxRetries: 2, baseDelayMs: 100 }
    );
    expect(result.state).toBe('Up to date');
    expect(result.retries).toBe(1);
    expect(sleeps).toEqual([2000]);
  });

  it('fails immediately without retry on AUTH_EXPIRED and RealRiotAdapter stub', async () => {
    const authAdapter = new MockRiotAdapter({
      faults: [new AdapterError('AUTH_EXPIRED', 'Session expired', { status: 401 })],
    });
    const mem1 = createMemoryStore();
    const sleeps1: number[] = [];
    const authRes = await runManualSync(
      {
        adapter: authAdapter,
        store: mem1.store,
        clock: createClock(),
        sleep: async ms => void sleeps1.push(ms),
      },
      { mode: 'initial', maxRetries: 3 }
    );
    expect(authRes.state).toBe('Auth expired');
    expect(authRes.retries).toBe(0);
    expect(sleeps1).toHaveLength(0);

    const realAdapter = new RealRiotAdapter();
    const mem2 = createMemoryStore();
    const realRes = await runManualSync(
      {
        adapter: realAdapter,
        store: mem2.store,
        clock: createClock(),
        sleep: async () => undefined,
      },
      { mode: 'initial', maxRetries: 2 }
    );
    expect(realRes.state).toBe('Unavailable');
    expect(realRes.errorCode).toBe('NOT_IMPLEMENTED_UNTIL_APPROVED');
    expect(realRes.retries).toBe(0);
  });
});
