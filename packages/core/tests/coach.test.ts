import { describe, it, expect } from 'vitest';
import { generateCoachReport, getLlmExplanationStubStatus } from '../src/coach.js';
import type { AnalyticsSessionRecord } from '../src/analytics.js';

function s(overrides: Partial<AnalyticsSessionRecord> = {}): AnalyticsSessionRecord {
  return {
    id: overrides.id ?? 's-1',
    mode: overrides.mode ?? 'flick',
    startedAt: overrides.startedAt ?? '2026-01-01T10:00:00.000Z',
    score: overrides.score ?? 60,
    ...overrides,
  };
}

describe('coach LLM stub', () => {
  it('stays disabled with explicit consent and no network in Stage 1', () => {
    const stub = getLlmExplanationStubStatus();
    expect(stub.enabled).toBe(false);
    expect(stub.requiresExplicitConsent).toBe(true);
    expect(stub.networkAllowed).toBe(false);
  });
});

describe('generateCoachReport sample-size guard', () => {
  it('reports not enough data yet for 0, 1, and 2 sessions and makes no trend claims', () => {
    for (const count of [0, 1, 2]) {
      const sessions = Array.from({ length: count }, (_, i) =>
        s({ id: `s-${i}`, startedAt: `2026-01-0${i + 1}T10:00:00Z`, score: 50 + i * 20 })
      );
      const report = generateCoachReport({ sessions });
      expect(report.hasEnoughDataForTrends).toBe(false);
      expect(report.totalSessions).toBe(count);
      const guard = report.cards.find(c => c.id === 'insufficient-data');
      expect(guard).toBeDefined();
      expect(guard?.title.toLowerCase()).toContain('not enough data yet');
      expect(guard?.evidence.sampleSize).toBe(count);
      expect(guard?.suggestion.startsWith('Suggestion:')).toBe(true);
      expect(report.cards.some(c => c.id.endsWith('-trend'))).toBe(false);
    }
  });

  it('produces shaky-crosshair-focus card when declared without stability holds', () => {
    const report = generateCoachReport({
      sessions: [],
      weaknesses: ['Shaky crosshair'],
    });
    expect(report.cards.some(c => c.id === 'shaky-crosshair-focus')).toBe(true);
  });
});

describe('generateCoachReport trend rules', () => {
  it('emits improving stability RMS trend with exact evidence and n', () => {
    const sessions = [
      s({
        id: '1',
        mode: 'crosshair-stability',
        startedAt: '2026-01-01T00:00:00Z',
        metrics: { rmsRadialDeg: 0.45 },
      }),
      s({
        id: '2',
        mode: 'crosshair-stability',
        startedAt: '2026-01-02T00:00:00Z',
        metrics: { rmsRadialDeg: 0.35 },
      }),
      s({
        id: '3',
        mode: 'crosshair-stability',
        startedAt: '2026-01-03T00:00:00Z',
        metrics: { rmsRadialDeg: 0.25 },
      }),
      s({
        id: '4',
        mode: 'crosshair-stability',
        startedAt: '2026-01-04T00:00:00Z',
        metrics: { rmsRadialDeg: 0.2 },
      }),
      s({
        id: '5',
        mode: 'crosshair-stability',
        startedAt: '2026-01-05T00:00:00Z',
        metrics: { rmsRadialDeg: 0.15 },
      }),
    ];
    const report = generateCoachReport({ sessions });
    const card = report.cards.find(c => c.id === 'stability-trend');
    expect(card).toBeDefined();
    expect(card?.severity).toBe('positive');
    expect(card?.fact).toContain('0.45° to 0.15°');
    expect(card?.fact).toContain('n = 5');
    expect(card?.evidence.sampleSize).toBe(5);
  });

  it('emits declining flick and precision trend cards', () => {
    const sessions = [
      s({ id: 'f1', mode: 'flick', startedAt: '2026-01-01T00:00:00Z', score: 80 }),
      s({ id: 'f2', mode: 'flick', startedAt: '2026-01-02T00:00:00Z', score: 70 }),
      s({ id: 'f3', mode: 'flick', startedAt: '2026-01-03T00:00:00Z', score: 60 }),
      s({ id: 'p1', mode: 'precision', startedAt: '2026-01-01T01:00:00Z', score: 90 }),
      s({ id: 'p2', mode: 'precision', startedAt: '2026-01-02T01:00:00Z', score: 80 }),
      s({ id: 'p3', mode: 'precision', startedAt: '2026-01-03T01:00:00Z', score: 70 }),
    ];
    const report = generateCoachReport({ sessions });
    expect(report.cards.find(c => c.id === 'flick-trend')?.severity).toBe('warning');
    expect(report.cards.find(c => c.id === 'precision-trend')?.severity).toBe('warning');
  });

  it('detects plateau across 5+ flat sessions and inconsistency for high CV', () => {
    const flatSessions = Array.from({ length: 5 }, (_, i) =>
      s({ id: `flat-${i}`, startedAt: `2026-01-0${i + 1}T00:00:00Z`, score: 70 + (i % 2) * 0.5 })
    );
    expect(
      generateCoachReport({ sessions: flatSessions }).cards.some(c => c.id === 'plateau')
    ).toBe(true);

    const swingSessions = [
      s({ id: 'w1', startedAt: '2026-01-01T00:00:00Z', score: 40 }),
      s({ id: 'w2', startedAt: '2026-01-02T00:00:00Z', score: 95 }),
      s({ id: 'w3', startedAt: '2026-01-03T00:00:00Z', score: 45 }),
      s({ id: 'w4', startedAt: '2026-01-04T00:00:00Z', score: 92 }),
    ];
    expect(
      generateCoachReport({ sessions: swingSessions }).cards.some(c => c.id === 'inconsistency')
    ).toBe(true);
  });

  it('detects fatigue across steadily declining sessions', () => {
    const sessions = [
      s({ id: '1', startedAt: '2026-01-01T00:00:00Z', score: 90 }),
      s({ id: '2', startedAt: '2026-01-01T00:20:00Z', score: 82 }),
      s({ id: '3', startedAt: '2026-01-01T00:40:00Z', score: 74 }),
      s({ id: '4', startedAt: '2026-01-01T01:00:00Z', score: 65 }),
      s({ id: '5', startedAt: '2026-01-01T01:20:00Z', score: 55 }),
    ];
    const card = generateCoachReport({ sessions }).cards.find(c => c.id === 'fatigue-detected');
    expect(card).toBeDefined();
    expect(card?.evidence.sampleSize).toBe(5);
    expect(Number(card?.evidence.metrics['spearmanRho'])).toBeLessThan(-0.7);
  });
});

describe('generateCoachReport diagnostic rules', () => {
  it('distinguishes overshoot bias from undershoot bias', () => {
    const overReport = generateCoachReport({
      sessions: [
        s({
          id: 'o1',
          mode: 'flick',
          metrics: { overshootRatio: 0.65, undershootRatio: 0.15 },
        }),
      ],
    });
    expect(overReport.cards.some(c => c.id === 'overshoot-bias')).toBe(true);
    expect(overReport.cards.some(c => c.id === 'undershoot-bias')).toBe(false);

    const underReport = generateCoachReport({
      sessions: [
        s({
          id: 'u1',
          mode: 'flick',
          metrics: { overshootRatio: 0.1, undershootRatio: 0.62 },
        }),
      ],
    });
    expect(underReport.cards.some(c => c.id === 'undershoot-bias')).toBe(true);
    expect(underReport.cards.some(c => c.id === 'overshoot-bias')).toBe(false);
  });

  it('compares close-range vs medium-range flick scores', () => {
    const report = generateCoachReport({
      sessions: [
        s({ id: 'c1', mode: 'close-range-flick', score: 52 }),
        s({ id: 'm1', mode: 'flick', score: 78 }),
      ],
    });
    const card = report.cards.find(c => c.id === 'close-vs-medium-flick');
    expect(card).toBeDefined();
    expect(card?.fact).toContain('52.0 vs 78.0');
  });

  it('flags high tracking lag and slow reacquisition separately', () => {
    const report = generateCoachReport({
      sessions: [
        s({
          id: 't1',
          mode: 'tracking',
          metrics: { lagMs: 185, meanReacquisitionMs: 420, lostTargetEvents: 6 },
        }),
      ],
    });
    expect(report.cards.some(c => c.id === 'tracking-lag')).toBe(true);
    expect(report.cards.some(c => c.id === 'tracking-reacquisition')).toBe(true);
  });

  it('separates high-frequency jitter from slow drift', () => {
    const jitterReport = generateCoachReport({
      sessions: [
        s({
          id: 'j1',
          mode: 'crosshair-stability',
          metrics: { jitterRmsDeg: 0.14, driftRmsDeg: 0.04 },
        }),
      ],
    });
    expect(jitterReport.cards.some(c => c.id === 'stability-jitter')).toBe(true);
    expect(jitterReport.cards.some(c => c.id === 'stability-drift')).toBe(false);

    const driftReport = generateCoachReport({
      sessions: [
        s({
          id: 'd1',
          mode: 'crosshair-stability',
          metrics: { jitterRmsDeg: 0.03, driftRmsDeg: 0.24 },
        }),
      ],
    });
    expect(driftReport.cards.some(c => c.id === 'stability-drift')).toBe(true);
    expect(driftReport.cards.some(c => c.id === 'stability-jitter')).toBe(false);
  });

  it('flags reflex anticipations and decoy false clicks', () => {
    const report = generateCoachReport({
      sessions: [
        s({
          id: 'r1',
          mode: 'reflex',
          metrics: { anticipationCount: 4, falseClicks: 3 },
        }),
      ],
    });
    expect(report.cards.some(c => c.id === 'reaction-anticipation')).toBe(true);
    expect(report.cards.some(c => c.id === 'reaction-false-clicks')).toBe(true);
  });

  it('reports High, Medium, and Low Sensitivity Lab outcomes', () => {
    const high = generateCoachReport({
      sessions: [],
      sensLabOutcome: {
        confidence: 'High',
        winner: 0.18,
        runnerUp: 0.2,
        gap: 6.2,
        pooledSe: 2.1,
        rounds: 3,
      },
    });
    expect(high.cards.find(c => c.id === 'sens-lab-outcome')?.severity).toBe('positive');

    const med = generateCoachReport({
      sessions: [],
      sensLabOutcome: {
        confidence: 'Medium',
        winner: 0.18,
        runnerUp: 0.2,
        gap: 2.6,
        pooledSe: 2.1,
        rounds: 3,
      },
    });
    expect(med.cards.find(c => c.id === 'sens-lab-outcome')?.severity).toBe('info');

    const low = generateCoachReport({
      sessions: [],
      sensLabOutcome: {
        confidence: 'Low',
        winner: 0.18,
        runnerUp: 0.19,
        gap: 0.7,
        pooledSe: 2.2,
        rounds: 3,
        plateau: [0.18, 0.19, 0.2],
      },
    });
    const lowCard = low.cards.find(c => c.id === 'sens-lab-outcome');
    expect(lowCard?.severity).toBe('warning');
    expect(lowCard?.fact).toContain('Plateau: 0.18, 0.19, 0.20');
  });

  it('never fabricates NaN metrics into cards and sorts deterministically by priority', () => {
    const report = generateCoachReport({
      sessions: [
        s({
          id: 'bad',
          mode: 'tracking',
          score: Number.NaN,
          metrics: { lagMs: Number.NaN, meanReacquisitionMs: Number.POSITIVE_INFINITY },
        }),
      ],
    });
    expect(report.cards.some(c => c.id === 'tracking-lag')).toBe(false);
    expect(report.cards.some(c => c.id === 'tracking-reacquisition')).toBe(false);
    for (let i = 1; i < report.cards.length; i++) {
      expect(report.cards[i - 1]!.priority).toBeGreaterThanOrEqual(report.cards[i]!.priority);
    }
  });
});
