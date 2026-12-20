export { VERSION } from './version.js';
export { ENGINE_VERSION } from './types.js';
export { TARGET_RADIUS_PRESETS } from './types.js';
export { GRIDSHOT_MODE, createGridshotMode, type GridshotModeOptions } from './modes/gridshot.js';
export { SessionEngine, createSessionEngine } from './sessionEngine.js';
export {
  createAimMode,
  registerMode,
  listModes,
  TRAINING_MODE_IDS,
  type AimModeFactory,
  type ModeMetadata,
} from './modes/registry.js';

export type {
  SessionPhase,
  SessionConfig,
  ActiveTarget,
  TargetSpawn,
  ModeTargetDelta,
  AimModeDefinition,
  TrialOutcomeRecord,
  TrialOutcomeMetrics,
  SessionSummary,
  SessionEngineState,
  EngineInputEvent,
  EngineMoveEvent,
  EngineDownEvent,
  AimModeTickContext,
  AimModeTickResult,
  AimModeStats,
  AimModeTrackingState,
  TargetVariant,
  TargetColorHint,
  TargetShape,
  TargetMetadata,
  TrialOutcome,
} from './types.js';

export const ENGINE_NAME = '@valo-sens-lab/engine';
