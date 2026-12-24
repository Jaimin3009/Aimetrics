import { describe, it, expect } from 'vitest';
import { createAimMode, listModes, TRAINING_MODE_IDS } from '../src/index.js';

describe('registry: Batch B modes', () => {
  it('registers all 5 Batch B factories and they are creatable', () => {
    const expected = [
      'sixshot',
      'moving-target',
      'close-range-flick',
      'target-switching',
      'valorant-practice',
    ];
    for (const modeId of expected) {
      expect(TRAINING_MODE_IDS).toContain(modeId);
      expect(listModes()).toContain(modeId);
      const mode = createAimMode(modeId);
      expect(mode.modeId).toBe(modeId);
      expect(typeof mode.spawnInitial).toBe('function');
      expect(typeof mode.onHit).toBe('function');
      expect(typeof mode.onMiss).toBe('function');
      expect(typeof mode.onTimeout).toBe('function');
      expect(typeof mode.isComplete).toBe('function');
      expect(typeof mode.computeScore).toBe('function');
    }
  });

  it('throws for unknown mode id', () => {
    expect(() => createAimMode('not-a-real-mode' as never)).toThrow(RangeError);
  });

  it('Batch A modes still registered alongside Batch B', () => {
    const all = [
      'gridshot',
      'microshot',
      'flick',
      'precision',
      'headshot',
      'reflex',
      'tracking',
      'crosshair-stability',
      'sixshot',
      'moving-target',
      'close-range-flick',
      'target-switching',
      'valorant-practice',
    ];
    expect(listModes().sort()).toEqual(all.sort());
  });
});
