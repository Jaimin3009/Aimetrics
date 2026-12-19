export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Angles {
  yawDeg: number;
  pitchDeg: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface CameraView {
  yawDeg: number;
  pitchDeg: number;
  hfovDeg: number;
  width: number;
  height: number;
}

export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;

export function degToRad(deg: number): number {
  return deg * DEG_TO_RAD;
}

export function radToDeg(rad: number): number {
  return rad * RAD_TO_DEG;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function wrapYawDeg(yaw: number): number {
  const wrapped = ((((yaw + 180) % 360) + 360) % 360) - 180;
  return wrapped;
}

export function clampPitchDeg(pitch: number): number {
  return clamp(pitch, -89, 89);
}

export function anglesToUnitVec(angles: Angles): Vec3 {
  const yawRad = degToRad(angles.yawDeg);
  const pitchRad = degToRad(angles.pitchDeg);
  const cosP = Math.cos(pitchRad);
  return {
    x: cosP * Math.sin(yawRad),
    y: Math.sin(pitchRad),
    z: cosP * Math.cos(yawRad),
  };
}

export function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function normalize(v: Vec3): Vec3 {
  const len = Math.sqrt(dot(v, v));
  if (len === 0) return { x: 0, y: 0, z: 0 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function angularDistanceDeg(a: Angles, b: Angles): number {
  const va = anglesToUnitVec(a);
  const vb = anglesToUnitVec(b);
  const d = dot(va, vb);
  const clamped = clamp(d, -1, 1);
  return radToDeg(Math.acos(clamped));
}

export function hitTest(crosshair: Angles, targetCenter: Angles, targetRadiusDeg: number): boolean {
  return angularDistanceDeg(crosshair, targetCenter) <= targetRadiusDeg;
}

export function focalLengthPx(width: number, hfovDeg: number): number {
  const halfFovRad = degToRad(hfovDeg / 2);
  return width / 2 / Math.tan(halfFovRad);
}

export function projectVector(t: Vec3, view: CameraView): ScreenPoint | null {
  const cosY = Math.cos(degToRad(view.yawDeg));
  const sinY = Math.sin(degToRad(view.yawDeg));
  const cosP = Math.cos(degToRad(view.pitchDeg));
  const sinP = Math.sin(degToRad(view.pitchDeg));

  const x1 = t.x * cosY - t.z * sinY;
  const z1 = t.x * sinY + t.z * cosY;

  const y2 = t.y * cosP - z1 * sinP;
  const z2 = t.y * sinP + z1 * cosP;

  if (z2 <= 0) return null;

  const f = focalLengthPx(view.width, view.hfovDeg);
  const sx = view.width / 2 + (f * x1) / z2;
  const sy = view.height / 2 - (f * y2) / z2;

  return { x: sx, y: sy };
}

export function projectAngles(target: Angles, view: CameraView): ScreenPoint | null {
  const vec = anglesToUnitVec(target);
  return projectVector(vec, view);
}

export function targetBoundaryVectors(center: Angles, radiusDeg: number, segments = 24): Vec3[] {
  const centerVec = anglesToUnitVec(center);
  const radiusRad = degToRad(radiusDeg);

  let tangentX: Vec3;
  if (Math.abs(centerVec.y) < 0.999) {
    tangentX = normalize(cross(centerVec, { x: 0, y: 1, z: 0 }));
  } else {
    tangentX = normalize(cross(centerVec, { x: 1, y: 0, z: 0 }));
  }
  const tangentY = cross(centerVec, tangentX);

  const results: Vec3[] = [];
  for (let i = 0; i < segments; i++) {
    const angle = (i * 2 * Math.PI) / segments;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const cosR = Math.cos(radiusRad);
    const sinR = Math.sin(radiusRad);

    const vec: Vec3 = {
      x: centerVec.x * cosR + (tangentX.x * cosA + tangentY.x * sinA) * sinR,
      y: centerVec.y * cosR + (tangentX.y * cosA + tangentY.y * sinA) * sinR,
      z: centerVec.z * cosR + (tangentX.z * cosA + tangentY.z * sinA) * sinR,
    };
    results.push(normalize(vec));
  }
  return results;
}
