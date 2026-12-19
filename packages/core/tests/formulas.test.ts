import { describe, it, expect } from 'vitest';
import {
  edpi,
  cmPer360,
  inPer360,
  degPerCount,
  sensFromCmPer360,
  sensFromEdpi,
  cmPer360ToInPer360,
  inPer360ToCmPer360,
  turn180Cm,
} from '../src/formulas.js';

describe('formulas — Section 8.4 test vectors (DPI = 800)', () => {
  const dpi = 800;

  const vectors = [
    { sens: 0.14, edpi: 112, cm360: 116.633, in360: 45.918 },
    { sens: 0.15, edpi: 120, cm360: 108.857, in360: 42.857 },
    { sens: 0.16, edpi: 128, cm360: 102.054, in360: 40.179 },
    { sens: 0.17, edpi: 136, cm360: 96.05, in360: 37.815 },
    { sens: 0.18, edpi: 144, cm360: 90.714, in360: 35.714 },
    { sens: 0.19, edpi: 152, cm360: 85.94, in360: 33.835 },
    { sens: 0.2, edpi: 160, cm360: 81.643, in360: 32.143 },
    { sens: 0.21, edpi: 168, cm360: 77.755, in360: 30.612 },
  ] as const;

  for (const v of vectors) {
    it(`eDPI for sens ${v.sens} = ${v.edpi}`, () => {
      expect(edpi(dpi, v.sens)).toBeCloseTo(v.edpi, 3);
    });

    it(`cm/360 for sens ${v.sens} = ${v.cm360}`, () => {
      expect(cmPer360(dpi, v.sens)).toBeCloseTo(v.cm360, 3);
    });

    it(`in/360 for sens ${v.sens} = ${v.in360}`, () => {
      expect(inPer360(dpi, v.sens)).toBeCloseTo(v.in360, 3);
    });
  }

  it('degrees per count at sens 0.17 = 0.0119 deg', () => {
    expect(degPerCount(0.17, 0.07)).toBeCloseTo(0.0119, 4);
  });
});

describe('round-trip conversions', () => {
  const dpi = 800;
  const yawDegPerCount = 0.07;

  it('sens -> cmPer360 -> sens', () => {
    const sens = 0.17;
    const cm = cmPer360(dpi, sens);
    const back = sensFromCmPer360(dpi, cm, yawDegPerCount);
    expect(back).toBeCloseTo(sens, 6);
  });

  it('cmPer360 -> inPer360 -> cmPer360', () => {
    const cm = 96.05;
    const inch = cmPer360ToInPer360(cm);
    const back = inPer360ToCmPer360(inch);
    expect(back).toBeCloseTo(cm, 6);
  });

  it('sens -> eDPI -> sens', () => {
    const sens = 0.17;
    const e = edpi(dpi, sens);
    const back = sensFromEdpi(dpi, e);
    expect(back).toBeCloseTo(sens, 6);
  });
});

describe('input validation', () => {
  const dpi = 800;
  const sens = 0.17;
  const yaw = 0.07;
  const cm = 96.05;

  const invalidValues = [0, -1, NaN, Infinity, -Infinity];

  for (const val of invalidValues) {
    it(`edpi rejects dpi=${val}`, () => {
      expect(() => edpi(val, sens)).toThrow(RangeError);
    });

    it(`edpi rejects sens=${val}`, () => {
      expect(() => edpi(dpi, val)).toThrow(RangeError);
    });

    it(`cmPer360 rejects dpi=${val}`, () => {
      expect(() => cmPer360(val, sens)).toThrow(RangeError);
    });

    it(`cmPer360 rejects sens=${val}`, () => {
      expect(() => cmPer360(dpi, val)).toThrow(RangeError);
    });

    it(`inPer360 rejects dpi=${val}`, () => {
      expect(() => inPer360(val, sens)).toThrow(RangeError);
    });

    it(`inPer360 rejects sens=${val}`, () => {
      expect(() => inPer360(dpi, val)).toThrow(RangeError);
    });

    it(`degPerCount rejects sens=${val}`, () => {
      expect(() => degPerCount(val, yaw)).toThrow(RangeError);
    });

    it(`degPerCount rejects yawDegPerCount=${val}`, () => {
      expect(() => degPerCount(sens, val)).toThrow(RangeError);
    });

    it(`degPerCount rejects countScale=${val}`, () => {
      expect(() => degPerCount(sens, yaw, val)).toThrow(RangeError);
    });

    it(`sensFromCmPer360 rejects dpi=${val}`, () => {
      expect(() => sensFromCmPer360(val, cm, yaw)).toThrow(RangeError);
    });

    it(`sensFromCmPer360 rejects cmPer360=${val}`, () => {
      expect(() => sensFromCmPer360(dpi, val, yaw)).toThrow(RangeError);
    });

    it(`sensFromCmPer360 rejects yawDegPerCount=${val}`, () => {
      expect(() => sensFromCmPer360(dpi, cm, val)).toThrow(RangeError);
    });

    it(`sensFromEdpi rejects dpi=${val}`, () => {
      expect(() => sensFromEdpi(val, 136)).toThrow(RangeError);
    });

    it(`sensFromEdpi rejects edpi=${val}`, () => {
      expect(() => sensFromEdpi(dpi, val)).toThrow(RangeError);
    });

    it(`cmPer360ToInPer360 rejects cmPer360=${val}`, () => {
      expect(() => cmPer360ToInPer360(val)).toThrow(RangeError);
    });

    it(`inPer360ToCmPer360 rejects inPer360=${val}`, () => {
      expect(() => inPer360ToCmPer360(val)).toThrow(RangeError);
    });

    it(`turn180Cm rejects cmPer360=${val}`, () => {
      expect(() => turn180Cm(val)).toThrow(RangeError);
    });
  }
});

describe('zero wrong constant', () => {
  it('cmPer360(800, 0.2) matches 914.4 / (0.07 * 160) to high precision', () => {
    const expected = 914.4 / (0.07 * 160);
    expect(cmPer360(800, 0.2)).toBeCloseTo(expected, 10);
  });

  it('formulas source does not contain wrong constant digits', async () => {
    const fs = await import('fs');
    const source = fs.readFileSync(new URL('../src/formulas.ts', import.meta.url), 'utf8');
    expect(source).not.toContain('41563');
    expect(source).not.toContain('41563.2');
  });
});
