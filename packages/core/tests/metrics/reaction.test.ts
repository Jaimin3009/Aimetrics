import { describe, it, expect } from 'vitest';
import { computeReactionMetrics } from '../../src/metrics/reaction.js';
import type { ReactionTrialInput } from '../../src/metrics/reaction.js';

describe('computeReactionMetrics', () => {
  it('anticipations <100 ms excluded and counted separately', () => {
    const input: ReactionTrialInput = {
      reactionTimesMs: [50, 80, 150, 200, 250],
      falseClicks: 2,
      anticipationThresholdMs: 100,
    };
    const m = computeReactionMetrics(input);
    expect(m.anticipationCount).toBe(2);
    expect(m.validCount).toBe(3);
    expect(m.meanMs).toBeCloseTo(200, 0);
    expect(m.bestMs).toBe(150);
    expect(m.worstMs).toBe(250);
    expect(m.sdMs).toBeCloseTo(50, 0);
  });

  it('false clicks preserved in output', () => {
    const input: ReactionTrialInput = {
      reactionTimesMs: [200, 250, 300],
      falseClicks: 5,
    };
    const m = computeReactionMetrics(input);
    expect(m.falseClicks).toBe(5);
  });

  it('mean, best, worst, sd accurate for valid times', () => {
    const input: ReactionTrialInput = {
      reactionTimesMs: [100, 120, 140, 160, 180],
      falseClicks: 0,
    };
    const m = computeReactionMetrics(input);
    expect(m.validCount).toBe(5);
    expect(m.anticipationCount).toBe(0);
    expect(m.meanMs).toBe(140);
    expect(m.bestMs).toBe(100);
    expect(m.worstMs).toBe(180);
    expect(m.sdMs).toBeCloseTo(Math.sqrt(1000), 1);
  });

  it('empty valid returns nulls for mean/best/worst/sd', () => {
    const input: ReactionTrialInput = {
      reactionTimesMs: [50, 60, 70],
      falseClicks: 1,
      anticipationThresholdMs: 100,
    };
    const m = computeReactionMetrics(input);
    expect(m.validCount).toBe(0);
    expect(m.anticipationCount).toBe(3);
    expect(m.meanMs).toBeNull();
    expect(m.bestMs).toBeNull();
    expect(m.worstMs).toBeNull();
    expect(m.sdMs).toBeNull();
  });

  it('mixed valid and anticipations with false clicks', () => {
    const input: ReactionTrialInput = {
      reactionTimesMs: [80, 120, 180, 220, 90],
      falseClicks: 3,
      anticipationThresholdMs: 100,
    };
    const m = computeReactionMetrics(input);
    expect(m.anticipationCount).toBe(2);
    expect(m.validCount).toBe(3);
    expect(m.falseClicks).toBe(3);
    expect(m.meanMs).toBeCloseTo(173.33, 1);
    expect(m.bestMs).toBe(120);
    expect(m.worstMs).toBe(220);
  });

  it('custom anticipation threshold', () => {
    const input: ReactionTrialInput = {
      reactionTimesMs: [50, 120, 180],
      falseClicks: 0,
      anticipationThresholdMs: 100,
    };
    const m = computeReactionMetrics(input);
    expect(m.anticipationCount).toBe(1);
    expect(m.validCount).toBe(2);
    expect(m.meanMs).toBe(150);
    expect(m.bestMs).toBe(120);
    expect(m.worstMs).toBe(180);
  });

  it('non-default threshold 150ms', () => {
    const input: ReactionTrialInput = {
      reactionTimesMs: [50, 120, 180],
      falseClicks: 0,
      anticipationThresholdMs: 150,
    };
    const m = computeReactionMetrics(input);
    expect(m.anticipationCount).toBe(2);
    expect(m.validCount).toBe(1);
    expect(m.meanMs).toBe(180);
    expect(m.bestMs).toBe(180);
    expect(m.worstMs).toBe(180);
  });

  it('single valid time: sd is null (sample sd needs >=2)', () => {
    const input: ReactionTrialInput = {
      reactionTimesMs: [50, 200],
      falseClicks: 0,
      anticipationThresholdMs: 100,
    };
    const m = computeReactionMetrics(input);
    expect(m.validCount).toBe(1);
    expect(m.meanMs).toBe(200);
    expect(m.bestMs).toBe(200);
    expect(m.worstMs).toBe(200);
    expect(m.sdMs).toBeNull();
  });

  it('empty reaction times array', () => {
    const input: ReactionTrialInput = {
      reactionTimesMs: [],
      falseClicks: 0,
    };
    const m = computeReactionMetrics(input);
    expect(m.validCount).toBe(0);
    expect(m.anticipationCount).toBe(0);
    expect(m.falseClicks).toBe(0);
    expect(m.meanMs).toBeNull();
    expect(m.bestMs).toBeNull();
    expect(m.worstMs).toBeNull();
    expect(m.sdMs).toBeNull();
  });
});
