import { mean as statsMean, sd } from '../stats.js';

export interface ReactionTrialInput {
  reactionTimesMs: readonly number[];
  falseClicks: number;
  anticipationThresholdMs?: number;
}

export interface ReactionMetrics {
  validCount: number;
  anticipationCount: number;
  falseClicks: number;
  meanMs: number | null;
  bestMs: number | null;
  worstMs: number | null;
  sdMs: number | null;
}

export function computeReactionMetrics(input: ReactionTrialInput): ReactionMetrics {
  const { reactionTimesMs, falseClicks, anticipationThresholdMs = 100 } = input;

  const validTimes: number[] = [];
  let anticipationCount = 0;

  for (const rt of reactionTimesMs) {
    if (rt < anticipationThresholdMs) {
      anticipationCount++;
    } else {
      validTimes.push(rt);
    }
  }

  const validCount = validTimes.length;

  let meanMs: number | null = null;
  let bestMs: number | null = null;
  let worstMs: number | null = null;
  let sdMs: number | null = null;

  if (validCount > 0) {
    meanMs = statsMean(validTimes);
    bestMs = Math.min(...validTimes);
    worstMs = Math.max(...validTimes);
    sdMs = validCount >= 2 ? sd(validTimes, true) : null;
  }

  return {
    validCount,
    anticipationCount,
    falseClicks,
    meanMs,
    bestMs,
    worstMs,
    sdMs,
  };
}
