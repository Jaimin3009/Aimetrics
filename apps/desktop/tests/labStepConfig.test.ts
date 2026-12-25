import { describe, expect, it } from 'vitest';
import { createLabPlan, DEFAULT_WEIGHTS } from '@valo-sens-lab/core';
import { advance, startRun, stepFor } from '@valo-sens-lab/engine';
import { labStepConfig } from '../src/components/lab/labStepConfig';

describe('Lab arena configuration', () => {
  it('maps every scheduled exercise to a registered training mode', () => {
    const plan = createLabPlan('quick', [0.2, 0.3], 42, true, DEFAULT_WEIGHTS);
    let run = startRun(plan);
    const modes = new Set<string>();
    for (let i = 0; i < 66; i++) {
      const step = stepFor(run);
      expect(step).not.toBeNull();
      if (!step) throw new Error('Missing step');
      modes.add(labStepConfig(step).modeId);
      run = advance(run, { type: 'finish', elapsedMs: Math.max(step.durationMs, 1) });
    }
    // practice now maps to flick, so gridshot must not appear
    expect([...modes]).toEqual([
      'flick',
      'microshot',
      'crosshair-stability',
      'tracking',
      'headshot',
    ]);
    expect(run.phase).toBe('rest');
  });

  it('maps the practice step to flick (not gridshot)', () => {
    const plan = createLabPlan('quick', [0.2, 0.3], 42, true, DEFAULT_WEIGHTS);
    const run = startRun(plan);
    const step = stepFor(run);
    expect(step).not.toBeNull();
    if (!step) throw new Error('Missing step');
    expect(step.kind).toBe('practice');
    expect(labStepConfig(step).modeId).toBe('flick');
  });

  it('passes tracking speed and radiusDeg 0.9 to the tracking mode', () => {
    const plan = createLabPlan('quick', [0.2, 0.3], 42, true, DEFAULT_WEIGHTS);
    let run = startRun(plan);
    let foundTracking = false;
    for (let i = 0; i < 66; i++) {
      const step = stepFor(run);
      expect(step).not.toBeNull();
      if (!step) throw new Error('Missing step');
      if (step.kind === 'tracking') {
        const config = labStepConfig(step);
        expect(config.options).toMatchObject({ speed: 'medium', radiusDeg: 0.9 });
        foundTracking = true;
        break;
      }
      run = advance(run, { type: 'finish', elapsedMs: Math.max(step.durationMs, 1) });
    }
    expect(foundTracking).toBe(true);
  });
});
