const CM_PER_INCH = 2.54;
const YAW_DEG_PER_COUNT = 0.07;
const CM_PER_360_NUMERATOR = 914.4;

function validatePositiveFinite(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive finite number, got ${value}`);
  }
}

export function edpi(dpi: number, sens: number): number {
  validatePositiveFinite(dpi, 'dpi');
  validatePositiveFinite(sens, 'sens');
  return dpi * sens;
}

export function cmPer360(dpi: number, sens: number, yawDegPerCount = YAW_DEG_PER_COUNT): number {
  validatePositiveFinite(dpi, 'dpi');
  validatePositiveFinite(sens, 'sens');
  validatePositiveFinite(yawDegPerCount, 'yawDegPerCount');
  const e = edpi(dpi, sens);
  return CM_PER_360_NUMERATOR / (yawDegPerCount * e);
}

export function inPer360(dpi: number, sens: number, yawDegPerCount = YAW_DEG_PER_COUNT): number {
  validatePositiveFinite(dpi, 'dpi');
  validatePositiveFinite(sens, 'sens');
  validatePositiveFinite(yawDegPerCount, 'yawDegPerCount');
  return cmPer360(dpi, sens, yawDegPerCount) / CM_PER_INCH;
}

export function degPerCount(sens: number, yawDegPerCount: number, countScale = 1): number {
  validatePositiveFinite(sens, 'sens');
  validatePositiveFinite(yawDegPerCount, 'yawDegPerCount');
  validatePositiveFinite(countScale, 'countScale');
  return yawDegPerCount * sens * countScale;
}

export function sensFromCmPer360(
  dpi: number,
  cmPer360: number,
  yawDegPerCount = YAW_DEG_PER_COUNT
): number {
  validatePositiveFinite(dpi, 'dpi');
  validatePositiveFinite(cmPer360, 'cmPer360');
  validatePositiveFinite(yawDegPerCount, 'yawDegPerCount');
  return CM_PER_360_NUMERATOR / (yawDegPerCount * dpi * cmPer360);
}

export function sensFromEdpi(dpi: number, edpi: number): number {
  validatePositiveFinite(dpi, 'dpi');
  validatePositiveFinite(edpi, 'edpi');
  return edpi / dpi;
}

export function cmPer360ToInPer360(cmPer360: number): number {
  validatePositiveFinite(cmPer360, 'cmPer360');
  return cmPer360 / CM_PER_INCH;
}

export function inPer360ToCmPer360(inPer360: number): number {
  validatePositiveFinite(inPer360, 'inPer360');
  return inPer360 * CM_PER_INCH;
}

export function turn180Cm(cmPer360: number): number {
  validatePositiveFinite(cmPer360, 'cmPer360');
  return cmPer360 / 2;
}
