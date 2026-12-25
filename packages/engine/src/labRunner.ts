import type { LabPlan } from '@valo-sens-lab/core';

export type LabPhase = 'active' | 'rest' | 'paused' | 'completed' | 'abandoned';

export type LabStepKind = 'practice' | 'flick' | 'micro' | 'stability' | 'tracking' | 'headshot';

const FLICK_BANDS = ['short', 'medium', 'long'] as const;
const FLICK_SIZES = ['M', 'S'] as const;
const MICRO_SIZES = ['XS', 'S'] as const;
const HEADSHOT_DISTANCES = ['5m', '15m', '30m'] as const;

type FlickBand = (typeof FLICK_BANDS)[number];
type FlickSize = (typeof FLICK_SIZES)[number];
type MicroSize = (typeof MICRO_SIZES)[number];
type HeadshotDistance = (typeof HEADSHOT_DISTANCES)[number];

interface LabStepBase {
  seed: number;
  sens: number;
  durationMs: number;
  record: boolean;
  blockIndex: number;
  stepIndex: number;
}

export type LabStep =
  | ({ kind: 'practice' } & LabStepBase & { distanceBand: 'short'; size: 'M'; direction: 'any' })
  | ({ kind: 'flick' } & LabStepBase & {
        size: FlickSize;
        distanceBand: FlickBand;
        direction: 'any';
      })
  | ({ kind: 'micro' } & LabStepBase & { size: MicroSize; clusterRadiusDeg: 6 })
  | ({ kind: 'stability' } & LabStepBase & { distance: 'head15m' })
  | ({ kind: 'tracking' } & LabStepBase & { speed: 'medium'; radiusDeg: 0.9 })
  | ({ kind: 'headshot' } & LabStepBase & { distance: HeadshotDistance });

export type LabEvent =
  | { type: 'finish'; elapsedMs: number }
  | { type: 'rest'; elapsedMs: number }
  | { type: 'skip' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'abandon' };

export interface LabRunState {
  plan: LabPlan;
  blockIndex: number;
  stepIndex: number;
  phase: LabPhase;
  restMs: number;
  pausedPhase?: 'active' | 'rest';
}

const STEPS_PER_BLOCK = 66;

function makeStep(stepIndex: number, seed: number, sens: number, blockIndex: number): LabStep {
  const base: LabStepBase = { seed, sens, durationMs: 0, record: true, blockIndex, stepIndex };
  if (stepIndex === 0) {
    return {
      ...base,
      kind: 'practice',
      durationMs: 8000,
      record: false,
      distanceBand: 'short',
      size: 'M',
      direction: 'any',
    };
  }
  if (stepIndex <= 20) {
    const i = stepIndex - 1;
    return {
      ...base,
      kind: 'flick',
      size: FLICK_SIZES[i % 2]!,
      distanceBand: FLICK_BANDS[i % 3]!,
      direction: 'any',
    };
  }
  if (stepIndex <= 40) {
    const i = stepIndex - 21;
    return { ...base, kind: 'micro', size: MICRO_SIZES[i % 2]!, clusterRadiusDeg: 6 };
  }
  if (stepIndex <= 43) {
    return { ...base, kind: 'stability', durationMs: 5000, distance: 'head15m' };
  }
  if (stepIndex <= 45) {
    return { ...base, kind: 'tracking', durationMs: 10000, speed: 'medium', radiusDeg: 0.9 };
  }
  const i = stepIndex - 46;
  return { ...base, kind: 'headshot', distance: HEADSHOT_DISTANCES[i % 3]! };
}

export function startRun(plan: LabPlan): LabRunState {
  return { plan, blockIndex: 0, stepIndex: 0, phase: 'active', restMs: 0 };
}

export function stepFor(state: LabRunState): LabStep | null {
  if (state.phase !== 'active') return null;
  const { plan, blockIndex } = state;
  const round = Math.floor(blockIndex / plan.candidates.length);
  const ci = plan.schedule[round]?.[blockIndex % plan.candidates.length];
  const seed = plan.roundSeeds[round];
  const sens = ci === undefined ? undefined : plan.candidates[ci];
  if (seed === undefined || sens === undefined) return null;
  return makeStep(state.stepIndex, seed, sens, blockIndex);
}

export function advance(state: LabRunState, event: LabEvent): LabRunState {
  if (state.phase === 'completed' || state.phase === 'abandoned') return state;

  switch (event.type) {
    case 'abandon':
      return { ...state, phase: 'abandoned' };
    case 'pause':
      if (state.phase === 'active' || state.phase === 'rest') {
        return { ...state, phase: 'paused', pausedPhase: state.phase };
      }
      return state;
    case 'resume':
      if (state.phase === 'paused') {
        return { ...state, phase: state.pausedPhase ?? 'active' };
      }
      return state;
    case 'finish': {
      if (state.phase !== 'active') return state;
      if (!Number.isFinite(event.elapsedMs) || event.elapsedMs < 0) return state;
      const step = stepFor(state);
      if (!step) return state;
      if (step.durationMs > 0 && event.elapsedMs < step.durationMs) return state;
      let blockIndex = state.blockIndex;
      let stepIndex = state.stepIndex + 1;
      if (stepIndex >= STEPS_PER_BLOCK) {
        blockIndex++;
        stepIndex = 0;
        const blockCount = state.plan.schedule.length * state.plan.candidates.length;
        if (blockIndex >= blockCount) {
          return { ...state, blockIndex, stepIndex, phase: 'completed', restMs: 0 };
        }
        return { ...state, blockIndex, stepIndex, phase: 'rest', restMs: 0 };
      }
      return { ...state, blockIndex, stepIndex, restMs: 0 };
    }
    case 'rest': {
      if (state.phase !== 'rest') return state;
      if (!Number.isFinite(event.elapsedMs) || event.elapsedMs < 0) return state;
      const restMs = state.restMs + event.elapsedMs;
      if (restMs >= 20000) return { ...state, phase: 'active', restMs: 0 };
      return { ...state, restMs };
    }
    case 'skip':
      if (state.phase !== 'rest') return state;
      if (state.restMs >= 10000) return { ...state, phase: 'active', restMs: 0 };
      return state;
    default:
      return state;
  }
}
