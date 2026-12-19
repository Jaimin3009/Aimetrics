import { createRng } from './prng.js';
import { spearman } from './stats.js';

export function williamsDesign(n: number): number[][] {
  if (!Number.isInteger(n) || n < 2) {
    throw new RangeError('Williams design requires integer n >= 2');
  }
  const firstRow: number[] = [];
  for (let i = 0; i < n; i++) {
    firstRow.push(i % 2 === 0 ? i / 2 : n - 1 - (i - 1) / 2);
  }
  const rows: number[][] = [];
  for (let r = 0; r < n; r++) {
    const row: number[] = [];
    for (let c = 0; c < n; c++) {
      const firstRowVal = firstRow[c];
      if (firstRowVal === undefined) continue;
      row.push((firstRowVal + r) % n);
    }
    rows.push(row);
  }
  if (n % 2 === 1) {
    const reversed = rows.map(row => [...row].reverse());
    return [...rows, ...reversed];
  }
  return rows;
}

export function blockOrderForRound(
  design: readonly (readonly number[])[],
  round: number
): number[] {
  const rows = design.length;
  if (rows === 0) {
    return [];
  }
  const row = design[round % rows];
  return row ? [...row] : [];
}

export interface BlockScheduleResult {
  schedule: number[][];
  labelMap: Record<string, number>;
}

export function generateBlockSchedule(
  candidates: readonly number[],
  rounds: number,
  seed: number
): BlockScheduleResult {
  const n = candidates.length;
  if (n < 2) {
    throw new RangeError('At least 2 candidates required');
  }
  const design = williamsDesign(n);
  const schedule: number[][] = [];
  for (let r = 0; r < rounds; r++) {
    schedule.push(blockOrderForRound(design, r));
  }
  const rng = createRng(seed);
  const labels = Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
  const shuffledLabels = rng.shuffle(labels);
  const labelMap: Record<string, number> = {};
  for (let i = 0; i < n; i++) {
    const label = shuffledLabels[i];
    const candidate = candidates[i];
    if (label === undefined || candidate === undefined) continue;
    labelMap[label] = candidate;
  }
  return { schedule, labelMap };
}

export interface FatigueCheckResult {
  rho: number;
  flagged: boolean;
  message?: string;
}

export function fatigueCheck(
  blockIndices: readonly number[],
  blockComposites: readonly number[]
): FatigueCheckResult {
  if (blockIndices.length !== blockComposites.length || blockIndices.length < 2) {
    return { rho: 0, flagged: false };
  }
  const rho = spearman(blockIndices, blockComposites);
  if (!Number.isFinite(rho)) {
    return { rho: 0, flagged: false };
  }
  if (Math.abs(rho) > 0.7) {
    return {
      rho,
      flagged: true,
      message: 'possible practice or fatigue effect',
    };
  }
  return { rho, flagged: false };
}
