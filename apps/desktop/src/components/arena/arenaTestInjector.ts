import type { MutableRefObject } from 'react';
import {
  SessionEngine,
  createAimMode,
  type SessionConfig,
  type SessionEngineState,
  type SessionPhase,
  type createSessionEngine,
} from '@valo-sens-lab/engine';
import type { PointerLockShell } from '../../input/pointerLockShell';

export interface TestInjectorDeps {
  readonly engineRef: MutableRefObject<ReturnType<typeof createSessionEngine> | null>;
  readonly shellRef: MutableRefObject<PointerLockShell | null>;
  readonly configRef: MutableRefObject<SessionConfig | null>;
  readonly phaseRef: MutableRefObject<SessionPhase>;
}

const DEFAULT_YAW_DEG_PER_COUNT = 0.07;

function aimDelta(
  config: SessionConfig | null,
  state: SessionEngineState,
  targetYaw: number,
  targetPitch: number
): { dx: number; dy: number } {
  const yawDegPerCount = config?.yawDegPerCount ?? DEFAULT_YAW_DEG_PER_COUNT;
  const delta = yawDegPerCount * config!.sens * config!.countScale;
  return {
    dx: (targetYaw - state.yawDeg) / delta,
    dy: -(targetPitch - state.pitchDeg) / delta,
  };
}

/**
 * Test-only input injector for E2E / vitest scripting of aim training sessions.
 *
 * This is ONLY attached when `import.meta.env.VITE_ENABLE_TEST_INJECTOR === 'true'`.
 * Vite replaces that env check with `false` in production builds, so the entire
 * body (and the `__VALO_TEST_INJECTOR__` symbol) is tree-shaken out of release
 * bundles. Never call this from production code paths.
 */
export function maybeAttachTestInjector(deps: TestInjectorDeps): void {
  if (import.meta.env.VITE_ENABLE_TEST_INJECTOR !== 'true') return;

  const { engineRef, shellRef, configRef, phaseRef } = deps;

  const injector = {
    start: (
      modeId = 'gridshot',
      seed = 1,
      sens = 0.17,
      durationMs = 30000,
      hfovDeg = 103,
      modeOptions?: Record<string, unknown>,
      nowMs = performance.now()
    ): void => {
      let eng = engineRef.current;
      if (!eng || eng.getState(nowMs).phase === 'finished') {
        const mode = createAimMode(modeId, modeOptions);
        const config: SessionConfig = {
          modeId,
          seed,
          sens,
          countScale: 1,
          hfovDeg,
          invertY: false,
          durationMs: mode.defaultDurationMs ?? durationMs,
          refreshHz: 60,
          inputMode: shellRef.current?.inputMode ?? 'unadjusted',
          ...(modeOptions !== undefined ? { modeOptions } : {}),
        };
        eng = new SessionEngine(config, mode);
        engineRef.current = eng;
        configRef.current = config;
      }
      eng.start(nowMs);
      phaseRef.current = 'countdown';
    },

    inject: (
      event:
        | { type: 'move'; t: number; dx: number; dy: number }
        | { type: 'down'; t: number; button: number }
    ): void => {
      engineRef.current?.handleInput(event as never);
    },

    getState: (tMs = performance.now()): SessionEngineState =>
      engineRef.current?.getState(tMs) ?? ({} as SessionEngineState),

    aimAtAndShoot: (tMs: number, targetYaw: number, targetPitch: number): void => {
      const eng = engineRef.current;
      const config = configRef.current;
      if (!eng || !config) return;
      const state = eng.getState(tMs);
      const { dx, dy } = aimDelta(config, state, targetYaw, targetPitch);
      eng.handleInput({ type: 'move', t: tMs, dx, dy });
      eng.handleInput({ type: 'down', t: tMs, button: 0 });
    },

    shoot: (tMs: number): void => {
      engineRef.current?.handleInput({ type: 'down', t: tMs, button: 0 });
    },

    tick: (tMs: number, frameDeltaMs = 16): void => {
      const eng = engineRef.current;
      if (!eng) return;
      eng.tick(tMs, frameDeltaMs);
      eng.markRendered(tMs);
    },

    finish: (tMs = performance.now()): void => {
      const eng = engineRef.current;
      if (!eng) return;
      const state = eng.getState(tMs);
      if (state.phase !== 'running') return;
      // activeMs is computed from wall-clock time, so jump the clock forward so
      // activeMs >= durationMs and the session crosses into `finished`.
      const futureT = tMs + (state.durationMs - state.activeMs) + 1;
      eng.tick(futureT, 16);
      eng.markRendered(futureT);
    },

    runToEnd: (tEndMs = performance.now() + 60000): void => {
      const eng = engineRef.current;
      if (!eng) return;
      const state = eng.getState(tEndMs);
      if (state.phase !== 'running') return;
      const futureT = tEndMs + (state.durationMs - state.activeMs) + 1;
      eng.tick(futureT, 16);
      eng.markRendered(futureT);
    },
  };

  (window as unknown as { __VALO_TEST_INJECTOR__?: typeof injector }).__VALO_TEST_INJECTOR__ =
    injector;
}
