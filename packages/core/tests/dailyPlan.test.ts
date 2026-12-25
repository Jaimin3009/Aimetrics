import { describe, it, expect } from 'vitest';
import {
  ADAPTATION_MAX_SHIFT_MINUTES,
  DAILY_PLAN_TEMPLATE,
  MIN_BLOCK_MINUTES,
  computeDailyStreak,
  generateDailyPlan,
  setPlanBlockCompleted,
} from '../src/dailyPlan.js';
import type { AnalyticsSessionRecord } from '../src/analytics.js';

const VALID_MODE_IDS = new Set([
  'gridshot',
  'microshot',
  'flick',
  'precision',
  'tracking',
  'headshot',
  'reflex',
  'crosshair-stability',
  'sixshot',
  'moving-target',
  'close-range-flick',
  'target-switching',
  'valorant-practice',
]);

function s(overrides: Partial<AnalyticsSessionRecord> = {}): AnalyticsSessionRecord {
  return {
    id: overrides.id ?? 's-1',
    mode: overrides.mode ?? 'flick',
    startedAt: overrides.startedAt ?? '2026-01-10T10:00:00.000Z',
    score: overrides.score ?? 50,
    ...overrides,
  };
}

describe('DAILY_PLAN_TEMPLATE', () => {
  it('matches Section 11.3 exact 15-minute template and valid registered mode IDs', () => {
    const total = DAILY_PLAN_TEMPLATE.reduce((acc, b) => acc + b.baseMinutes, 0);
    expect(total).toBe(15);
    expect(DAILY_PLAN_TEMPLATE.map(b => [b.modeId, b.baseMinutes])).toEqual([
      ['gridshot', 2],
      ['microshot', 3],
      ['flick', 3],
      ['tracking', 3],
      ['crosshair-stability', 2],
      ['headshot', 2],
    ]);
    for (const block of DAILY_PLAN_TEMPLATE) {
      expect(VALID_MODE_IDS.has(block.modeId)).toBe(true);
    }
  });
});

describe('generateDailyPlan adaptation', () => {
  it('returns base 15-minute template with 0 sessions', () => {
    const plan = generateDailyPlan({ planDate: '2026-01-10', sessions: [] });
    expect(plan.totalMinutes).toBe(15);
    expect(plan.blocks).toHaveLength(6);
    expect(plan.adaptation.minutesShifted).toBe(0);
    expect(plan.adaptation.weakestModeId).toBeNull();
    expect(plan.isComplete).toBe(false);
    expect(plan.completionPct).toBe(0);
  });

  it('shifts up to 4 minutes from strongest to weakest over the last 7 days without going below 1 min', () => {
    const sessions: AnalyticsSessionRecord[] = [
      s({
        id: '1',
        mode: 'microshot',
        startedAt: '2026-01-08T10:00:00Z',
        score: 95,
        accuracyPct: 95,
      }),
      s({ id: '2', mode: 'flick', startedAt: '2026-01-08T11:00:00Z', score: 90, accuracyPct: 90 }),
      s({
        id: '3',
        mode: 'crosshair-stability',
        startedAt: '2026-01-09T10:00:00Z',
        score: 25,
        metrics: { stabilityScore: 25 },
      }),
      // Outside 7-day window — must be ignored!
      s({
        id: 'old',
        mode: 'tracking',
        startedAt: '2025-12-20T10:00:00Z',
        score: 1,
        metrics: { timeOnTargetPct: 1 },
      }),
    ];

    const plan = generateDailyPlan({ planDate: '2026-01-10', sessions, seed: 42 });
    expect(plan.adaptation.sessionsInWindow).toBe(3);
    expect(plan.adaptation.weakestModeId).toBe('crosshair-stability');
    expect(plan.adaptation.strongestModeId).toBe('microshot');
    expect(plan.adaptation.minutesShifted).toBe(ADAPTATION_MAX_SHIFT_MINUTES);
    expect(plan.totalMinutes).toBe(15);

    const stability = plan.blocks.find(b => b.modeId === 'crosshair-stability')!;
    expect(stability.minutes).toBe(6);
    expect(stability.deltaMinutes).toBe(4);
    for (const block of plan.blocks) {
      expect(block.minutes).toBeGreaterThanOrEqual(MIN_BLOCK_MINUTES);
    }
  });

  it('adds +1 minute to Crosshair Stability when profile weakness lists shaky crosshair', () => {
    const plan = generateDailyPlan({
      planDate: '2026-01-10',
      sessions: [],
      weaknesses: ['Shaky crosshair'],
    });
    expect(plan.adaptation.shakyCrosshairBonusApplied).toBe(true);
    expect(plan.totalMinutes).toBe(16);
    const stability = plan.blocks.find(b => b.modeId === 'crosshair-stability')!;
    expect(stability.minutes).toBe(3);
    expect(stability.deltaMinutes).toBe(1);
  });

  it('adapts deterministically across identical seeds and dates', () => {
    const ratings = {
      microshot: 60,
      flick: 60,
      tracking: 60,
      'crosshair-stability': 60,
      headshot: 60,
    };
    const a = generateDailyPlan({
      planDate: '2026-01-10',
      sessions: [],
      moduleRatings: ratings,
      seed: 7,
    });
    const b = generateDailyPlan({
      planDate: '2026-01-10',
      sessions: [],
      moduleRatings: ratings,
      seed: 7,
    });
    expect(a).toEqual(b);
    expect(a.adaptation.minutesShifted).toBe(0);
  });

  it('scales cleanly to custom time budgets (larger and smaller than 6 blocks)', () => {
    const large = generateDailyPlan({
      planDate: '2026-01-10',
      sessions: [],
      timeBudgetMinutes: 30,
    });
    expect(large.totalMinutes).toBe(30);
    expect(large.blocks).toHaveLength(6);
    for (const b of large.blocks) {
      expect(b.minutes).toBeGreaterThanOrEqual(MIN_BLOCK_MINUTES);
    }

    const tiny = generateDailyPlan({
      planDate: '2026-01-10',
      sessions: [],
      timeBudgetMinutes: 3,
      moduleRatings: { tracking: 20, flick: 90 },
    });
    expect(tiny.totalMinutes).toBe(3);
    expect(tiny.blocks).toHaveLength(3);
    expect(tiny.blocks.some(b => b.modeId === 'gridshot')).toBe(true);
    expect(tiny.blocks.some(b => b.modeId === 'tracking')).toBe(true);
  });

  it('throws on invalid timeBudgetMinutes', () => {
    expect(() =>
      generateDailyPlan({ planDate: '2026-01-10', sessions: [], timeBudgetMinutes: 0 })
    ).toThrow(RangeError);
    expect(() =>
      generateDailyPlan({ planDate: '2026-01-10', sessions: [], timeBudgetMinutes: 12.5 })
    ).toThrow(RangeError);
  });

  it('reduces plan duration when fatigue is detected', () => {
    const fatiguedSessions = [
      s({ id: '1', startedAt: '2026-01-10T08:00:00Z', score: 90 }),
      s({ id: '2', startedAt: '2026-01-10T08:30:00Z', score: 80 }),
      s({ id: '3', startedAt: '2026-01-10T09:00:00Z', score: 70 }),
      s({ id: '4', startedAt: '2026-01-10T09:30:00Z', score: 60 }),
    ];
    const plan = generateDailyPlan({ planDate: '2026-01-10', sessions: fatiguedSessions });
    expect(plan.adaptation.fatigueAdjusted).toBe(true);
    expect(plan.totalMinutes).toBeLessThan(15);
    for (const b of plan.blocks) {
      expect(b.minutes).toBeGreaterThanOrEqual(MIN_BLOCK_MINUTES);
    }
  });
});

describe('completion tracking and non-guilt streaks', () => {
  it('updates block completion and advances streak when all blocks complete', () => {
    const history = [
      { date: '2026-01-08', completed: true },
      { date: '2026-01-09', completed: true },
    ];
    let plan = generateDailyPlan({
      planDate: '2026-01-10',
      sessions: [],
      completionHistory: history,
    });
    expect(plan.streak.currentDays).toBe(2);
    expect(plan.streak.completedToday).toBe(false);

    for (const block of plan.blocks) {
      plan = setPlanBlockCompleted(plan, block.id, true, history);
    }
    expect(plan.isComplete).toBe(true);
    expect(plan.completionPct).toBe(100);
    expect(plan.streak.currentDays).toBe(3);
    expect(plan.streak.longestDays).toBe(3);
    expect(plan.streak.completedToday).toBe(true);
    expect(plan.streak.message).toBe('3-day streak active.');
  });

  it('computes neutral messages for 0-day and 1-day streaks without guilt wording', () => {
    const zero = computeDailyStreak('2026-01-10', []);
    expect(zero.currentDays).toBe(0);
    expect(zero.message.toLowerCase()).not.toContain('lost');
    expect(zero.message.toLowerCase()).not.toContain('failed');

    const one = computeDailyStreak('2026-01-10', [{ date: '2026-01-10', completed: true }]);
    expect(one.currentDays).toBe(1);
    expect(one.message).toBe('1 day completed.');
  });
});
