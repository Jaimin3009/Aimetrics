import { generateBlockSchedule } from './protocol.js';
import { DEFAULT_WEIGHTS } from './scoring.js';

export { DEFAULT_WEIGHTS };

export type Preset = 'quick' | 'standard' | 'full';

export type LabWeights = Record<keyof typeof DEFAULT_WEIGHTS, number>;

export function presetCandidates(preset: Preset, current: number): number[] {
  if (!Number.isFinite(current) || current <= 0) {
    throw new Error(`presetCandidates: invalid current ${current}`);
  }

  const rounded = Math.round(current * 100);
  if (rounded <= 0) {
    throw new Error(`presetCandidates: invalid current ${current}`);
  }

  const start = Math.max(1, rounded - 2);
  const standard = Array.from({ length: 5 }, (_, index) => (start + index) / 100);

  if (preset === 'standard') {
    return standard;
  }

  if (preset === 'quick') {
    return standard.filter(value => Math.round(value * 100) !== rounded);
  }

  if (preset === 'full') {
    return Array.from({ length: 8 }, (_, index) => (14 + index) / 100);
  }

  throw new Error(`presetCandidates: unknown preset ${preset as string}`);
}

export interface LabPlan {
  preset: Preset;
  candidates: number[];
  seed: number;
  blind: boolean;
  weights: LabWeights;
  rounds: number;
  schedule: number[][];
  labelMap: Record<string, number>;
  roundSeeds: number[];
}

const PRESET_ROUNDS: Record<Preset, number> = { quick: 2, standard: 3, full: 3 };

function validateCandidates(candidates: number[]): void {
  if (!Array.isArray(candidates) || candidates.length < 2 || candidates.length > 10) {
    throw new RangeError('createLabPlan: candidates must contain 2 to 10 values');
  }
  const cents: number[] = [];
  for (const value of candidates) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new RangeError(`createLabPlan: invalid candidate ${value}`);
    }
    const cent = Math.round(value * 100);
    if (Math.abs(value * 100 - cent) > 1e-6 || cent <= 0) {
      throw new RangeError(`createLabPlan: candidate ${value} is not a hundredth`);
    }
    cents.push(cent);
  }
  if (new Set(cents).size !== cents.length) {
    throw new RangeError('createLabPlan: candidates must be distinct');
  }
}

function validateWeights(weights: LabWeights): LabWeights {
  const expectedKeys = Object.keys(DEFAULT_WEIGHTS);
  const keys = Object.keys(weights);
  if (keys.length !== expectedKeys.length || !expectedKeys.every(key => keys.includes(key))) {
    throw new RangeError(
      `createLabPlan: weights must contain exactly the keys ${expectedKeys.join(', ')}`
    );
  }
  let total = 0;
  for (const key of expectedKeys) {
    const value = weights[key as keyof LabWeights];
    if (!Number.isFinite(value) || value < 0) {
      throw new RangeError(`createLabPlan: weight ${key} must be nonnegative and finite`);
    }
    total += value;
  }
  if (Math.abs(total - 100) > 1e-6) {
    throw new RangeError('createLabPlan: weights must total 100');
  }
  return { ...weights };
}

export function createLabPlan(
  preset: Preset,
  candidates: number[],
  seed: number,
  blind = true,
  weights: LabWeights = DEFAULT_WEIGHTS
): LabPlan {
  validateCandidates(candidates);
  const rounds = PRESET_ROUNDS[preset];
  if (rounds === undefined) {
    throw new RangeError(`createLabPlan: unknown preset ${preset as string}`);
  }
  if (!Number.isFinite(seed)) {
    throw new RangeError(`createLabPlan: invalid seed ${seed}`);
  }
  const cleanWeights = validateWeights(weights);
  const { schedule, labelMap: baseLabelMap } = generateBlockSchedule(candidates, rounds, seed);
  const labelMap: Record<string, number> = blind ? { ...baseLabelMap } : {};
  const roundSeeds: number[] = [];
  for (let r = 0; r < rounds; r++) {
    roundSeeds.push((seed + r) >>> 0);
  }
  return {
    preset,
    candidates: [...candidates],
    seed,
    blind,
    weights: cleanWeights,
    rounds,
    schedule: schedule.map(row => [...row]),
    labelMap,
    roundSeeds,
  };
}
