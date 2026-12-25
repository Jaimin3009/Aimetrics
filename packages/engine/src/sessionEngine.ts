import { createRng, quantile, type Angles, type SeededRng } from '@valo-sens-lab/core';
import {
  ENGINE_VERSION,
  DEFAULT_YAW_DEG_PER_COUNT,
  DEFAULT_COUNTDOWN_MS,
  type AimModeDefinition,
  type ActiveTarget,
  type EngineDownEvent,
  type EngineInputEvent,
  type EngineMoveEvent,
  type SessionConfig,
  type SessionEngineState,
  type SessionPhase,
  type SessionSummary,
  type TrialOutcomeRecord,
} from './types.js';
import type { AimModeFactory } from './modes/registry.js';
import {
  applyTargetDelta,
  buildSessionSummary,
  computeActiveMs,
  countdownNumberFor,
  currentStats,
  findHitTarget,
  closestTarget,
  handleMoveInput,
  markTargetsRendered,
  processTimeouts,
  recordTrial,
  updateTargetKinematics,
} from './sessionHelpers.js';
const MAX_FRAME_TIMES = 600;
const LOW_FPS_P95_THRESHOLD_MS = 12;
export class SessionEngine {
  private readonly config: SessionConfig;
  private readonly mode: AimModeDefinition;
  private readonly rng: SeededRng;
  private phase: SessionPhase = 'idle';
  private yawDeg = 0;
  private pitchDeg = 0;
  private targets = new Map<string, ActiveTarget>();
  private hits = 0;
  private misses = 0;
  private score = 0;
  private accuracy = 0;
  private countdownStartMs = 0;
  private runningStartMs: number | null = null;
  private accumulatedRunningMs = 0;
  private pauseStartMs: number | null = null;
  private pausedMs = 0;
  private lastTickMs = 0;
  private readonly yawDegPerCount: number;
  private readonly countdownMs: number;
  private currentTrialStartMs = 0;
  private currentTrajectory: number[] = [];
  private trials: TrialOutcomeRecord[] = [];
  private frameTimes: number[] = [];
  private lowFps = false;
  private countdownNumber = 0;
  private trackingTimeOnTargetMs = 0;
  private stabilityProgressMs = 0;
  private stabilitySamples = 0;
  private extraMetrics: Readonly<Record<string, unknown>> = {};
  constructor(config: SessionConfig, mode: AimModeDefinition | AimModeFactory) {
    this.config = {
      modeId: config.modeId,
      seed: config.seed,
      sens: config.sens,
      countScale: config.countScale,
      hfovDeg: config.hfovDeg,
      invertY: config.invertY,
      durationMs: config.durationMs,
      refreshHz: config.refreshHz,
      inputMode: config.inputMode,
      ...(config.modeOptions !== undefined ? { modeOptions: config.modeOptions } : {}),
    };
    this.mode = typeof mode === 'function' ? mode(config.modeOptions) : mode;
    this.rng = createRng(config.seed);
    this.yawDegPerCount = config.yawDegPerCount ?? DEFAULT_YAW_DEG_PER_COUNT;
    this.countdownMs = config.countdownMs ?? DEFAULT_COUNTDOWN_MS;
  }
  start(tMs: number): void {
    if (this.phase !== 'idle') return;
    this.phase = 'countdown';
    this.countdownStartMs = tMs;
    this.lastTickMs = tMs;
    this.countdownNumber = countdownNumberFor(this.countdownMs, this.countdownStartMs, tMs);
  }
  restart(tMs: number): void {
    this.reset();
    this.phase = 'countdown';
    this.countdownStartMs = tMs;
    this.lastTickMs = tMs;
    this.countdownNumber = countdownNumberFor(this.countdownMs, this.countdownStartMs, tMs);
  }
  private reset(): void {
    this.phase = 'idle';
    this.yawDeg = 0;
    this.pitchDeg = 0;
    this.targets.clear();
    this.hits = 0;
    this.misses = 0;
    this.score = 0;
    this.accuracy = 0;
    this.countdownStartMs = 0;
    this.runningStartMs = null;
    this.accumulatedRunningMs = 0;
    this.pauseStartMs = null;
    this.pausedMs = 0;
    this.lastTickMs = 0;
    this.currentTrialStartMs = 0;
    this.currentTrajectory = [];
    this.trials = [];
    this.frameTimes = [];
    this.lowFps = false;
    this.countdownNumber = 0;
    this.trackingTimeOnTargetMs = 0;
    this.stabilityProgressMs = 0;
    this.stabilitySamples = 0;
    this.extraMetrics = {};
  }
  pause(tMs: number): void {
    if (this.phase !== 'running') return;
    this.accumulatedRunningMs += tMs - (this.runningStartMs ?? tMs);
    this.runningStartMs = null;
    this.pauseStartMs = tMs;
    this.phase = 'paused';
  }
  resume(tMs: number): void {
    if (this.phase !== 'paused') return;
    this.pausedMs += tMs - (this.pauseStartMs ?? tMs);
    this.pauseStartMs = null;
    this.runningStartMs = tMs;
    this.currentTrialStartMs = tMs;
    this.currentTrajectory = [];
    this.phase = 'running';
  }
  finishToResults(): void {
    if (this.phase === 'finished') {
      this.phase = 'results';
    }
  }
  abort(_tMs: number): void {
    this.phase = 'aborted';
    this.runningStartMs = null;
    this.pauseStartMs = null;
    this.currentTrajectory = [];
  }
  tick(tMs: number, frameTimeMs?: number): void {
    // Ignore older timestamps (e.g. a delayed RAF after a forward tick) so
    // lastTickMs never moves backwards and activeMs cannot regress negative.
    if (tMs < this.lastTickMs) return;
    const previousTickMs = this.lastTickMs;
    this.lastTickMs = tMs;
    if (frameTimeMs !== undefined) {
      this.frameTimes.push(frameTimeMs);
      if (this.frameTimes.length > MAX_FRAME_TIMES) {
        this.frameTimes.shift();
      }
      const p95 = quantile(this.frameTimes, 0.95);
      this.lowFps = p95 > LOW_FPS_P95_THRESHOLD_MS;
    }
    switch (this.phase) {
      case 'idle':
      case 'paused':
      case 'finished':
      case 'results':
      case 'aborted':
        break;
      case 'countdown': {
        this.countdownNumber = countdownNumberFor(this.countdownMs, this.countdownStartMs, tMs);
        if (tMs - this.countdownStartMs >= this.countdownMs) {
          this.enterRunning(tMs);
        }
        break;
      }
      case 'running': {
        const activeMs = computeActiveMs(this.accumulatedRunningMs, this.runningStartMs, tMs);
        const dtActiveMs = previousTickMs > 0 ? Math.max(0, tMs - previousTickMs) : 0;
        const dtSec = dtActiveMs / 1000;
        this.targets = new Map(
          updateTargetKinematics([...this.targets.values()], dtSec).map(target => [
            target.targetId,
            target,
          ])
        );
        this.processTimeouts(tMs, activeMs, this.yawDeg, this.pitchDeg);
        this.applyOnTick(tMs, activeMs, this.yawDeg, this.pitchDeg, dtActiveMs);
        if (
          this.mode.isComplete(
            activeMs,
            this.config.durationMs,
            currentStats(this.hits, this.misses, this.trials.length)
          )
        ) {
          this.phase = 'finished';
          this.runningStartMs = null;
          this.accumulatedRunningMs = activeMs;
        }
        break;
      }
    }
  }
  private enterRunning(tMs: number): void {
    this.phase = 'running';
    this.runningStartMs = tMs;
    this.currentTrialStartMs = tMs;
    const spawns = this.mode.spawnInitial(this.rng, this.config, 0);
    for (const spawn of spawns) {
      this.targets.set(spawn.targetId, { ...spawn, visibleAtMs: null, visibleAtActiveMs: null });
    }
  }
  private processTimeouts(tMs: number, activeMs: number, yawDeg: number, pitchDeg: number): void {
    const result = processTimeouts(
      this.targets,
      this.mode,
      this.rng,
      this.config,
      activeMs,
      tMs,
      yawDeg,
      pitchDeg,
      this.currentTrajectory,
      this.trials
    );
    this.targets = result.targets;
    this.misses += result.additionalMisses;
    this.trials.push(...result.newTrials);
    this.score = this.mode.computeScore(this.hits, this.misses);
    this.accuracy = this.hits + this.misses ? (this.hits / (this.hits + this.misses)) * 100 : 0;
  }
  private applyOnTick(
    tMs: number,
    activeMs: number,
    yawDeg: number,
    pitchDeg: number,
    dtActiveMs: number
  ): void {
    const result = this.mode.onTick?.({
      activeMs,
      tMs,
      yawDeg,
      pitchDeg,
      dtActiveMs,
      targets: [...this.targets.values()],
      rng: this.rng,
      config: this.config,
    });
    if (!result) return;
    if (result.addTargets?.length || result.removeTargetIds?.length) {
      this.targets = applyTargetDelta(this.targets, {
        remove: result.removeTargetIds ?? [],
        add: result.addTargets ?? [],
      });
    }
    this.trackingTimeOnTargetMs = result.trackingTimeOnTargetMs ?? 0;
    this.stabilityProgressMs = result.stabilityProgressMs ?? 0;
    this.stabilitySamples = result.stabilitySamples ?? 0;
    this.extraMetrics = result.extraMetrics ?? {};
    if (result.scoreOverride !== undefined) {
      this.score = result.scoreOverride;
    }
  }
  markRendered(tMs: number): void {
    this.targets = markTargetsRendered(
      this.targets,
      tMs,
      computeActiveMs(this.accumulatedRunningMs, this.runningStartMs, tMs)
    );
  }
  handleInput(event: EngineInputEvent): void {
    if (this.phase !== 'running') return;
    if (event.type === 'move') {
      this.handleMove(event);
      return;
    }
    if (event.button !== 0) return;
    this.handleDown(event);
  }
  handleMove(event: EngineMoveEvent): void {
    const result = handleMoveInput(
      this.yawDeg,
      this.pitchDeg,
      event,
      this.yawDegPerCount,
      this.config.sens,
      this.config.countScale,
      this.config.invertY,
      this.currentTrialStartMs
    );
    this.yawDeg = result.yawDeg;
    this.pitchDeg = result.pitchDeg;
    this.currentTrajectory.push(...result.trajectoryEntry);
  }
  private handleDown(event: EngineDownEvent): void {
    const t = event.t;
    const shotAngles: Angles = { yawDeg: this.yawDeg, pitchDeg: this.pitchDeg };
    const nowActive = computeActiveMs(this.accumulatedRunningMs, this.runningStartMs, t);
    const hitTarget = findHitTarget([...this.targets.values()], shotAngles);
    if (hitTarget) {
      if (hitTarget.variant === 'decoy') {
        this.misses++;
        const delta = this.mode.onDecoyClick?.(hitTarget.targetId, this.config, nowActive);
        this.targets = applyTargetDelta(this.targets, delta ?? { remove: [], add: [] });
        recordTrial(
          this.trials,
          this.currentTrajectory,
          t,
          'miss',
          hitTarget,
          shotAngles,
          nowActive
        );
      } else {
        this.hits++;
        const delta = this.mode.onHit(hitTarget.targetId, this.rng, this.config, nowActive);
        this.targets = applyTargetDelta(this.targets, delta);
        recordTrial(
          this.trials,
          this.currentTrajectory,
          t,
          'hit',
          hitTarget,
          shotAngles,
          nowActive,
          hitTarget.variant === 'head'
        );
      }
    } else {
      this.misses++;
      const closest = closestTarget([...this.targets.values()], shotAngles);
      let delta = this.mode.onMiss(this.config, nowActive);
      if (closest?.singleClickPerExposure) {
        delta = { remove: [...delta.remove, closest.targetId], add: delta.add };
      }
      this.targets = applyTargetDelta(this.targets, delta);
      recordTrial(this.trials, this.currentTrajectory, t, 'miss', closest, shotAngles, nowActive);
    }
    this.currentTrajectory = [];
    this.currentTrialStartMs = t;
    this.score = this.mode.computeScore(this.hits, this.misses);
    this.accuracy = this.hits + this.misses ? (this.hits / (this.hits + this.misses)) * 100 : 0;
  }
  getState(tMs: number): SessionEngineState {
    const activeMs = computeActiveMs(this.accumulatedRunningMs, this.runningStartMs, tMs);
    const shots = this.hits + this.misses;
    return {
      phase: this.phase,
      yawDeg: this.yawDeg,
      pitchDeg: this.pitchDeg,
      hits: this.hits,
      misses: this.misses,
      shots,
      score: this.score,
      accuracy: shots ? (this.hits / shots) * 100 : 0,
      activeMs,
      pausedMs: this.pausedMs,
      durationMs: this.config.durationMs,
      countdownNumber: this.phase === 'countdown' ? this.countdownNumber : 0,
      lowFps: this.lowFps,
      activeTargets: [...this.targets.values()],
      trialCount: this.trials.length,
      trackingTimeOnTargetMs: this.trackingTimeOnTargetMs,
      stabilityProgressMs: this.stabilityProgressMs,
      stabilitySamples: this.stabilitySamples,
      extraMetrics: this.extraMetrics,
    };
  }
  getSummary(): SessionSummary {
    return buildSessionSummary({
      score: this.score,
      hits: this.hits,
      misses: this.misses,
      durationMs: this.config.durationMs,
      pausedMs: this.pausedMs,
      trials: this.trials,
      lowFps: this.lowFps,
      engineVersion: ENGINE_VERSION,
      seed: this.config.seed,
      sensUsed: this.config.sens,
      trackingTimeOnTargetMs: this.trackingTimeOnTargetMs,
      stabilityProgressMs: this.stabilityProgressMs,
      stabilitySamples: this.stabilitySamples,
      extraMetrics: this.extraMetrics,
      lastTickMs: this.lastTickMs,
      accumulatedRunningMs: this.accumulatedRunningMs,
      runningStartMs: this.runningStartMs,
    });
  }
}
export function createSessionEngine(
  config: SessionConfig,
  mode: AimModeDefinition | AimModeFactory
): SessionEngine {
  return new SessionEngine(config, mode);
}
