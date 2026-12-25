export { VERSION } from './version.js';
export { ENGINE_VERSION } from './types.js';
export { TARGET_RADIUS_PRESETS } from './types.js';
export { GRIDSHOT_MODE, createGridshotMode, type GridshotModeOptions } from './modes/gridshot.js';
export {
  MICROSHOT_MODE,
  createMicroshotMode,
  type MicroshotModeOptions,
} from './modes/microshot.js';
export { FLICK_MODE, createFlickMode, type FlickModeOptions } from './modes/flick.js';
export {
  PRECISION_MODE,
  createPrecisionMode,
  type PrecisionModeOptions,
} from './modes/precision.js';
export { HEADSHOT_MODE, createHeadshotMode, type HeadshotModeOptions } from './modes/headshot.js';
export { REFLEX_MODE, createReflexMode, type ReflexModeOptions } from './modes/reflex.js';
export { TRACKING_MODE, createTrackingMode, type TrackingModeOptions } from './modes/tracking.js';
export {
  CROSSHAIR_STABILITY_MODE,
  createCrosshairStabilityMode,
  type CrosshairStabilityModeOptions,
  type HoldTrajectory,
  type HoldTrajectoryPoint,
} from './modes/crosshairStability.js';
export { SIXSHOT_MODE, createSixshotMode, type SixshotModeOptions } from './modes/sixshot.js';
export {
  MOVING_TARGET_MODE,
  createMovingTargetMode,
  type MovingTargetModeOptions,
} from './modes/movingTarget.js';
export {
  CLOSE_RANGE_FLICK_MODE,
  createCloseRangeFlickMode,
  type CloseRangeFlickModeOptions,
} from './modes/closeRangeFlick.js';
export {
  TARGET_SWITCHING_MODE,
  createTargetSwitchingMode,
  type TargetSwitchingModeOptions,
} from './modes/targetSwitching.js';
export {
  VALORANT_PRACTICE_MODE,
  createValorantPracticeMode,
  type ValorantPracticeModeOptions,
  type ValorantDifficulty,
} from './modes/valorantPractice.js';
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

export * from './labRunner.js';
