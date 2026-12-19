export { VERSION } from './version.js';
export { ENGINE_VERSION } from './types.js';
export { TARGET_RADIUS_PRESETS } from './types.js';
export { GRIDSHOT_MODE } from './modes/gridshot.js';
export { SessionEngine, createSessionEngine } from './sessionEngine.js';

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
} from './types.js';

export const ENGINE_NAME = '@valo-sens-lab/engine';
