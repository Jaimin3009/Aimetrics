import { createGridshotMode } from './gridshot.js';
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

export const TRAINING_MODE_IDS: readonly string[] = ['gridshot'];

registerMode({
  modeId: 'gridshot',
  defaultDurationMs: 60000,
  create: options => createGridshotMode(options),
});
