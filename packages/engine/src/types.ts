import type { SeededRng } from '@valo-sens-lab/core';

export const ENGINE_VERSION = '0.1.0';

export const DEFAULT_YAW_DEG_PER_COUNT = 0.07;
export const DEFAULT_COUNTDOWN_MS = 3000;

export type SessionPhase =
  'idle' | 'countdown' | 'running' | 'paused' | 'finished' | 'results' | 'aborted';

export interface EngineMoveEvent {
  readonly type: 'move';
  readonly t: number;
  readonly dx: number;
  readonly dy: number;
}

export interface EngineDownEvent {
  readonly type: 'down';
  readonly t: number;
  readonly button: number;
}

export type EngineInputEvent = EngineMoveEvent | EngineDownEvent;

export interface TargetRadiusPresets {
  readonly XL: number;
  readonly L: number;
  readonly M: number;
  readonly S: number;
  readonly XS: number;
  readonly head2m: number;
  readonly head5m: number;
  readonly head15m: number;
  readonly head30m: number;
}

export const TARGET_RADIUS_PRESETS: TargetRadiusPresets = {
  XL: 2.0,
  L: 1.4,
  M: 0.9,
  S: 0.55,
  XS: 0.35,
  head2m: 3.43,
  head5m: 1.37,
  head15m: 0.46,
  head30m: 0.23,
};

export interface SessionConfig {
  readonly modeId: string;
  readonly seed: number;
  readonly sens: number;
  readonly countScale: number;
  readonly hfovDeg: number;
  readonly invertY: boolean;
  readonly yawDegPerCount?: number;
  readonly countdownMs?: number;
  readonly durationMs: number;
  readonly refreshHz: number;
  readonly inputMode: 'unadjusted' | 'adjusted';
}

export interface ActiveTarget {
  readonly targetId: string;
  readonly yawDeg: number;
  readonly pitchDeg: number;
  readonly rDeg: number;
  readonly visibleAtMs: number | null;
}

export interface TargetSpawn {
  readonly targetId: string;
  readonly yawDeg: number;
  readonly pitchDeg: number;
  readonly rDeg: number;
}

export interface ModeTargetDelta {
  readonly remove: readonly string[];
  readonly add: readonly TargetSpawn[];
}

export interface AimModeDefinition {
  readonly modeId: string;
  readonly defaultDurationMs: number;
  spawnInitial(rng: SeededRng, config: SessionConfig, nowActiveMs: number): readonly TargetSpawn[];
  onHit(
    targetId: string,
    rng: SeededRng,
    config: SessionConfig,
    nowActiveMs: number
  ): ModeTargetDelta;
  onMiss(config: SessionConfig, nowActiveMs: number): ModeTargetDelta;
  onTimeout(targetId: string, config: SessionConfig, nowActiveMs: number): ModeTargetDelta;
  isComplete(activeMs: number, durationMs: number): boolean;
  computeScore(hits: number, misses: number): number;
}

export interface TrialOutcomeMetrics {
  readonly ttkMs: number | null;
  readonly angularDistanceDeg: number | null;
}

export interface TrialOutcomeRecord {
  readonly idx: number;
  readonly outcome: 'hit' | 'miss' | 'timeout' | 'invalid';
  readonly targetYawDeg: number;
  readonly targetPitchDeg: number;
  readonly targetRDeg: number;
  readonly shotYawDeg: number | null;
  readonly shotPitchDeg: number | null;
  readonly visibleAtMs: number;
  readonly shotAtMs: number;
  readonly metrics: TrialOutcomeMetrics;
  readonly trajectory: Float32Array;
}

export interface SessionSummary {
  readonly score: number;
  readonly accuracy: number;
  readonly hits: number;
  readonly misses: number;
  readonly shots: number;
  readonly durationMs: number;
  readonly activeMs: number;
  readonly pausedMs: number;
  readonly trials: readonly TrialOutcomeRecord[];
  readonly lowFps: boolean;
  readonly engineVersion: string;
  readonly seed: number;
  readonly sensUsed: number;
}

export interface SessionEngineState {
  readonly phase: SessionPhase;
  readonly yawDeg: number;
  readonly pitchDeg: number;
  readonly hits: number;
  readonly misses: number;
  readonly shots: number;
  readonly score: number;
  readonly accuracy: number;
  readonly activeMs: number;
  readonly pausedMs: number;
  readonly durationMs: number;
  readonly countdownNumber: number;
  readonly lowFps: boolean;
  readonly activeTargets: readonly ActiveTarget[];
  readonly trialCount: number;
}
