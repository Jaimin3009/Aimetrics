import { createGridshotMode } from './gridshot.js';
import { createMicroshotMode } from './microshot.js';
import { createFlickMode } from './flick.js';
import { createPrecisionMode } from './precision.js';
import { createHeadshotMode } from './headshot.js';
import { createReflexMode } from './reflex.js';
import { createTrackingMode } from './tracking.js';
import { createCrosshairStabilityMode } from './crosshairStability.js';
import { createSixshotMode } from './sixshot.js';
import { createMovingTargetMode } from './movingTarget.js';
import { createCloseRangeFlickMode } from './closeRangeFlick.js';
import { createTargetSwitchingMode } from './targetSwitching.js';
import { createValorantPracticeMode } from './valorantPractice.js';
import type { AimModeDefinition } from '../types.js';

export type AimModeFactory = (options?: Record<string, unknown>) => AimModeDefinition;

export interface ModeMetadata {
  readonly modeId: string;
  readonly defaultDurationMs: number;
  readonly create: AimModeFactory;
}

const registry = new Map<string, AimModeFactory>();

export function registerMode(metadata: ModeMetadata): void {
  if (registry.has(metadata.modeId)) {
    throw new Error(`Aim mode already registered: ${metadata.modeId}`);
  }
  registry.set(metadata.modeId, metadata.create);
}

export function createAimMode(
  modeId: string,
  options?: Record<string, unknown>
): AimModeDefinition {
  const create = registry.get(modeId);
  if (!create) {
    throw new RangeError(`Unknown aim mode: ${modeId}`);
  }
  return create(options);
}

export function listModes(): readonly string[] {
  return [...registry.keys()];
}

export const TRAINING_MODE_IDS: readonly string[] = [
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

registerMode({
  modeId: 'gridshot',
  defaultDurationMs: 60000,
  create: options => createGridshotMode(options),
});
registerMode({
  modeId: 'microshot',
  defaultDurationMs: 60000,
  create: options => createMicroshotMode(options),
});
registerMode({
  modeId: 'flick',
  defaultDurationMs: 60000,
  create: options => createFlickMode(options),
});
registerMode({
  modeId: 'precision',
  defaultDurationMs: 60000,
  create: options => createPrecisionMode(options),
});
registerMode({
  modeId: 'headshot',
  defaultDurationMs: 60000,
  create: options => createHeadshotMode(options),
});
registerMode({
  modeId: 'reflex',
  defaultDurationMs: 60000,
  create: options => createReflexMode(options),
});
registerMode({
  modeId: 'tracking',
  defaultDurationMs: 30000,
  create: options => createTrackingMode(options),
});
registerMode({
  modeId: 'crosshair-stability',
  defaultDurationMs: 60000,
  create: options => createCrosshairStabilityMode(options),
});
registerMode({
  modeId: 'sixshot',
  defaultDurationMs: 60000,
  create: options => createSixshotMode(options),
});
registerMode({
  modeId: 'moving-target',
  defaultDurationMs: 60000,
  create: options => createMovingTargetMode(options),
});
registerMode({
  modeId: 'close-range-flick',
  defaultDurationMs: 60000,
  create: options => createCloseRangeFlickMode(options),
});
registerMode({
  modeId: 'target-switching',
  defaultDurationMs: 60000,
  create: options => createTargetSwitchingMode(options),
});
registerMode({
  modeId: 'valorant-practice',
  defaultDurationMs: 300000,
  create: options => createValorantPracticeMode(options),
});
