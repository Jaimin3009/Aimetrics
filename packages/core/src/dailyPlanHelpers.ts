import {
  extractMetricValue,
  sortSessionsChronologically,
  utcDayKey,
  type AnalyticsSessionRecord,
} from './analytics.js';
import { fatigueCheck } from './protocol.js';
import { mean } from './stats.js';

export const MIN_BLOCK_MINUTES = 1;
export const MS_PER_DAY = 86_400_000;

export interface DailyCompletionRecord {
  date: string;
  completed: boolean;
}

export interface DailyStreakSummary {
  currentDays: number;
  longestDays: number;
  completedToday: boolean;
  message: string;
}

export function parseDayMs(day: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const ms = Date.parse(`${day}T00:00:00.000Z`);
  return Number.isFinite(ms) ? ms : null;
}

export function hashPlanString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function hasShakyCrosshairWeakness(weaknesses: readonly string[] | undefined): boolean {
  return weaknesses ? weaknesses.some(w => w.toLowerCase().includes('shaky crosshair')) : false;
}

/**
 * Extracts a comparable 0..100 performance rating without mixing raw score
 * scales (e.g. Gridshot ~60,000 vs Tracking 0..100%).
 */
export function sessionNormalizedRating(session: AnalyticsSessionRecord): number | null {
  const candidates: number[] = [];
  if (session.mode === 'crosshair-stability') {
    const stability = extractMetricValue(session, 'stabilityScore');
    if (stability !== null) candidates.push(stability);
  } else if (session.mode === 'tracking') {
    const tot = extractMetricValue(session, 'timeOnTargetPct');
    if (tot !== null) candidates.push(tot);
  } else if (session.mode === 'headshot') {
    const fs = extractMetricValue(session, 'firstShotHitRatePct');
    if (fs !== null) candidates.push(fs);
  }
  const acc = extractMetricValue(session, 'accuracyPct');
  if (acc !== null) candidates.push(acc);
  if (candidates.length === 0 && Number.isFinite(session.score)) {
    if (session.score >= 0 && session.score <= 100) candidates.push(session.score);
  }
  if (candidates.length === 0) return null;
  return Math.min(100, Math.max(0, mean(candidates)));
}

export function filterLastNDays(
  sessions: readonly AnalyticsSessionRecord[],
  planDate: string,
  days: number
): AnalyticsSessionRecord[] {
  const endMs = parseDayMs(planDate);
  if (endMs === null) return sortSessionsChronologically(sessions);
  const startMs = endMs - (days - 1) * MS_PER_DAY;
  return sortSessionsChronologically(sessions).filter(session => {
    const day = utcDayKey(session.startedAt);
    if (day === null) return false;
    const ms = parseDayMs(day);
    return ms !== null && ms >= startMs && ms <= endMs;
  });
}

export function detectFatigueInWindow(sessions: readonly AnalyticsSessionRecord[]): boolean {
  const scored = sessions.filter(s => Number.isFinite(s.score));
  if (scored.length < 4) return false;
  const fc = fatigueCheck(
    scored.map((_, i) => i),
    scored.map(s => s.score)
  );
  return fc.flagged && fc.rho < -0.7;
}

/** Scales integer block durations to match targetBudget exactly while keeping every block >= 1 min. */
export function scaleToBudget(
  minutes: number[],
  targetBudget: number,
  priorityOrder: readonly number[]
): { minutes: number[]; included: boolean[] } {
  const n = minutes.length;
  const included = new Array<boolean>(n).fill(true);

  if (targetBudget < n) {
    included.fill(false);
    const result = new Array<number>(n).fill(0);
    const count = Math.max(1, targetBudget);
    for (let i = 0; i < Math.min(count, priorityOrder.length); i++) {
      const idx = priorityOrder[i]!;
      included[idx] = true;
      result[idx] = MIN_BLOCK_MINUTES;
    }
    return { minutes: result, included };
  }

  const currentTotal = minutes.reduce((a, b) => a + b, 0);
  if (currentTotal === targetBudget || currentTotal <= 0) {
    return { minutes: [...minutes], included };
  }

  const base = new Array<number>(n).fill(MIN_BLOCK_MINUTES);
  const remaining = targetBudget - n;
  const extraWeights = minutes.map(m => Math.max(0.25, m - MIN_BLOCK_MINUTES));
  const extraSum = extraWeights.reduce((a, b) => a + b, 0);
  const exact = extraWeights.map(w => (remaining * w) / extraSum);
  const floored = exact.map(v => Math.floor(v));
  const leftover = remaining - floored.reduce((a, b) => a + b, 0);

  const order = exact
    .map((val, idx) => ({ idx, frac: val - floored[idx]! }))
    .sort((a, b) => (b.frac !== a.frac ? b.frac - a.frac : a.idx - b.idx));
  for (let i = 0; i < leftover; i++) {
    floored[order[i % n]!.idx]! += 1;
  }

  return { minutes: base.map((b, i) => b + floored[i]!), included };
}

/** Computes a neutral, non-guilt completion streak from daily completion history. */
export function computeDailyStreak(
  planDate: string,
  history: readonly DailyCompletionRecord[]
): DailyStreakSummary {
  const completedDays = new Set<string>();
  for (const entry of history) {
    if (entry.completed && parseDayMs(entry.date) !== null) completedDays.add(entry.date);
  }
  const todayMs = parseDayMs(planDate);
  const completedToday = completedDays.has(planDate);

  let currentDays = 0;
  if (todayMs !== null) {
    let cursorMs = completedToday ? todayMs : todayMs - MS_PER_DAY;
    while (completedDays.has(new Date(cursorMs).toISOString().slice(0, 10))) {
      currentDays++;
      cursorMs -= MS_PER_DAY;
    }
  }

  let longestDays = 0;
  let run = 0;
  let prevMs: number | null = null;
  for (const day of [...completedDays].sort()) {
    const ms = parseDayMs(day)!;
    run = prevMs !== null && ms - prevMs === MS_PER_DAY ? run + 1 : 1;
    if (run > longestDays) longestDays = run;
    prevMs = ms;
  }

  const message =
    currentDays === 0
      ? 'No active streak yet — start whenever you are ready.'
      : currentDays === 1
        ? '1 day completed.'
        : `${currentDays}-day streak active.`;

  return { currentDays, longestDays, completedToday, message };
}
