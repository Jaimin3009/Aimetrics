import { useEffect, type Dispatch, type RefObject, type SetStateAction } from 'react';
import type {
  createSessionEngine,
  SessionConfig,
  SessionEngineState,
  SessionPhase,
} from '@valo-sens-lab/engine';
import {
  createPointerLockShell,
  measureRefreshRate,
  type EngineInputEvent,
  type PointerLockShell,
} from '../../input/pointerLockShell';
import type { CrosshairStyle } from '../../state/useSettingsStore';
import {
  renderArena,
  syncCanvasDpr,
  type ArenaViewport,
  type ArenaScratch,
} from '../../render/arenaRenderer';
import { playHitBeep, playMissBeep } from './arenaAudio';
import { maybeAttachTestInjector } from './arenaTestInjector';
import { shouldUpdateHud } from './ArenaHud';

export interface HudSnapshot {
  remainingMs: number;
  score: number;
  accuracy: number;
  hits: number;
  misses: number;
}

export interface DebugStats {
  countsPerSec: number;
  eventRateHz: number;
  yawDeg: number;
  pitchDeg: number;
  lastFrameTimeMs: number;
  lowFps: boolean;
  refreshHz: number;
}

export interface UseArenaLoopProps {
  readonly canvasRef: RefObject<HTMLCanvasElement | null>;
  readonly scratchRef: RefObject<ArenaScratch>;
  readonly engineRef: RefObject<ReturnType<typeof createSessionEngine> | null>;
  readonly shellRef: RefObject<PointerLockShell | null>;
  readonly configRef: RefObject<SessionConfig | null>;
  readonly lastHudMsRef: RefObject<number>;
  readonly phaseRef: RefObject<SessionPhase>;
  readonly finishedRef: RefObject<boolean>;
  readonly lastShotsRef: RefObject<{ hits: number; misses: number }>;
  readonly hudRef: RefObject<HudSnapshot>;
  readonly setPhase: Dispatch<SetStateAction<SessionPhase>>;
  readonly setHud: Dispatch<SetStateAction<HudSnapshot>>;
  readonly setCountdownNumber: Dispatch<SetStateAction<number>>;
  readonly setDebugStats: Dispatch<SetStateAction<DebugStats>>;
  readonly setRefreshHz: Dispatch<SetStateAction<number>>;
  readonly soundEnabled: boolean;
  readonly crosshair: {
    readonly style: CrosshairStyle;
    readonly size: number;
    readonly color: string;
  };
  readonly target: { readonly color: string; readonly colorblindSafe: boolean };
  readonly onKeyDown: (e: KeyboardEvent) => void;
  readonly finalizeSession: (state: SessionEngineState) => void;
  readonly labFinishedRef?: RefObject<((state: SessionEngineState) => boolean) | null>;
  readonly defaultHfovDeg: number;
  readonly hudThrottleMs: number;
}

export function useArenaLoop(props: UseArenaLoopProps): void {
  const {
    canvasRef,
    scratchRef,
    engineRef,
    shellRef,
    configRef,
    lastHudMsRef,
    phaseRef,
    finishedRef,
    lastShotsRef,
    hudRef,
    setPhase,
    setHud,
    setCountdownNumber,
    setDebugStats,
    setRefreshHz,
    soundEnabled,
    crosshair,
    target,
    onKeyDown,
    finalizeSession,
    defaultHfovDeg,
    hudThrottleMs,
  } = props;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio;
    syncCanvasDpr(canvas, canvas.clientWidth, canvas.clientHeight, dpr);

    let shell: PointerLockShell | null = null;
    try {
      shell = createPointerLockShell({
        element: canvas,
        onInput: (event: EngineInputEvent) => {
          engineRef.current?.handleInput(event);
        },
        onPause: () => {
          const eng = engineRef.current;
          if (eng && phaseRef.current === 'running') {
            eng.pause(performance.now());
            setPhase('paused');
          }
        },
      });
      shellRef.current = shell;
    } catch {
      shellRef.current = null;
    }

    const shellNonNull = shell!;
    maybeAttachTestInjector({ engineRef, shellRef, configRef, phaseRef });

    measureRefreshRate({ raf: requestAnimationFrame }).then(hz => {
      setRefreshHz(hz);
    });

    let rafId: number | null = null;
    let stopped = false;
    let lastMs = performance.now();

    const step = (nowMs: number) => {
      if (stopped) return;
      // Keep the scheduler alive for Play Again without ticking or drawing behind results.
      if (finishedRef.current) {
        lastMs = nowMs;
        rafId = requestAnimationFrame(step);
        return;
      }
      const eng = engineRef.current;
      const ctx = canvas.getContext('2d');
      if (eng && ctx && shellNonNull) {
        eng.tick(nowMs, nowMs - lastMs);
        const state = eng.getState(nowMs);
        lastMs = nowMs;

        const viewport: ArenaViewport = {
          cssWidth: canvas.clientWidth,
          cssHeight: canvas.clientHeight,
          devicePixelRatio: dpr,
        };
        renderArena(
          ctx,
          {
            camera: {
              yawDeg: state.yawDeg,
              pitchDeg: state.pitchDeg,
              hfovDeg: configRef.current?.hfovDeg ?? defaultHfovDeg,
            },
            targets: state.activeTargets,
            crosshair: {
              style: crosshair.style,
              size: crosshair.size,
              color: crosshair.color,
            },
            targetColor: target.color,
            colorblindSafe: target.colorblindSafe,
            viewport,
          },
          scratchRef.current
        );
        eng.markRendered(nowMs);

        if (soundEnabled) {
          if (state.hits > lastShotsRef.current.hits) playHitBeep();
          else if (state.misses > lastShotsRef.current.misses) playMissBeep();
          lastShotsRef.current = { hits: state.hits, misses: state.misses };
        }

        if (shouldUpdateHud(lastHudMsRef.current, nowMs, hudThrottleMs)) {
          lastHudMsRef.current = nowMs;
          const remaining = Math.max(0, state.durationMs - state.activeMs);
          const next: HudSnapshot = {
            remainingMs: remaining,
            score: state.score,
            accuracy: state.accuracy,
            hits: state.hits,
            misses: state.misses,
          };
          hudRef.current = next;
          setHud(next);
          setCountdownNumber(state.countdownNumber);
          setDebugStats(prev => ({
            ...prev,
            countsPerSec: shellNonNull.diagnostics.countsPerSec,
            eventRateHz: shellNonNull.diagnostics.eventRateHz,
            yawDeg: state.yawDeg,
            pitchDeg: state.pitchDeg,
            lastFrameTimeMs: nowMs - lastMs,
            lowFps: state.lowFps,
          }));
        }

        if (
          (state.phase === 'finished' || props.labFinishedRef?.current?.(state)) &&
          !finishedRef.current
        ) {
          finishedRef.current = true;
          phaseRef.current = 'results';
          shellNonNull.exitLock();
          void finalizeSession(state);
          rafId = requestAnimationFrame(step);
          return;
        }

        if (state.phase !== phaseRef.current) {
          phaseRef.current = state.phase;
          setPhase(state.phase);
        }
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);

    const onResize = () => {
      syncCanvasDpr(canvas, canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    void canvas.focus?.();

    return () => {
      stopped = true;
      if (rafId) cancelAnimationFrame(rafId);
      shell?.dispose();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
