import { describe, it, expect } from 'vitest';
import type { Angles, CameraView } from '../src/math.js';
import {
  DEG_TO_RAD,
  RAD_TO_DEG,
  degToRad,
  radToDeg,
  clamp,
  wrapYawDeg,
  clampPitchDeg,
  anglesToUnitVec,
  dot,
  normalize,
  cross,
  angularDistanceDeg,
  hitTest,
  focalLengthPx,
  projectVector,
  projectAngles,
  targetBoundaryVectors,
} from '../src/math.js';

describe('constants', () => {
  it('DEG_TO_RAD = PI / 180', () => {
    expect(DEG_TO_RAD).toBeCloseTo(Math.PI / 180, 12);
  });
  it('RAD_TO_DEG = 180 / PI', () => {
    expect(RAD_TO_DEG).toBeCloseTo(180 / Math.PI, 12);
  });
});

describe('degToRad / radToDeg', () => {
  it('degToRad(180) = PI', () => {
    expect(degToRad(180)).toBeCloseTo(Math.PI, 10);
  });
  it('radToDeg(PI) = 180', () => {
    expect(radToDeg(Math.PI)).toBeCloseTo(180, 10);
  });
  it('round-trip', () => {
    const deg = 45.5;
    expect(radToDeg(degToRad(deg))).toBeCloseTo(deg, 10);
  });
});

describe('clamp', () => {
  it('clamps to min', () => {
    expect(clamp(-5, 0, 10)).toBe(0);
  });
  it('clamps to max', () => {
    expect(clamp(15, 0, 10)).toBe(10);
  });
  it('returns value within range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
  });
});

describe('wrapYawDeg', () => {
  it('normalizes to [-180, 180)', () => {
    expect(wrapYawDeg(180)).toBe(-180);
    expect(wrapYawDeg(181)).toBe(-179);
    expect(wrapYawDeg(360)).toBe(0);
    expect(wrapYawDeg(540)).toBe(-180);
    expect(wrapYawDeg(-180)).toBe(-180);
    expect(wrapYawDeg(-181)).toBe(179);
    expect(wrapYawDeg(-360)).toBe(0);
    expect(wrapYawDeg(0)).toBe(0);
    expect(wrapYawDeg(90)).toBe(90);
    expect(wrapYawDeg(-90)).toBe(-90);
  });
});

describe('clampPitchDeg', () => {
  it('clamps to [-89, 89]', () => {
    expect(clampPitchDeg(90)).toBe(89);
    expect(clampPitchDeg(100)).toBe(89);
    expect(clampPitchDeg(-90)).toBe(-89);
    expect(clampPitchDeg(-100)).toBe(-89);
    expect(clampPitchDeg(0)).toBe(0);
    expect(clampPitchDeg(45)).toBe(45);
    expect(clampPitchDeg(-45)).toBe(-45);
  });
});

describe('anglesToUnitVec', () => {
  it('unit vector length = 1 for arbitrary yaw/pitch', () => {
    const testAngles = [
      { yawDeg: 0, pitchDeg: 0 },
      { yawDeg: 45, pitchDeg: 30 },
      { yawDeg: -120, pitchDeg: -60 },
      { yawDeg: 180, pitchDeg: 89 },
      { yawDeg: -179, pitchDeg: -89 },
      { yawDeg: 37.5, pitchDeg: 12.3 },
    ];
    for (const a of testAngles) {
      const v = anglesToUnitVec(a);
      const len = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
      expect(len).toBeCloseTo(1, 10);
    }
  });

  it('cardinal directions', () => {
    expect(anglesToUnitVec({ yawDeg: 0, pitchDeg: 0 })).toEqual({ x: 0, y: 0, z: 1 });
    const v90 = anglesToUnitVec({ yawDeg: 90, pitchDeg: 0 });
    expect(v90.x).toBeCloseTo(1, 10);
    expect(v90.y).toBeCloseTo(0, 10);
    expect(v90.z).toBeCloseTo(0, 10);
    const vPitch90 = anglesToUnitVec({ yawDeg: 0, pitchDeg: 90 });
    expect(vPitch90.x).toBeCloseTo(0, 10);
    expect(vPitch90.y).toBeCloseTo(1, 10);
    expect(vPitch90.z).toBeCloseTo(0, 10);
    const vNeg90 = anglesToUnitVec({ yawDeg: -90, pitchDeg: 0 });
    expect(vNeg90.x).toBeCloseTo(-1, 10);
    expect(vNeg90.y).toBeCloseTo(0, 10);
    expect(vNeg90.z).toBeCloseTo(0, 10);
    const v180 = anglesToUnitVec({ yawDeg: 180, pitchDeg: 0 });
    expect(v180.x).toBeCloseTo(0, 10);
    expect(v180.y).toBeCloseTo(0, 10);
    expect(v180.z).toBeCloseTo(-1, 10);
    const vPitchNeg90 = anglesToUnitVec({ yawDeg: 0, pitchDeg: -90 });
    expect(vPitchNeg90.x).toBeCloseTo(0, 10);
    expect(vPitchNeg90.y).toBeCloseTo(-1, 10);
    expect(vPitchNeg90.z).toBeCloseTo(0, 10);
  });
});

describe('dot', () => {
  it('dot product of orthogonal vectors = 0', () => {
    expect(dot({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 })).toBe(0);
  });
  it('dot product of same unit vectors = 1', () => {
    expect(dot({ x: 1, y: 0, z: 0 }, { x: 1, y: 0, z: 0 })).toBe(1);
  });
  it('dot product of opposite unit vectors = -1', () => {
    expect(dot({ x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 })).toBe(-1);
  });
});

describe('normalize', () => {
  it('normalizes non-zero vector to length 1', () => {
    const v = normalize({ x: 3, y: 4, z: 0 });
    expect(Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z)).toBeCloseTo(1, 10);
  });
  it('returns zero vector for zero input', () => {
    expect(normalize({ x: 0, y: 0, z: 0 })).toEqual({ x: 0, y: 0, z: 0 });
  });
});

describe('cross', () => {
  it('cross of x and y axes = z axis', () => {
    expect(cross({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 })).toEqual({ x: 0, y: 0, z: 1 });
  });
  it('cross is anti-commutative', () => {
    const a = { x: 1, y: 2, z: 3 };
    const b = { x: 4, y: 5, z: 6 };
    const c1 = cross(a, b);
    const c2 = cross(b, a);
    expect(c1.x).toBe(-c2.x);
    expect(c1.y).toBe(-c2.y);
    expect(c1.z).toBe(-c2.z);
  });
});

describe('angularDistanceDeg', () => {
  it('zero for identical angles', () => {
    expect(angularDistanceDeg({ yawDeg: 0, pitchDeg: 0 }, { yawDeg: 0, pitchDeg: 0 })).toBeCloseTo(
      0,
      10
    );
    expect(
      angularDistanceDeg({ yawDeg: 45, pitchDeg: 30 }, { yawDeg: 45, pitchDeg: 30 })
    ).toBeCloseTo(0, 10);
  });
  it('symmetry', () => {
    const a = { yawDeg: 30, pitchDeg: 20 };
    const b = { yawDeg: -10, pitchDeg: 15 };
    expect(angularDistanceDeg(a, b)).toBeCloseTo(angularDistanceDeg(b, a), 10);
  });
  it('90 degrees between orthogonal vectors', () => {
    expect(angularDistanceDeg({ yawDeg: 0, pitchDeg: 0 }, { yawDeg: 90, pitchDeg: 0 })).toBeCloseTo(
      90,
      10
    );
    expect(angularDistanceDeg({ yawDeg: 0, pitchDeg: 0 }, { yawDeg: 0, pitchDeg: 90 })).toBeCloseTo(
      90,
      10
    );
  });
  it('180 degrees between opposite vectors', () => {
    expect(
      angularDistanceDeg({ yawDeg: 0, pitchDeg: 0 }, { yawDeg: 180, pitchDeg: 0 })
    ).toBeCloseTo(180, 10);
    expect(
      angularDistanceDeg({ yawDeg: 0, pitchDeg: 90 }, { yawDeg: 0, pitchDeg: -90 })
    ).toBeCloseTo(180, 10);
  });
  it('wrap-around: -179 to 179 = 2 degrees', () => {
    expect(
      angularDistanceDeg({ yawDeg: -179, pitchDeg: 0 }, { yawDeg: 179, pitchDeg: 0 })
    ).toBeCloseTo(2, 10);
  });
  it('pitch symmetry', () => {
    expect(
      angularDistanceDeg({ yawDeg: 0, pitchDeg: 30 }, { yawDeg: 0, pitchDeg: -30 })
    ).toBeCloseTo(60, 10);
  });
});

describe('hitTest', () => {
  it('inside returns true', () => {
    expect(hitTest({ yawDeg: 0, pitchDeg: 0 }, { yawDeg: 0, pitchDeg: 0 }, 1)).toBe(true);
    expect(hitTest({ yawDeg: 0.5, pitchDeg: 0 }, { yawDeg: 0, pitchDeg: 0 }, 1)).toBe(true);
  });
  it('exact boundary returns true', () => {
    expect(hitTest({ yawDeg: 1, pitchDeg: 0 }, { yawDeg: 0, pitchDeg: 0 }, 1)).toBe(true);
  });
  it('outside returns false', () => {
    expect(hitTest({ yawDeg: 1.1, pitchDeg: 0 }, { yawDeg: 0, pitchDeg: 0 }, 1)).toBe(false);
    expect(hitTest({ yawDeg: 5, pitchDeg: 0 }, { yawDeg: 0, pitchDeg: 0 }, 1)).toBe(false);
  });
  it('pitch/yaw symmetry', () => {
    expect(hitTest({ yawDeg: 0, pitchDeg: 0.5 }, { yawDeg: 0, pitchDeg: 0 }, 1)).toBe(true);
    expect(hitTest({ yawDeg: 0.3, pitchDeg: 0.4 }, { yawDeg: 0, pitchDeg: 0 }, 0.5)).toBe(true);
    expect(hitTest({ yawDeg: 0.4, pitchDeg: 0.3 }, { yawDeg: 0, pitchDeg: 0 }, 0.5)).toBe(true);
  });
});

describe('focalLengthPx', () => {
  it('f = (W/2) / tan(HFOV/2)', () => {
    const width = 1920;
    const hfov = 103;
    const expected = width / 2 / Math.tan(degToRad(hfov / 2));
    expect(focalLengthPx(width, hfov)).toBeCloseTo(expected, 10);
  });
});

describe('projectVector', () => {
  const view: CameraView = { yawDeg: 0, pitchDeg: 0, hfovDeg: 103, width: 1920, height: 1080 };

  it('center projects to (W/2, H/2)', () => {
    const center = { x: 0, y: 0, z: 1 };
    const result = projectVector(center, view);
    expect(result).not.toBeNull();
    expect(result!.x).toBeCloseTo(view.width / 2, 5);
    expect(result!.y).toBeCloseTo(view.height / 2, 5);
  });

  it('right of center increases sx', () => {
    const right = { x: 0.1, y: 0, z: Math.sqrt(1 - 0.01) };
    const result = projectVector(right, view);
    expect(result).not.toBeNull();
    expect(result!.x).toBeGreaterThan(view.width / 2);
  });

  it('left of center decreases sx', () => {
    const left = { x: -0.1, y: 0, z: Math.sqrt(1 - 0.01) };
    const result = projectVector(left, view);
    expect(result).not.toBeNull();
    expect(result!.x).toBeLessThan(view.width / 2);
  });

  it('above center decreases sy (screen Y down)', () => {
    const up = { x: 0, y: 0.1, z: Math.sqrt(1 - 0.01) };
    const result = projectVector(up, view);
    expect(result).not.toBeNull();
    expect(result!.y).toBeLessThan(view.height / 2);
  });

  it('below center increases sy', () => {
    const down = { x: 0, y: -0.1, z: Math.sqrt(1 - 0.01) };
    const result = projectVector(down, view);
    expect(result).not.toBeNull();
    expect(result!.y).toBeGreaterThan(view.height / 2);
  });

  it('behind camera returns null', () => {
    const behind = { x: 0, y: 0, z: -1 };
    expect(projectVector(behind, view)).toBeNull();
  });

  it('point with z2 <= 0 returns null', () => {
    const pitchedView: CameraView = { ...view, pitchDeg: 89 };
    const behind = { x: 0, y: -1, z: 0 };
    expect(projectVector(behind, pitchedView)).toBeNull();
  });
});

describe('projectAngles', () => {
  const view: CameraView = { yawDeg: 0, pitchDeg: 0, hfovDeg: 103, width: 1920, height: 1080 };

  it('center projects to (W/2, H/2)', () => {
    const result = projectAngles({ yawDeg: 0, pitchDeg: 0 }, view);
    expect(result).not.toBeNull();
    expect(result!.x).toBeCloseTo(view.width / 2, 5);
    expect(result!.y).toBeCloseTo(view.height / 2, 5);
  });

  it('right of center increases sx', () => {
    const result = projectAngles({ yawDeg: 10, pitchDeg: 0 }, view);
    expect(result).not.toBeNull();
    expect(result!.x).toBeGreaterThan(view.width / 2);
  });

  it('above center decreases sy', () => {
    const result = projectAngles({ yawDeg: 0, pitchDeg: 10 }, view);
    expect(result).not.toBeNull();
    expect(result!.y).toBeLessThan(view.height / 2);
  });

  it('behind camera returns null', () => {
    const result = projectAngles({ yawDeg: 180, pitchDeg: 0 }, view);
    expect(result).toBeNull();
  });
});

describe('targetBoundaryVectors', () => {
  it('produces exactly segments vectors', () => {
    const center = { yawDeg: 0, pitchDeg: 0 };
    const vecs = targetBoundaryVectors(center, 1, 24);
    expect(vecs.length).toBe(24);
  });

  it('every vector is a unit vector', () => {
    const center = { yawDeg: 45, pitchDeg: 30 };
    const vecs = targetBoundaryVectors(center, 2.5, 24);
    for (const v of vecs) {
      const len = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
      expect(len).toBeCloseTo(1, 10);
    }
  });

  it('every vector at angular distance radiusDeg from center (tolerance 1e-9)', () => {
    const centers: Angles[] = [
      { yawDeg: 0, pitchDeg: 0 },
      { yawDeg: 45, pitchDeg: 30 },
      { yawDeg: -120, pitchDeg: -60 },
      { yawDeg: 180, pitchDeg: 0 },
      { yawDeg: 0, pitchDeg: 80 },
      { yawDeg: 90, pitchDeg: 80 },
      { yawDeg: -90, pitchDeg: -80 },
    ];
    for (const center of centers) {
      const vecs = targetBoundaryVectors(center, 1.5, 24);
      for (const v of vecs) {
        const dist = angularDistanceDeg(center, {
          yawDeg: radToDeg(Math.atan2(v.x, v.z)),
          pitchDeg: radToDeg(Math.asin(clamp(v.y, -1, 1))),
        });
        expect(Math.abs(dist - 1.5)).toBeLessThan(1e-9);
      }
    }
  });

  it('works with different segment counts', () => {
    const center = { yawDeg: 0, pitchDeg: 0 };
    expect(targetBoundaryVectors(center, 1, 8).length).toBe(8);
    expect(targetBoundaryVectors(center, 1, 12).length).toBe(12);
    expect(targetBoundaryVectors(center, 1, 48).length).toBe(48);
  });
});
