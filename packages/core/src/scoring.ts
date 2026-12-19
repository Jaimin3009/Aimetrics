import { robustNormalize, type RobustNormalizeOptions } from './stats.js';
import { fatigueCheck } from './protocol.js';
import { cmPer360 } from './formulas.js';

export const ALGORITHM_VERSION = 'v1';

export const DEFAULT_WEIGHTS = {
  flick: 20,
  micro: 20,
  stability: 25,
  tracking: 15,
  firstShot: 15,
  consistency: 5,
} as const;

export const PAD_WIDTH_CM = {
  small: 25,
  medium: 32,
  large: 45,
  xl: 90,
  xxl: 100,
} as const;

export type PadSize = keyof typeof PAD_WIDTH_CM;

export interface FeasibilityResult {
  turn180Cm: number;
  padWidthCm: number;
  thresholdCm: number;
  warning?: string;
}

export function feasibilityCheck(cmPer360Val: number, padSize: PadSize): FeasibilityResult {
  const turn180Cm = cmPer360Val / 2;
  const padWidthCm = PAD_WIDTH_CM[padSize];
  const thresholdCm = 0.6 * padWidthCm;
  const warning =
    turn180Cm > thresholdCm ? 'may be uncomfortable for a 180° turn on your pad' : undefined;
  const result: FeasibilityResult = { turn180Cm, padWidthCm, thresholdCm };
  if (warning !== undefined) {
    result.warning = warning;
  }
  return result;
}

export function edgeBiasWarning(
  winnerSens: number,
  testedCandidates: readonly number[]
): string | undefined {
  const sorted = [...testedCandidates].sort((a, b) => a - b);
  if (winnerSens === sorted[0]) {
    return 'Best candidate is the lowest sensitivity tested. Consider extending the range downward and re-testing.';
  }
  if (winnerSens === sorted[sorted.length - 1]) {
    return 'Best candidate is the highest sensitivity tested. Consider extending the range upward and re-testing.';
  }
  return undefined;
}

export interface MetricInput {
  values: readonly number[];
  lowerIsBetter: boolean;
}

export function scoreModule(metrics: readonly MetricInput[]): number[][] {
  if (metrics.length === 0) {
    return [];
  }
  const firstMetric = metrics[0];
  if (!firstMetric) {
    return [];
  }
  const numCandidates = firstMetric.values.length;
  for (const m of metrics) {
    if (m.values.length !== numCandidates) {
      throw new RangeError('All metrics must have the same number of candidate values');
    }
  }
  const normalized: number[][] = [];
  for (const m of metrics) {
    const options: RobustNormalizeOptions = { lowerIsBetter: m.lowerIsBetter };
    normalized.push(robustNormalize(m.values, options));
  }
  const result: number[][] = [];
  for (let c = 0; c < numCandidates; c++) {
    const candidateScores = normalized.map(norm => norm[c] ?? 0);
    result.push(candidateScores);
  }
  return result;
}

export interface CandidateRoundScores {
  candidateSens: number;
  round: number;
  flick: number;
  micro: number;
  stability: number;
  tracking: number;
  firstShot: number;
  consistency: number;
  composite: number;
}

export interface SensitivityRunInput {
  candidates: readonly number[];
  dpi: number;
  padSize: PadSize;
  weights?: Partial<typeof DEFAULT_WEIGHTS>;
  rounds: number;
  roundScores: readonly CandidateRoundScores[];
}

export interface SensitivityAnalysisResult {
  algorithmVersion: string;
  candidates: readonly number[];
  winner: number;
  runnerUp: number | null;
  perCandidate: {
    sens: number;
    mean: number;
    sd: number;
    se: number;
    rounds: number;
  }[];
  plateau: number[];
  winCounts: {
    vsRunnerUp: { winnerWins: number; runnerUpWins: number; ties: number };
    vsEach: { sens: number; winnerWins: number; otherWins: number; ties: number }[];
  };
  pooledSe: number;
  gap: number;
  confidence: 'High' | 'Medium' | 'Low';
  headerText: string;
  message: string;
  warnings: string[];
  feasibility: FeasibilityResult[];
  fatigueCheck: { rho: number; flagged: boolean; message?: string };
  sampleCounts: {
    flick: number;
    micro: number;
    stability: number;
    tracking: number;
    firstShot: number;
    consistency: number;
  };
  summaryNumbers: {
    winnerMean: number;
    winnerSe: number;
    gap: number;
    pooledSe: number;
    rounds: number;
  };
}

export function analyzeSensitivityRun(input: SensitivityRunInput): SensitivityAnalysisResult {
  const weights = { ...DEFAULT_WEIGHTS, ...input.weights };
  const weightSum = Object.values(weights).reduce((a, b) => a + b, 0);
  if (Math.abs(weightSum - 100) > 0.001) {
    throw new RangeError('Weights must sum to 100');
  }

  const { candidates, dpi, padSize, rounds, roundScores } = input;

  const perCandidate = candidates.map(sens => {
    const scores = roundScores.filter(rs => rs.candidateSens === sens);
    const composites = scores.map(s => s.composite);
    const mean = composites.reduce((a, b) => a + b, 0) / composites.length;
    const variance =
      composites.length > 1
        ? composites.reduce((a, b) => a + (b - mean) ** 2, 0) / (composites.length - 1)
        : 0;
    const sd = Math.sqrt(variance);
    const se = composites.length > 0 ? sd / Math.sqrt(composites.length) : 0;
    return { sens, mean, sd, se, rounds: composites.length };
  });

  perCandidate.sort((a, b) => b.mean - a.mean);
  const firstCandidate = perCandidate[0];
  if (!firstCandidate) {
    throw new RangeError('No candidates provided');
  }
  const winner = firstCandidate.sens;
  const runnerUp = perCandidate.length > 1 ? (perCandidate[1]?.sens ?? null) : null;

  const winnerStats = perCandidate.find(p => p.sens === winner);
  const runnerUpStats = runnerUp !== null ? perCandidate.find(p => p.sens === runnerUp) : null;
  if (!winnerStats) {
    throw new RangeError('Winner stats not found');
  }

  const seThreshold = winnerStats.se;
  const plateau = perCandidate
    .filter(p => Math.abs(p.mean - winnerStats.mean) <= seThreshold)
    .map(p => p.sens);

  const winCounts = {
    vsRunnerUp: { winnerWins: 0, runnerUpWins: 0, ties: 0 },
    vsEach: [] as { sens: number; winnerWins: number; otherWins: number; ties: number }[],
  };

  for (const otherSens of candidates) {
    if (otherSens === winner) continue;
    let wWins = 0;
    let oWins = 0;
    let ties = 0;
    for (let r = 0; r < rounds; r++) {
      const wScore = roundScores.find(
        rs => rs.candidateSens === winner && rs.round === r
      )?.composite;
      const oScore = roundScores.find(
        rs => rs.candidateSens === otherSens && rs.round === r
      )?.composite;
      if (wScore === undefined || oScore === undefined) continue;
      if (wScore > oScore) wWins++;
      else if (oScore > wScore) oWins++;
      else ties++;
    }
    if (otherSens === runnerUp) {
      winCounts.vsRunnerUp = { winnerWins: wWins, runnerUpWins: oWins, ties };
    }
    winCounts.vsEach.push({
      sens: otherSens,
      winnerWins: wWins,
      otherWins: oWins,
      ties,
    });
  }

  let pooledSe = 0;
  if (runnerUpStats) {
    pooledSe = Math.sqrt(winnerStats.se ** 2 + runnerUpStats.se ** 2);
  }
  const gap = runnerUpStats ? winnerStats.mean - runnerUpStats.mean : 0;

  let confidence: 'High' | 'Medium' | 'Low';
  let headerText: string;
  let message: string;

  const winnerBeatRunnerUpInAllButOne = winCounts.vsRunnerUp.winnerWins >= rounds - 1;

  if (rounds >= 3 && gap >= 1.5 * pooledSe && winnerBeatRunnerUpInAllButOne) {
    confidence = 'High';
    headerText = 'WE FOUND YOUR BEST-PERFORMING SENSITIVITY.';
    message = `Winner ${winner} beats runner-up ${runnerUp} by ${gap.toFixed(
      2
    )} (>= 1.5 × pooled SE ${pooledSe.toFixed(2)}), winning ${winCounts.vsRunnerUp.winnerWins}/${rounds} rounds.`;
  } else if (gap >= 1.0 * pooledSe && winCounts.vsRunnerUp.winnerWins / rounds >= 0.6) {
    confidence = 'Medium';
    headerText = 'WE FOUND YOUR BEST-PERFORMING SENSITIVITY.';
    message = `Winner ${winner} beats runner-up ${runnerUp} by ${gap.toFixed(
      2
    )} (>= 1.0 × pooled SE ${pooledSe.toFixed(2)}), winning ${winCounts.vsRunnerUp.winnerWins}/${rounds} rounds (>= 60%).`;
  } else {
    confidence = 'Low';
    headerText = 'NO CLEAR WINNER YET.';
    message = 'No clear winner. These settings performed similarly within the noise of this test';
  }

  const warnings: string[] = [];
  const feasibility = candidates.map(sens => {
    const cmPer360Val = cmPer360(dpi, sens);
    const result = feasibilityCheck(cmPer360Val, padSize);
    if (result.warning) {
      warnings.push(`Sensitivity ${sens}: ${result.warning}`);
    }
    return result;
  });

  const edgeBias = edgeBiasWarning(winner, candidates);
  if (edgeBias) {
    warnings.push(edgeBias);
  }

  let fatigueRho = 0;
  let fatigueFlagged = false;
  let fatigueMessage: string | undefined;
  for (const sens of candidates) {
    const scores = roundScores
      .filter(rs => rs.candidateSens === sens)
      .sort((a, b) => a.round - b.round);
    if (scores.length < 2) continue;
    const indices = scores.map((_, i) => i);
    const composites = scores.map(s => s.composite);
    const fc = fatigueCheck(indices, composites);
    if (fc.flagged && Math.abs(fc.rho) > Math.abs(fatigueRho)) {
      fatigueRho = fc.rho;
      fatigueFlagged = true;
      fatigueMessage = fc.message;
    }
  }
  if (fatigueFlagged) {
    warnings.push(fatigueMessage!);
  }

  const sampleCounts = {
    flick: rounds,
    micro: rounds,
    stability: rounds,
    tracking: rounds,
    firstShot: rounds,
    consistency: rounds,
  };

  const fatigueCheckResult: { rho: number; flagged: boolean; message?: string } = {
    rho: fatigueRho,
    flagged: fatigueFlagged,
  };
  if (fatigueMessage !== undefined) {
    fatigueCheckResult.message = fatigueMessage;
  }

  return {
    algorithmVersion: ALGORITHM_VERSION,
    candidates,
    winner,
    runnerUp,
    perCandidate: perCandidate.map(p => ({
      sens: p.sens,
      mean: p.mean,
      sd: p.sd,
      se: p.se,
      rounds: p.rounds,
    })),
    plateau,
    winCounts,
    pooledSe,
    gap,
    confidence,
    headerText,
    message,
    warnings,
    feasibility,
    fatigueCheck: fatigueCheckResult,
    sampleCounts,
    summaryNumbers: {
      winnerMean: winnerStats.mean,
      winnerSe: winnerStats.se,
      gap,
      pooledSe,
      rounds,
    },
  };
}
