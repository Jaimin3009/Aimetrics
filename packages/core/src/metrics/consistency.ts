import { cv, sd } from '../stats.js';

export function computeBlockConsistency(
  ttkValuesMs: readonly number[],
  normalizedErrors: readonly number[]
): { ttkCv: number; errorCv: number } {
  const ttkCv = ttkValuesMs.length >= 2 ? cv(ttkValuesMs) : NaN;
  const errorCv = normalizedErrors.length >= 2 ? cv(normalizedErrors) : NaN;
  return { ttkCv, errorCv };
}

export function computeCrossRoundConsistency(roundModuleScores: readonly number[]): {
  roundSd: number;
} {
  const roundSd = roundModuleScores.length >= 2 ? sd(roundModuleScores, true) : NaN;
  return { roundSd };
}
