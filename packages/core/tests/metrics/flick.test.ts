import { describe, it, expect } from 'vitest';
import { computeFlickMetrics } from '../../src/metrics/flick.js';
import type { FlickTrialInput } from '../../src/metrics/flick.js';
import type { TrajectorySample } from '../../src/signal.js';

function makeTrajectory(samples: { t: number; yaw: number; pitch: number }[]): TrajectorySample[] {
  return samples.map(s => ({ tMs: s.t, yawDeg: s.yaw, pitchDeg: s.pitch }));
}

function makeInput(overrides: Partial<FlickTrialInput> = {}): FlickTrialInput {
  return {
    visibleAtMs: 0,
    shotAtMs: 300,
    start: { yawDeg: 0, pitchDeg: 0 },
    targetCenter: { yawDeg: 10, pitchDeg: 0 },
    targetRadiusDeg: 1,
    firstClickHit: true,
    trajectory: makeTrajectory([
      { t: -50, yaw: 0, pitch: 0 },
      { t: 0, yaw: 0, pitch: 0 },
      { t: 50, yaw: 2, pitch: 0 },
      { t: 100, yaw: 5, pitch: 0 },
      { t: 150, yaw: 8, pitch: 0 },
      { t: 200, yaw: 9.5, pitch: 0 },
      { t: 250, yaw: 10, pitch: 0 },
      { t: 300, yaw: 10, pitch: 0 },
    ]),
    ...overrides,
  };
}

describe('computeFlickMetrics', () => {
  it('perfect landing: ends primary submovement on target', () => {
    const input = makeInput({
      trajectory: makeTrajectory([
        { t: -50, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        { t: 50, yaw: 2, pitch: 0 },
        { t: 100, yaw: 5, pitch: 0 },
        { t: 150, yaw: 8, pitch: 0 },
        { t: 200, yaw: 10, pitch: 0 },
        { t: 250, yaw: 10, pitch: 0 },
        { t: 300, yaw: 10, pitch: 0 },
      ]),
    });
    const m = computeFlickMetrics(input);
    expect(m.landing).toBe('on_target');
    expect(m.eAlongDeg).not.toBeNull();
    expect(Math.abs(m.eAlongDeg!)).toBeLessThan(1);
    expect(m.landingMagnitude).toBeLessThan(1);
    expect(m.correctionCount).toBe(0);
    expect(m.onsetMs).not.toBeNull();
    expect(m.primaryEndMs).not.toBeNull();
    expect(m.peakSpeedDegPerSec).not.toBeNull();
  });

  it('overshoot: primary submovement goes past target', () => {
    const input = makeInput({
      targetCenter: { yawDeg: 10, pitchDeg: 0 },
      targetRadiusDeg: 1,
      trajectory: makeTrajectory([
        { t: -50, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        { t: 50, yaw: 3, pitch: 0 },
        { t: 100, yaw: 7, pitch: 0 },
        { t: 150, yaw: 12, pitch: 0 },
        { t: 200, yaw: 13, pitch: 0 },
        { t: 250, yaw: 13.5, pitch: 0 },
        { t: 300, yaw: 13.5, pitch: 0 },
      ]),
    });
    const m = computeFlickMetrics(input);
    expect(m.landing).toBe('overshoot');
    expect(m.eAlongDeg).toBeGreaterThan(1);
    expect(m.landingMagnitude).toBeGreaterThan(1);
  });

  it('undershoot: primary submovement stops short of target', () => {
    const input = makeInput({
      targetCenter: { yawDeg: 10, pitchDeg: 0 },
      targetRadiusDeg: 1,
      trajectory: makeTrajectory([
        { t: -50, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        { t: 50, yaw: 2, pitch: 0 },
        { t: 100, yaw: 5, pitch: 0 },
        { t: 150, yaw: 7, pitch: 0 },
        { t: 200, yaw: 8, pitch: 0 },
        { t: 250, yaw: 8.2, pitch: 0 },
        { t: 300, yaw: 8.2, pitch: 0 },
      ]),
    });
    const m = computeFlickMetrics(input);
    expect(m.landing).toBe('undershoot');
    expect(m.eAlongDeg).toBeLessThan(-1);
    expect(m.landingMagnitude).toBeGreaterThan(1);
  });

  it('multi-correction: multiple speed peaks after primary', () => {
    const input = makeInput({
      trajectory: makeTrajectory([
        { t: -50, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        { t: 30, yaw: 5, pitch: 0 },
        { t: 60, yaw: 11, pitch: 0 },
        { t: 90, yaw: 12, pitch: 0 },
        { t: 100, yaw: 12, pitch: 0 },
        { t: 110, yaw: 10.5, pitch: 0 },
        { t: 120, yaw: 12.5, pitch: 0 },
        { t: 130, yaw: 11, pitch: 0 },
        { t: 140, yaw: 13, pitch: 0 },
        { t: 150, yaw: 11.5, pitch: 0 },
        { t: 160, yaw: 12.5, pitch: 0 },
        { t: 200, yaw: 12.5, pitch: 0 },
        { t: 250, yaw: 12.5, pitch: 0 },
        { t: 300, yaw: 12.5, pitch: 0 },
      ]),
      shotAtMs: 300,
    });
    const m = computeFlickMetrics(input);
    expect(m.correctionCount).toBeGreaterThanOrEqual(1);
  });

  it('no_movement: no onset detected', () => {
    const input = makeInput({
      trajectory: makeTrajectory([
        { t: -50, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        { t: 50, yaw: 0, pitch: 0 },
        { t: 100, yaw: 0, pitch: 0 },
        { t: 150, yaw: 0, pitch: 0 },
        { t: 200, yaw: 0, pitch: 0 },
        { t: 250, yaw: 0, pitch: 0 },
        { t: 300, yaw: 0, pitch: 0 },
      ]),
    });
    const m = computeFlickMetrics(input);
    expect(m.landing).toBe('no_movement');
    expect(m.onsetMs).toBeNull();
    expect(m.primaryEndMs).toBeNull();
    expect(m.peakSpeedDegPerSec).toBeNull();
    expect(m.eAlongDeg).toBeNull();
    expect(m.landingMagnitude).toBeNull();
    expect(m.correctionCount).toBe(0);
  });

  it('ttaMs: time to first sample inside target', () => {
    const input = makeInput({
      targetCenter: { yawDeg: 10, pitchDeg: 0 },
      targetRadiusDeg: 1,
      trajectory: makeTrajectory([
        { t: -50, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        { t: 50, yaw: 2, pitch: 0 },
        { t: 100, yaw: 5, pitch: 0 },
        { t: 150, yaw: 8, pitch: 0 },
        { t: 200, yaw: 9.5, pitch: 0 },
        { t: 250, yaw: 10, pitch: 0 },
        { t: 300, yaw: 10, pitch: 0 },
      ]),
    });
    const m = computeFlickMetrics(input);
    expect(m.ttaMs).not.toBeNull();
    expect(m.ttaMs).toBeGreaterThanOrEqual(0);
    expect(m.ttaMs).toBeLessThanOrEqual(300);
  });

  it('ttkMs: shotAtMs - visibleAtMs', () => {
    const input = makeInput({
      visibleAtMs: 100,
      shotAtMs: 450,
    });
    const m = computeFlickMetrics(input);
    expect(m.ttkMs).toBe(350);
  });

  it('normalizedFinalError: distance at shot / targetRadius', () => {
    const input = makeInput({
      targetCenter: { yawDeg: 10, pitchDeg: 0 },
      targetRadiusDeg: 2,
      trajectory: makeTrajectory([
        { t: -50, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        { t: 50, yaw: 2, pitch: 0 },
        { t: 100, yaw: 5, pitch: 0 },
        { t: 150, yaw: 8, pitch: 0 },
        { t: 200, yaw: 11, pitch: 0 },
        { t: 250, yaw: 12, pitch: 0 },
        { t: 300, yaw: 12, pitch: 0 },
      ]),
    });
    const m = computeFlickMetrics(input);
    expect(m.normalizedFinalError).toBeCloseTo(1, 1);
  });

  it('pathEfficiency: straight line / traveled path', () => {
    const input = makeInput({
      start: { yawDeg: 0, pitchDeg: 0 },
      targetCenter: { yawDeg: 10, pitchDeg: 0 },
      trajectory: makeTrajectory([
        { t: -50, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        { t: 50, yaw: 2, pitch: 0 },
        { t: 100, yaw: 5, pitch: 0 },
        { t: 150, yaw: 8, pitch: 0 },
        { t: 200, yaw: 10, pitch: 0 },
        { t: 250, yaw: 10, pitch: 0 },
        { t: 300, yaw: 10, pitch: 0 },
      ]),
    });
    const m = computeFlickMetrics(input);
    expect(m.pathEfficiency).toBeLessThanOrEqual(1);
    expect(m.pathEfficiency).toBeGreaterThanOrEqual(0);
    expect(m.pathEfficiency).toBeCloseTo(1, 1);
  });

  it('pathEfficiency: 1 when no movement and start==target', () => {
    const input = makeInput({
      start: { yawDeg: 0, pitchDeg: 0 },
      targetCenter: { yawDeg: 0, pitchDeg: 0 },
      trajectory: makeTrajectory([
        { t: -50, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        { t: 50, yaw: 0, pitch: 0 },
        { t: 100, yaw: 0, pitch: 0 },
        { t: 150, yaw: 0, pitch: 0 },
      ]),
    });
    const m = computeFlickMetrics(input);
    expect(m.pathEfficiency).toBe(1);
  });

  it('pathEfficiency: 0 when straightLine > 0 but no traveled path', () => {
    const input = makeInput({
      start: { yawDeg: 0, pitchDeg: 0 },
      targetCenter: { yawDeg: 10, pitchDeg: 0 },
      trajectory: makeTrajectory([
        { t: -50, yaw: 0, pitch: 0 },
        { t: 0, yaw: 0, pitch: 0 },
        { t: 50, yaw: 0, pitch: 0 },
        { t: 100, yaw: 0, pitch: 0 },
        { t: 150, yaw: 0, pitch: 0 },
      ]),
    });
    const m = computeFlickMetrics(input);
    expect(m.pathEfficiency).toBe(0);
  });
});
