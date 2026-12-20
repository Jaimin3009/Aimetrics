import {
  createRng,
  hitTest,
  angularDistanceDeg,
  wrapYawDeg,
  clampPitchDeg,
  quantile,
  type Angles,
  type SeededRng,
} from '@valo-sens-lab/core';
import {
  ENGINE_VERSION,
  DEFAULT_YAW_DEG_PER_COUNT,
  DEFAULT_COUNTDOWN_MS,
  type AimModeDefinition,
  type ActiveTarget,
  type EngineDownEvent,
  type EngineInputEvent,
  type EngineMoveEvent,
  type ModeTargetDelta,
  type SessionConfig,
  type SessionEngineState,
  type SessionPhase,
  type SessionSummary,
  type TrialOutcomeMetrics,
  type TrialOutcomeRecord,
  type AimModeStats,
} from './types.js';
import type { AimModeFactory } from './modes/registry.js';

const MAX_FRAME_TIMES = 600;
const LOW_FPS_P95_THRESHOLD_MS = 12;
const TARGET_PITCH_CLAMP_DEG = 85;
const ANTICIPATION_RT_MS = 100;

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
    this.countdownNumber = this.countdownNumberFor(tMs);
  }

  restart(tMs: number): void {
    this.reset();
    this.phase = 'countdown';
    this.countdownStartMs = tMs;
    this.lastTickMs = tMs;
    this.countdownNumber = this.countdownNumberFor(tMs);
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
        this.countdownNumber = this.countdownNumberFor(tMs);
        if (tMs - this.countdownStartMs >= this.countdownMs) {
          this.enterRunning(tMs);
        }
        break;
      }
      case 'running': {
        const activeMs = this.computeActiveMs(tMs);
        const dtSec = previousTickMs > 0 ? Math.max(0, tMs - previousTickMs) / 1000 : 0;

        this.updateKinematics(dtSec);
        this.processTimeouts(tMs, activeMs);
        this.applyOnTick(tMs, activeMs);

        if (this.mode.isComplete(activeMs, this.config.durationMs, this.currentStats())) {
          this.phase = 'finished';
          this.runningStartMs = null;
          this.accumulatedRunningMs = activeMs;
        }
        break;
      }
    }
  }

  private countdownNumberFor(tMs: number): number {
    const remaining = this.countdownMs - (tMs - this.countdownStartMs);
    if (remaining <= 0) return 0;
    return Math.min(3, Math.ceil(remaining / 1000));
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

  private updateKinematics(dtSec: number): void {
    if (dtSec <= 0) return;
    for (const target of this.targets.values()) {
      const vx = target.vxDegPerSec ?? 0;
      const vy = target.vyDegPerSec ?? 0;
      if (vx === 0 && vy === 0) continue;
      const nextYaw = wrapYawDeg(target.yawDeg + vx * dtSec);
      const nextPitch = Math.min(
        Math.max(target.pitchDeg + vy * dtSec, -TARGET_PITCH_CLAMP_DEG),
        TARGET_PITCH_CLAMP_DEG
      );
      if (nextYaw !== target.yawDeg || nextPitch !== target.pitchDeg) {
        this.targets.set(target.targetId, {
          ...target,
          yawDeg: nextYaw,
          pitchDeg: nextPitch,
        });
      }
    }
  }

  private processTimeouts(tMs: number, activeMs: number): void {
    const timingOut: ActiveTarget[] = [];
    for (const target of this.targets.values()) {
      if (target.timeoutMs !== undefined && target.visibleAtActiveMs !== null) {
        if (activeMs - target.visibleAtActiveMs >= target.timeoutMs) {
          timingOut.push(target);
        }
      }
    }
    for (const target of timingOut) {
      const delta = this.mode.onTimeout(target.targetId, this.config, activeMs);
      this.recordTrial(tMs, 'timeout', target, { yawDeg: this.yawDeg, pitchDeg: this.pitchDeg });
      this.applyDelta(delta);
    }
  }

  private applyOnTick(tMs: number, activeMs: number): void {
    const result = this.mode.onTick?.({
      activeMs,
      tMs,
      targets: [...this.targets.values()],
      rng: this.rng,
      config: this.config,
    });
    if (!result) return;
    this.trackingTimeOnTargetMs = result.trackingTimeOnTargetMs ?? 0;
    this.stabilityProgressMs = result.stabilityProgressMs ?? 0;
    this.stabilitySamples = result.stabilitySamples ?? 0;
    this.extraMetrics = result.extraMetrics ?? {};
  }

  private currentStats(): AimModeStats {
    const shots = this.hits + this.misses;
    return {
      hits: this.hits,
      misses: this.misses,
      shots,
      trialCount: this.trials.length,
    };
  }

  markRendered(tMs: number): void {
    const activeMs = this.computeActiveMs(tMs);
    for (const [targetId, target] of this.targets) {
      if (target.visibleAtMs === null) {
        this.targets.set(targetId, { ...target, visibleAtMs: tMs, visibleAtActiveMs: activeMs });
      }
    }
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

  private handleMove(event: EngineMoveEvent): void {
    const delta = this.yawDegPerCount * this.config.sens * this.config.countScale;
    this.yawDeg = wrapYawDeg(this.yawDeg + event.dx * delta);
    const pitchDelta = (this.config.invertY ? 1 : -1) * event.dy * delta;
    this.pitchDeg = clampPitchDeg(this.pitchDeg + pitchDelta);
    this.currentTrajectory.push(event.t - this.currentTrialStartMs, this.yawDeg, this.pitchDeg);
  }

  private handleDown(event: EngineDownEvent): void {
    const t = event.t;
    const shotAngles: Angles = { yawDeg: this.yawDeg, pitchDeg: this.pitchDeg };
    const nowActive = this.computeActiveMs(t);

    const hitTarget = this.findHitTarget(shotAngles);
    if (hitTarget) {
      this.hits++;
      const delta = this.mode.onHit(hitTarget.targetId, this.rng, this.config, nowActive);
      this.applyDelta(delta);
      this.recordTrial(t, 'hit', hitTarget, shotAngles);
    } else {
      this.misses++;
      const closest = this.closestTarget(shotAngles);
      let delta = this.mode.onMiss(this.config, nowActive);
      if (closest?.singleClickPerExposure) {
        delta = { remove: [...delta.remove, closest.targetId], add: delta.add };
      }
      this.applyDelta(delta);
      this.recordTrial(t, 'miss', closest, shotAngles);
    }

    this.currentTrajectory = [];
    this.currentTrialStartMs = t;
    this.score = this.mode.computeScore(this.hits, this.misses);
    this.accuracy = this.hits + this.misses ? (this.hits / (this.hits + this.misses)) * 100 : 0;
  }

  private findHitTarget(shotAngles: Angles): ActiveTarget | null {
    let best: ActiveTarget | null = null;
    let bestDist = Infinity;
    for (const target of this.targets.values()) {
      const d = angularDistanceDeg(shotAngles, {
        yawDeg: target.yawDeg,
        pitchDeg: target.pitchDeg,
      });
      if (hitTest(shotAngles, target, target.rDeg) && d < bestDist) {
        bestDist = d;
        best = target;
      }
    }
    return best;
  }

  private closestTarget(shotAngles: Angles): ActiveTarget | null {
    let best: ActiveTarget | null = null;
    let bestDist = Infinity;
    for (const target of this.targets.values()) {
      const d = angularDistanceDeg(shotAngles, {
        yawDeg: target.yawDeg,
        pitchDeg: target.pitchDeg,
      });
      if (d < bestDist) {
        bestDist = d;
        best = target;
      }
    }
    return best;
  }

  private applyDelta(delta: ModeTargetDelta): void {
    for (const targetId of delta.remove) {
      this.targets.delete(targetId);
    }
    for (const spawn of delta.add) {
      this.targets.set(spawn.targetId, { ...spawn, visibleAtMs: null, visibleAtActiveMs: null });
    }
  }

  private recordTrial(
    t: number,
    outcome: TrialOutcomeRecord['outcome'],
    target: ActiveTarget | null,
    shotAngles: Angles
  ): void {
    const visibleAtMs = target?.visibleAtMs ?? 0;
    const visibleAtActiveMs = target?.visibleAtActiveMs ?? null;
    const nowActive = this.computeActiveMs(t);
    const ttkMs = visibleAtActiveMs !== null ? nowActive - visibleAtActiveMs : null;
    const metrics: TrialOutcomeMetrics = {
      ttkMs,
      angularDistanceDeg: target
        ? angularDistanceDeg(shotAngles, {
            yawDeg: target.yawDeg,
            pitchDeg: target.pitchDeg,
          })
        : null,
      isAnticipation: ttkMs !== null && ttkMs < ANTICIPATION_RT_MS,
    };
    const record: TrialOutcomeRecord = {
      idx: this.trials.length,
      outcome,
      targetYawDeg: target?.yawDeg ?? 0,
      targetPitchDeg: target?.pitchDeg ?? 0,
      targetRDeg: target?.rDeg ?? 0,
      shotYawDeg: shotAngles.yawDeg,
      shotPitchDeg: shotAngles.pitchDeg,
      visibleAtMs,
      shotAtMs: t,
      metrics,
      trajectory: Float32Array.from(this.currentTrajectory),
    };
    this.trials.push(record);
  }

  private computeActiveMs(tMs: number): number {
    let acc = this.accumulatedRunningMs;
    if (this.runningStartMs !== null) {
      acc += tMs - this.runningStartMs;
    }
    return acc;
  }

  getState(tMs: number): SessionEngineState {
    const activeMs = this.computeActiveMs(tMs);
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
    const activeMs = this.computeActiveMs(this.lastTickMs);
    const shots = this.hits + this.misses;
    return {
      score: this.score,
      accuracy: shots ? (this.hits / shots) * 100 : 0,
      hits: this.hits,
      misses: this.misses,
      shots,
      durationMs: this.config.durationMs,
      activeMs,
      pausedMs: this.pausedMs,
      trials: [...this.trials],
      lowFps: this.lowFps,
      engineVersion: ENGINE_VERSION,
      seed: this.config.seed,
      sensUsed: this.config.sens,
      trackingTimeOnTargetMs: this.trackingTimeOnTargetMs,
      stabilityProgressMs: this.stabilityProgressMs,
      stabilitySamples: this.stabilitySamples,
      extraMetrics: this.extraMetrics,
    };
  }
}

export function createSessionEngine(
  config: SessionConfig,
  mode: AimModeDefinition | AimModeFactory
): SessionEngine {
  return new SessionEngine(config, mode);
}
