import type { AnalyticsSessionRecord } from './analytics.js';
import {
  MIN_BLOCK_MINUTES,
  computeDailyStreak,
  detectFatigueInWindow,
  filterLastNDays,
  hasShakyCrosshairWeakness,
  hashPlanString,
  scaleToBudget,
  sessionNormalizedRating,
  type DailyCompletionRecord,
  type DailyStreakSummary,
} from './dailyPlanHelpers.js';
import { createRng } from './prng.js';
import { mean } from './stats.js';

export {
  MIN_BLOCK_MINUTES,
  computeDailyStreak,
  type DailyCompletionRecord,
  type DailyStreakSummary,
} from './dailyPlanHelpers.js';

/** Maximum minutes shifted from strongest to weakest adaptable areas (Section 11.3). */
export const ADAPTATION_MAX_SHIFT_MINUTES = 4;

/** Number of days included in the rolling weakness lookback window (Section 11.3). */
export const WEAKNESS_WINDOW_DAYS = 7;

export interface DailyPlanTemplateBlock {
  readonly id: string;
  readonly modeId: string;
  readonly label: string;
  readonly baseMinutes: number;
  readonly purpose: string;
  readonly isWarmup: boolean;
  readonly adaptable: boolean;
}

/**
 * Default 15-minute daily plan template matching Section 11.3 and registered
 * mode IDs in `apps/desktop/src/components/training/modeCatalog.ts`.
 */
export const DAILY_PLAN_TEMPLATE: readonly DailyPlanTemplateBlock[] = [
  {
    id: 'warmup-gridshot',
    modeId: 'gridshot',
    label: 'Gridshot',
    baseMinutes: 2,
    purpose: 'Warm-up and rhythm activation',
    isWarmup: true,
    adaptable: false,
  },
  {
    id: 'core-microshot',
    modeId: 'microshot',
    label: 'Microshot',
    baseMinutes: 3,
    purpose: 'Small micro-adjustments around crosshair',
    isWarmup: false,
    adaptable: true,
  },
  {
    id: 'core-flick',
    modeId: 'flick',
    label: 'Flick',
    baseMinutes: 3,
    purpose: 'Primary target acquisition speed and stopping',
    isWarmup: false,
    adaptable: true,
  },
  {
    id: 'core-tracking',
    modeId: 'tracking',
    label: 'Tracking',
    baseMinutes: 3,
    purpose: 'Smooth target following and reactivity',
    isWarmup: false,
    adaptable: true,
  },
  {
    id: 'core-stability',
    modeId: 'crosshair-stability',
    label: 'Crosshair Stability',
    baseMinutes: 2,
    purpose: 'Jitter and drift control on head holds',
    isWarmup: false,
    adaptable: true,
  },
  {
    id: 'core-headshot',
    modeId: 'headshot',
    label: 'Headshot',
    baseMinutes: 2,
    purpose: 'First-shot precision on head-sized targets',
    isWarmup: false,
    adaptable: true,
  },
] as const;

export interface DailyPlanBlock {
  id: string;
  modeId: string;
  label: string;
  minutes: number;
  purpose: string;
  isWarmup: boolean;
  deltaMinutes: number;
  reason: string;
  completed: boolean;
}

export interface DailyPlanAdaptationSummary {
  windowDays: number;
  sessionsInWindow: number;
  weakestModeId: string | null;
  strongestModeId: string | null;
  minutesShifted: number;
  shakyCrosshairBonusApplied: boolean;
  fatigueAdjusted: boolean;
  timeBudgetMinutes: number | null;
  notes: string[];
}

export interface DailyPlan {
  planDate: string;
  seed: number;
  totalMinutes: number;
  blocks: DailyPlanBlock[];
  adaptation: DailyPlanAdaptationSummary;
  completedCount: number;
  completionPct: number;
  isComplete: boolean;
  streak: DailyStreakSummary;
}

export interface DailyPlanInput {
  /** Calendar date string in YYYY-MM-DD (injected, never Date.now()). */
  planDate: string;
  sessions: readonly AnalyticsSessionRecord[];
  seed?: number;
  timeBudgetMinutes?: number;
  weaknesses?: readonly string[];
  moduleRatings?: Readonly<Record<string, number>>;
  completedBlockIds?: readonly string[];
  completionHistory?: readonly DailyCompletionRecord[];
  fatigued?: boolean;
}

/** Generates a deterministic daily training plan adapted to the past 7 days (Section 11.3). */
export function generateDailyPlan(input: DailyPlanInput): DailyPlan {
  const {
    planDate,
    sessions,
    seed = hashPlanString(planDate),
    timeBudgetMinutes,
    weaknesses,
    moduleRatings,
    completedBlockIds = [],
    completionHistory = [],
    fatigued,
  } = input;

  if (
    timeBudgetMinutes !== undefined &&
    (!Number.isInteger(timeBudgetMinutes) || timeBudgetMinutes < 1)
  ) {
    throw new RangeError('timeBudgetMinutes must be a positive integer');
  }

  const rng = createRng(seed);
  const windowSessions = filterLastNDays(sessions, planDate, WEAKNESS_WINDOW_DAYS);
  const minutes = DAILY_PLAN_TEMPLATE.map(b => b.baseMinutes);
  const reasons: string[] = DAILY_PLAN_TEMPLATE.map(b =>
    b.isWarmup ? 'Standard warm-up block' : 'Base 15-minute template'
  );
  const notes: string[] = [];

  const ratings = new Map<string, number>();
  for (const block of DAILY_PLAN_TEMPLATE) {
    if (!block.adaptable) continue;
    const explicit = moduleRatings?.[block.modeId];
    if (explicit !== undefined && Number.isFinite(explicit)) {
      ratings.set(block.modeId, Math.min(100, Math.max(0, explicit)));
      continue;
    }
    const modeVals: number[] = [];
    for (const s of windowSessions) {
      if (s.mode !== block.modeId) continue;
      const r = sessionNormalizedRating(s);
      if (r !== null) modeVals.push(r);
    }
    if (modeVals.length > 0) ratings.set(block.modeId, mean(modeVals));
  }

  const tieOrder = new Map<string, number>();
  for (const block of DAILY_PLAN_TEMPLATE) {
    if (block.adaptable) tieOrder.set(block.modeId, rng.next());
  }

  let weakestModeId: string | null = null;
  let strongestModeId: string | null = null;
  let minutesShifted = 0;

  const ratedBlocks = DAILY_PLAN_TEMPLATE.map((b, idx) => ({ b, idx }))
    .filter(item => item.b.adaptable && ratings.has(item.b.modeId))
    .map(item => ({
      idx: item.idx,
      modeId: item.b.modeId,
      rating: ratings.get(item.b.modeId)!,
      tie: tieOrder.get(item.b.modeId) ?? 0,
    }));

  if (ratedBlocks.length >= 2) {
    const asc = [...ratedBlocks].sort((a, b) =>
      a.rating !== b.rating ? a.rating - b.rating : a.tie - b.tie
    );
    const weakest = asc[0]!;
    const strongest = asc[asc.length - 1]!;
    const gap = strongest.rating - weakest.rating;
    if (gap > 0) {
      weakestModeId = weakest.modeId;
      strongestModeId = strongest.modeId;
      const targetShift = Math.min(ADAPTATION_MAX_SHIFT_MINUTES, Math.max(1, Math.round(gap / 10)));
      const donors = [...asc].reverse().filter(d => d.idx !== weakest.idx);
      for (const donor of donors) {
        while (minutesShifted < targetShift && minutes[donor.idx]! > MIN_BLOCK_MINUTES) {
          minutes[donor.idx]! -= 1;
          minutes[weakest.idx]! += 1;
          minutesShifted += 1;
          reasons[donor.idx] =
            `Shifted time to weakest recent area (${weakest.modeId}, ${weakest.rating.toFixed(1)} vs ${donor.rating.toFixed(1)})`;
          reasons[weakest.idx] =
            `Added time as weakest recent area (${weakest.rating.toFixed(1)} over last ${WEAKNESS_WINDOW_DAYS} days)`;
        }
        if (minutesShifted >= targetShift) break;
      }
      if (minutesShifted > 0) {
        notes.push(
          `Moved ${minutesShifted} min toward ${weakestModeId} from strongest recent modules.`
        );
      }
    } else {
      notes.push('Recent module ratings are balanced; kept template durations.');
    }
  } else {
    notes.push('Not enough comparable 7-day module data to shift minutes; using base template.');
  }

  let shakyCrosshairBonusApplied = false;
  if (hasShakyCrosshairWeakness(weaknesses)) {
    const stabIdx = DAILY_PLAN_TEMPLATE.findIndex(b => b.modeId === 'crosshair-stability');
    if (stabIdx !== -1) {
      minutes[stabIdx]! += 1;
      shakyCrosshairBonusApplied = true;
      reasons[stabIdx] =
        minutesShifted > 0 && weakestModeId === 'crosshair-stability'
          ? `${reasons[stabIdx]}; +1 min for shaky crosshair focus`
          : '+1 min default for shaky crosshair focus';
      notes.push('Added +1 min to Crosshair Stability for stated shaky crosshair focus.');
    }
  }

  const fatigueAdjusted = fatigued ?? detectFatigueInWindow(windowSessions);
  let effectiveBudget = timeBudgetMinutes;
  if (fatigueAdjusted) {
    notes.push('Fatigue detected: adjusted to a lighter recovery duration.');
    if (effectiveBudget === undefined) {
      effectiveBudget = Math.max(
        DAILY_PLAN_TEMPLATE.length,
        Math.round(minutes.reduce((a, b) => a + b, 0) * 0.8)
      );
    }
  }

  let included = new Array<boolean>(DAILY_PLAN_TEMPLATE.length).fill(true);
  let finalMinutes = [...minutes];
  if (effectiveBudget !== undefined) {
    const priorityOrder = DAILY_PLAN_TEMPLATE.map((b, idx) => ({
      idx,
      isWarmup: b.isWarmup ? 0 : 1,
      isWeakest: b.modeId === weakestModeId ? 0 : 1,
      isStabilityBonus: shakyCrosshairBonusApplied && b.modeId === 'crosshair-stability' ? 0 : 1,
      tie: tieOrder.get(b.modeId) ?? 0,
    }))
      .sort(
        (a, b) =>
          a.isWarmup - b.isWarmup ||
          a.isWeakest - b.isWeakest ||
          a.isStabilityBonus - b.isStabilityBonus ||
          a.tie - b.tie
      )
      .map(item => item.idx);
    const scaled = scaleToBudget(minutes, effectiveBudget, priorityOrder);
    finalMinutes = scaled.minutes;
    included = scaled.included;
    if (timeBudgetMinutes !== undefined) {
      notes.push(`Scaled plan to ${timeBudgetMinutes} min time budget.`);
    }
  }

  const completedSet = new Set(completedBlockIds);
  const blocks: DailyPlanBlock[] = [];
  for (let i = 0; i < DAILY_PLAN_TEMPLATE.length; i++) {
    if (!included[i]) continue;
    const tpl = DAILY_PLAN_TEMPLATE[i]!;
    const blockMinutes = finalMinutes[i]!;
    blocks.push({
      id: tpl.id,
      modeId: tpl.modeId,
      label: tpl.label,
      minutes: blockMinutes,
      purpose: tpl.purpose,
      isWarmup: tpl.isWarmup,
      deltaMinutes: blockMinutes - tpl.baseMinutes,
      reason: reasons[i]!,
      completed: completedSet.has(tpl.id),
    });
  }

  const totalMinutes = blocks.reduce((sum, b) => sum + b.minutes, 0);
  const completedCount = blocks.filter(b => b.completed).length;
  const completionPct = blocks.length > 0 ? (completedCount / blocks.length) * 100 : 0;
  const isComplete = blocks.length > 0 && completedCount === blocks.length;
  const effectiveHistory: DailyCompletionRecord[] = completionHistory.some(h => h.date === planDate)
    ? completionHistory.map(h =>
        h.date === planDate ? { date: h.date, completed: isComplete } : h
      )
    : [...completionHistory, { date: planDate, completed: isComplete }];

  return {
    planDate,
    seed,
    totalMinutes,
    blocks,
    adaptation: {
      windowDays: WEAKNESS_WINDOW_DAYS,
      sessionsInWindow: windowSessions.length,
      weakestModeId,
      strongestModeId,
      minutesShifted,
      shakyCrosshairBonusApplied,
      fatigueAdjusted,
      timeBudgetMinutes: timeBudgetMinutes ?? null,
      notes,
    },
    completedCount,
    completionPct,
    isComplete,
    streak: computeDailyStreak(planDate, effectiveHistory),
  };
}

/** Pure helper returning a copy of the plan with a block's completion state updated. */
export function setPlanBlockCompleted(
  plan: DailyPlan,
  blockId: string,
  completed: boolean,
  completionHistory: readonly DailyCompletionRecord[] = []
): DailyPlan {
  const blocks = plan.blocks.map(b => (b.id === blockId ? { ...b, completed } : b));
  const completedCount = blocks.filter(b => b.completed).length;
  const completionPct = blocks.length > 0 ? (completedCount / blocks.length) * 100 : 0;
  const isComplete = blocks.length > 0 && completedCount === blocks.length;
  const effectiveHistory: DailyCompletionRecord[] = completionHistory.some(
    h => h.date === plan.planDate
  )
    ? completionHistory.map(h =>
        h.date === plan.planDate ? { date: h.date, completed: isComplete } : h
      )
    : [...completionHistory, { date: plan.planDate, completed: isComplete }];

  return {
    ...plan,
    blocks,
    completedCount,
    completionPct,
    isComplete,
    streak: computeDailyStreak(plan.planDate, effectiveHistory),
  };
}
