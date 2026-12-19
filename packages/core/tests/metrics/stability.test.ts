import { describe, it, expect } from 'vitest';
import { computeStabilityMetrics } from '../../src/metrics/stability.js';
import type { StabilityHoldInput } from '../../src/metrics/stability.js';
import type { TrajectorySample } from '../../src/signal.js';

function makeTrajectory(samples: { t: number; yaw: number; pitch: number }[]): TrajectorySample[] {
  return samples.map(s => ({ tMs: s.t, yawDeg: s.yaw, pitchDeg: s.pitch }));
}

function makeInput(overrides: Partial<StabilityHoldInput> = {}): StabilityHoldInput {
  return {
    startMs: 0,
    durationMs: 5000,
    targetCenter: { yawDeg: 0, pitchDeg: 0 },
    targetRadiusDeg: 1,
    sens: 0.2,
    yawDegPerCount: 0.07,
    trajectory: makeTrajectory([
      { t: -100, yaw: 0, pitch: 0 },
      { t: 0, yaw: 0, pitch: 0 },
      ...Array.from({ length: 1250 }, (_, i) => ({ t: i * 4, yaw: 0, pitch: 0 })),
    ]),
    ...overrides,
  };
}

describe('computeStabilityMetrics', () => {
  it('steady hold: minimal deviation', () => {
    const input = makeInput({
      trajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4,
          yaw: 0.001 * Math.sin(i * 0.1),
          pitch: 0.001 * Math.cos(i * 0.1),
        })),
      ]),
    });
    const m = computeStabilityMetrics(input);
    expect(m.meanRadialDeg).toBeLessThan(0.01);
    expect(m.rmsRadialDeg).toBeLessThan(0.01);
    expect(m.jitterRmsDeg).toBeLessThan(0.01);
    expect(m.driftRmsDeg).toBeLessThan(0.01);
    expect(m.timeInTargetPct).toBeGreaterThan(99);
    expect(m.unintentionalCorrectionCount).toBe(0);
    expect(m.stabilityScore).toBeGreaterThan(90);
  });

  it('jittery hold: high-frequency oscillation -> high jitterRmsDeg, low driftRmsDeg', () => {
    const input = makeInput({
      trajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4,
          yaw: 1.5 * Math.sin(i * 0.8),
          pitch: 1.5 * Math.cos(i * 0.8),
        })),
      ]),
    });
    const m = computeStabilityMetrics(input);
    expect(m.jitterRmsDeg).toBeGreaterThan(0.5);
    expect(m.driftRmsDeg).toBeLessThan(m.jitterRmsDeg);
    expect(m.timeInTargetPct).toBeLessThan(50);
    expect(m.stabilityScore).toBeLessThan(50);
  });

  it('drifting hold: slow ramp -> high driftRmsDeg, low jitterRmsDeg', () => {
    const input = makeInput({
      trajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4,
          yaw: i * 0.002,
          pitch: i * 0.001,
        })),
      ]),
    });
    const m = computeStabilityMetrics(input);
    expect(m.driftRmsDeg).toBeGreaterThan(0.5);
    expect(m.jitterRmsDeg).toBeLessThan(m.driftRmsDeg);
    expect(m.timeInTargetPct).toBeLessThan(50);
    expect(m.stabilityScore).toBeLessThan(50);
  });

  it('unintentional correction threshold check', () => {
    const angularStep = 0.07 * 0.2;
    const threshold = Math.max(0.03, 2 * angularStep);

    const samples: { t: number; yaw: number; pitch: number }[] = [
      { t: -100, yaw: 0, pitch: 0 },
      { t: 0, yaw: 0, pitch: 0 },
    ];
    for (let i = 0; i < 1250; i++) {
      let yaw = 0;
      if (i > 200 && i < 400) yaw = threshold * 0.5;
      if (i >= 400 && i < 600) yaw = -threshold * 0.5;
      if (i >= 600 && i < 800) yaw = threshold * 0.5;
      samples.push({ t: i * 4, yaw, pitch: 0 });
    }

    const input = makeInput({
      trajectory: makeTrajectory(samples),
    });
    const m = computeStabilityMetrics(input);
    expect(m.unintentionalCorrectionCount).toBe(0);
  });

  it('angularStepDeg equals yawDegPerCount * sens', () => {
    const input = makeInput({
      sens: 0.3,
      yawDegPerCount: 0.07,
    });
    const m = computeStabilityMetrics(input);
    expect(m.angularStepDeg).toBeCloseTo(0.021, 5);
  });

  it('stabilityScore ranking: steady > drifting/jittery', () => {
    const steadyInput = makeInput({
      trajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4,
          yaw: 0.001 * Math.sin(i * 0.1),
          pitch: 0.001 * Math.cos(i * 0.1),
        })),
      ]),
    });
    const jitteryInput = makeInput({
      trajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4,
          yaw: 0.5 * Math.sin(i * 0.8),
          pitch: 0.5 * Math.cos(i * 0.8),
        })),
      ]),
    });
    const driftingInput = makeInput({
      trajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4,
          yaw: i * 0.0008,
          pitch: i * 0.0004,
        })),
      ]),
    });

    const steady = computeStabilityMetrics(steadyInput);
    const jittery = computeStabilityMetrics(jitteryInput);
    const drifting = computeStabilityMetrics(driftingInput);

    expect(steady.stabilityScore).toBeGreaterThan(jittery.stabilityScore);
    expect(steady.stabilityScore).toBeGreaterThan(drifting.stabilityScore);
  });

  it('biasXDeg and biasYDeg reflect mean offset', () => {
    const input = makeInput({
      targetCenter: { yawDeg: 0, pitchDeg: 0 },
      trajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4,
          yaw: 0.3,
          pitch: -0.2,
        })),
      ]),
    });
    const m = computeStabilityMetrics(input);
    expect(m.biasXDeg).toBeCloseTo(0.3, 1);
    expect(m.biasYDeg).toBeCloseTo(-0.2, 1);
  });

  it('pathLengthDegPerSec computed correctly', () => {
    const input = makeInput({
      durationMs: 5000,
      trajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4,
          yaw: i * 0.01,
          pitch: 0,
        })),
      ]),
    });
    const m = computeStabilityMetrics(input);
    expect(m.pathLengthDegPerSec).toBeGreaterThan(0);
  });

  it('timeInTargetPct: 100 when all samples inside target', () => {
    const input = makeInput({
      targetRadiusDeg: 1,
      trajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4,
          yaw: 0.1,
          pitch: 0.1,
        })),
      ]),
    });
    const m = computeStabilityMetrics(input);
    expect(m.timeInTargetPct).toBe(100);
  });

  it('timeInTargetPct: 0 when all samples outside target', () => {
    const input = makeInput({
      targetRadiusDeg: 0.1,
      trajectory: makeTrajectory([
        { t: -100, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        ...Array.from({ length: 1250 }, (_, i) => ({
          t: i * 4,
          yaw: 1,
          pitch: 1,
        })),
      ]),
    });
    const m = computeStabilityMetrics(input);
    expect(m.timeInTargetPct).toBe(0);
  });
});
