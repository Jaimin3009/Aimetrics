import { describe, it, expect } from 'vitest';
import {
  MIN_TREND_SESSIONS,
  aggregateTimeSeries,
  buildDailyScoreSeries,
  buildPersonalBestKey,
  computeRollingStats,
  extractMetricValue,
  isLowerBetterMetric,
  sortSessionsChronologically,
  summarizePerformanceByMode,
  summarizePersonalBests,
  summarizeTrend,
  utcDayKey,
} from '../src/analytics.js';
import type { AnalyticsSessionRecord } from '../src/analytics.js';

function makeSession(overrides: Partial<AnalyticsSessionRecord> = {}): AnalyticsSessionRecord {
  return {
    id: overrides.id ?? 's-1',
    mode: overrides.mode ?? 'flick',
    startedAt: overrides.startedAt ?? '2026-01-01T10:00:00.000Z',
    score: overrides.score ?? 50,
    ...overrides,
  };
}

describe('analytics helpers', () => {
  it('exposes MIN_TREND_SESSIONS = 3', () => {
    expect(MIN_TREND_SESSIONS).toBe(3);
  });

  it('identifies lower-is-better metrics accurately', () => {
    expect(isLowerBetterMetric('rmsRadialDeg')).toBe(true);
    expect(isLowerBetterMetric('jitterRmsDeg')).toBe(true);
    expect(isLowerBetterMetric('driftRmsDeg')).toBe(true);
    expect(isLowerBetterMetric('lagMs')).toBe(true);
    expect(isLowerBetterMetric('meanRtMs')).toBe(true);
    expect(isLowerBetterMetric('score')).toBe(false);
    expect(isLowerBetterMetric('accuracyPct')).toBe(false);
    expect(isLowerBetterMetric('stabilityScore')).toBe(false);
  });

  it('extractMetricValue returns null for missing, NaN, and Infinity values', () => {
    const s = makeSession({
      score: Number.NaN,
      accuracyPct: Number.POSITIVE_INFINITY,
      metrics: {
        rmsRadialDeg: 0.25,
        jitterRmsDeg: Number.NaN,
      },
    });
    expect(extractMetricValue(s, 'score')).toBeNull();
    expect(extractMetricValue(s, 'accuracyPct')).toBeNull();
    expect(extractMetricValue(s, 'rmsRadialDeg')).toBe(0.25);
    expect(extractMetricValue(s, 'jitterRmsDeg')).toBeNull();
    expect(extractMetricValue(s, 'lagMs')).toBeNull();
  });

  it('utcDayKey handles ISO dates, timestamps, and invalid strings', () => {
    expect(utcDayKey('2026-03-15T23:59:59.000Z')).toBe('2026-03-15');
    expect(utcDayKey('2026-03-15')).toBe('2026-03-15');
    expect(utcDayKey('March 15, 2026 UTC')).toBe('2026-03-15');
    expect(utcDayKey('not-a-date')).toBeNull();
  });

  it('sortSessionsChronologically orders by timestamp and breaks ties deterministically by id', () => {
    const input = [
      makeSession({ id: 'b', startedAt: '2026-01-02T10:00:00.000Z' }),
      makeSession({ id: 'bad', startedAt: 'invalid' }),
      makeSession({ id: 'a', startedAt: '2026-01-02T10:00:00.000Z' }),
      makeSession({ id: 'early', startedAt: '2026-01-01T08:00:00.000Z' }),
    ];
    expect(sortSessionsChronologically(input).map(s => s.id)).toEqual(['early', 'a', 'b', 'bad']);
  });
});

describe('computeRollingStats', () => {
  it('throws on invalid windowSize', () => {
    expect(() => computeRollingStats([1, 2, 3], 0)).toThrow(RangeError);
    expect(() => computeRollingStats([1, 2, 3], 1.5)).toThrow(RangeError);
  });

  it('computes rolling mean, sd, and median while skipping non-finite entries', () => {
    const res = computeRollingStats([10, Number.NaN, 20, 30], 2);
    expect(res).toHaveLength(4);
    expect(res[0]).toEqual({ index: 0, value: 10, sampleSize: 1, mean: 10, sd: null, median: 10 });
    expect(res[1]).toEqual({
      index: 1,
      value: null,
      sampleSize: 1,
      mean: 10,
      sd: null,
      median: 10,
    });
    expect(res[2]).toEqual({ index: 2, value: 20, sampleSize: 1, mean: 20, sd: null, median: 20 });
    expect(res[3]?.sampleSize).toBe(2);
    expect(res[3]?.mean).toBe(25);
    expect(res[3]?.median).toBe(25);
    expect(res[3]?.sd).toBeCloseTo(Math.SQRT2 * 5, 6);
  });

  it('returns null stats when entire window is invalid', () => {
    const res = computeRollingStats([Number.NaN, Number.POSITIVE_INFINITY], 2);
    expect(res[1]).toEqual({
      index: 1,
      value: null,
      sampleSize: 0,
      mean: null,
      sd: null,
      median: null,
    });
  });
});

describe('summarizeTrend', () => {
  it('returns Unavailable for 0 sessions', () => {
    const t = summarizeTrend([], 'score');
    expect(t.status).toBe('unavailable');
    expect(t.direction).toBe('insufficient_data');
    expect(t.label).toBe('Unavailable');
    expect(t.sampleSize).toBe(0);
    expect(t.mean).toBeNull();
    expect(t.delta).toBeNull();
  });

  it('enforces no trend claim below 3 sessions (1 and 2 sessions)', () => {
    const one = summarizeTrend([makeSession({ id: '1', score: 40 })], 'score');
    expect(one.status).toBe('insufficient_data');
    expect(one.direction).toBe('insufficient_data');
    expect(one.label).toBe('not enough data yet');
    expect(one.delta).toBeNull();
    expect(one.slopePerSession).toBeNull();

    const two = summarizeTrend(
      [
        makeSession({ id: '1', startedAt: '2026-01-01T00:00:00Z', score: 40 }),
        makeSession({ id: '2', startedAt: '2026-01-02T00:00:00Z', score: 90 }),
      ],
      'score'
    );
    expect(two.status).toBe('insufficient_data');
    expect(two.direction).toBe('insufficient_data');
    expect(two.label).toBe('not enough data yet');
    expect(two.delta).toBeNull();
    expect(two.sd).toBeGreaterThan(0);
  });

  it('detects improving, declining, and flat trends for higher-is-better metrics', () => {
    const improving = summarizeTrend(
      [
        makeSession({ id: '1', startedAt: '2026-01-01T00:00:00Z', score: 50 }),
        makeSession({ id: '2', startedAt: '2026-01-02T00:00:00Z', score: 60 }),
        makeSession({ id: '3', startedAt: '2026-01-03T00:00:00Z', score: 70 }),
      ],
      'score'
    );
    expect(improving.status).toBe('ready');
    expect(improving.direction).toBe('improving');
    expect(improving.delta).toBe(20);
    expect(improving.percentChange).toBeCloseTo(40, 6);
    expect(improving.slopePerSession).toBeCloseTo(10, 6);

    const declining = summarizeTrend(
      [
        makeSession({ id: '1', startedAt: '2026-01-01T00:00:00Z', score: 80 }),
        makeSession({ id: '2', startedAt: '2026-01-02T00:00:00Z', score: 70 }),
        makeSession({ id: '3', startedAt: '2026-01-03T00:00:00Z', score: 60 }),
      ],
      'score'
    );
    expect(declining.direction).toBe('declining');
    expect(declining.delta).toBe(-20);

    const flat = summarizeTrend(
      [
        makeSession({ id: '1', startedAt: '2026-01-01T00:00:00Z', score: 100 }),
        makeSession({ id: '2', startedAt: '2026-01-02T00:00:00Z', score: 101 }),
        makeSession({ id: '3', startedAt: '2026-01-03T00:00:00Z', score: 100.5 }),
      ],
      'score'
    );
    expect(flat.direction).toBe('flat');
  });

  it('treats decreasing values as improving for lower-is-better metrics (e.g. rmsRadialDeg)', () => {
    const sessions = [
      makeSession({
        id: '1',
        startedAt: '2026-01-01T00:00:00Z',
        metrics: { rmsRadialDeg: 0.4 },
      }),
      makeSession({
        id: '2',
        startedAt: '2026-01-02T00:00:00Z',
        metrics: { rmsRadialDeg: 0.3 },
      }),
      makeSession({
        id: '3',
        startedAt: '2026-01-03T00:00:00Z',
        metrics: { rmsRadialDeg: 0.2 },
      }),
    ];
    const t = summarizeTrend(sessions, 'rmsRadialDeg');
    expect(t.lowerIsBetter).toBe(true);
    expect(t.direction).toBe('improving');
    expect(t.firstValue).toBeCloseTo(0.4, 6);
    expect(t.lastValue).toBeCloseTo(0.2, 6);
  });

  it('handles zero baseline, recentLimit, mode filter, and NaN filtering', () => {
    const sessions = [
      makeSession({ id: '1', mode: 'flick', startedAt: '2026-01-01T00:00:00Z', score: 100 }),
      makeSession({ id: '2', mode: 'tracking', startedAt: '2026-01-02T00:00:00Z', score: 1 }),
      makeSession({ id: '3', mode: 'flick', startedAt: '2026-01-03T00:00:00Z', score: Number.NaN }),
      makeSession({ id: '4', mode: 'flick', startedAt: '2026-01-04T00:00:00Z', score: 0 }),
      makeSession({ id: '5', mode: 'flick', startedAt: '2026-01-05T00:00:00Z', score: 10 }),
      makeSession({ id: '6', mode: 'flick', startedAt: '2026-01-06T00:00:00Z', score: 20 }),
    ];
    const t = summarizeTrend(sessions, 'score', { mode: 'flick', recentLimit: 3 });
    expect(t.sampleSize).toBe(3);
    expect(t.firstValue).toBe(0);
    expect(t.percentChange).toBeNull();
    expect(t.direction).toBe('improving');
  });
});

describe('time series aggregations', () => {
  it('returns empty unavailable series for no valid data', () => {
    const res = buildDailyScoreSeries([]);
    expect(res.isAvailable).toBe(false);
    expect(res.emptyLabel).toBe('Unavailable');
    expect(res.points).toEqual([]);
  });

  it('aggregates session-level and daily buckets accurately', () => {
    const sessions = [
      makeSession({ id: 'a', mode: 'flick', startedAt: '2026-01-02T09:00:00Z', score: 40 }),
      makeSession({ id: 'b', mode: 'flick', startedAt: '2026-01-02T15:00:00Z', score: 60 }),
      makeSession({ id: 'c', mode: 'tracking', startedAt: '2026-01-03T09:00:00Z', score: 80 }),
      makeSession({ id: 'd', mode: 'flick', startedAt: 'bad-date', score: 90 }),
    ];

    const perSession = aggregateTimeSeries(sessions, 'score', { mode: 'flick', bucket: 'session' });
    expect(perSession.isAvailable).toBe(true);
    expect(perSession.points).toHaveLength(3);
    expect(perSession.points[0]?.value).toBe(40);
    expect(perSession.points[0]?.mode).toBe('flick');

    const perDay = aggregateTimeSeries(sessions, 'score', { bucket: 'day' });
    expect(perDay.points).toHaveLength(2);
    expect(perDay.points[0]).toMatchObject({
      key: '2026-01-02',
      value: 50,
      min: 40,
      max: 60,
      sampleSize: 2,
    });
    expect(perDay.points[1]).toMatchObject({
      key: '2026-01-03',
      value: 80,
      sampleSize: 1,
    });
  });
});

describe('personal bests and mode summaries', () => {
  it('groups personal bests strictly by mode + configHash and skips missing hashes', () => {
    expect(buildPersonalBestKey('flick', 'cfg-a')).toBe('flick::cfg-a');
    const summary = summarizePersonalBests([
      makeSession({
        id: '1',
        mode: 'flick',
        configHash: 'cfg-a',
        startedAt: '2026-01-01T00:00:00Z',
        score: 70,
        accuracyPct: 80,
        sensUsed: 0.2,
      }),
      makeSession({
        id: '2',
        mode: 'flick',
        configHash: 'cfg-a',
        startedAt: '2026-01-02T00:00:00Z',
        score: 85,
        accuracyPct: 90,
        sensUsed: 0.18,
      }),
      makeSession({
        id: '3',
        mode: 'flick',
        configHash: 'cfg-b',
        startedAt: '2026-01-02T01:00:00Z',
        score: 99,
      }),
      makeSession({
        id: '4',
        mode: 'gridshot',
        startedAt: '2026-01-03T00:00:00Z',
        score: 50000,
      }),
      makeSession({
        id: '5',
        mode: 'flick',
        configHash: 'cfg-a',
        score: Number.NaN,
      }),
    ]);

    expect(summary.skippedWithoutConfigHash).toBe(1);
    expect(summary.items).toHaveLength(2);
    expect(summary.items[0]).toMatchObject({
      key: 'flick::cfg-a',
      bestScore: 85,
      sessionId: '2',
      attempts: 2,
      accuracyPct: 90,
      sensUsed: 0.18,
    });
    expect(summary.items[1]).toMatchObject({
      key: 'flick::cfg-b',
      bestScore: 99,
      attempts: 1,
      accuracyPct: null,
      sensUsed: null,
    });
  });

  it('summarizes performance per mode with guarded trend status', () => {
    const modes = summarizePerformanceByMode([
      makeSession({
        id: '1',
        mode: 'gridshot',
        startedAt: '2026-01-01T00:00:00Z',
        score: 1000,
        accuracyPct: 90,
      }),
      makeSession({
        id: '2',
        mode: 'gridshot',
        startedAt: '2026-01-02T00:00:00Z',
        score: 1100,
        accuracyPct: 92,
      }),
      makeSession({
        id: '3',
        mode: 'gridshot',
        startedAt: '2026-01-03T00:00:00Z',
        score: 1200,
        accuracyPct: 94,
      }),
      makeSession({ id: '4', mode: 'flick', startedAt: '2026-01-01T00:00:00Z', score: 50 }),
    ]);

    expect(modes.map(m => m.mode)).toEqual(['flick', 'gridshot']);
    expect(modes[0]?.trend.status).toBe('insufficient_data');
    expect(modes[0]?.sdScore).toBeNull();
    expect(modes[0]?.meanAccuracyPct).toBeNull();
    expect(modes[1]?.trend.direction).toBe('improving');
    expect(modes[1]?.bestScore).toBe(1200);
    expect(modes[1]?.meanAccuracyPct).toBeCloseTo(92, 6);
  });
});
