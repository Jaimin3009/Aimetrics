import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  createSessionEngine,
  GRIDSHOT_MODE,
  ENGINE_VERSION,
  type SessionConfig,
  type SessionEngineState,
  type SessionPhase,
} from '@valo-sens-lab/engine';
import {
  createPointerLockShell,
  measureRefreshRate,
  type PointerLockShell,
} from '../../input/pointerLockShell';
import {
  syncCanvasDpr,
  renderArena,
  createArenaScratch,
  type ArenaViewport,
} from '../../render/arenaRenderer';
import { ArenaHud, shouldUpdateHud } from './ArenaHud';
import { InputStatusBanner, PauseOverlay } from './InputStatusOverlays';
import { DebugOverlay } from './DebugOverlay';
import { ResultsScreen } from './ResultsScreen';
import { maybeAttachTestInjector } from './arenaTestInjector';
import { useSettingsStore } from '../../state/useSettingsStore';
import { useProfileStore } from '../../state/useProfileStore';
import { getDataService, gridshotConfigHash } from '../../data/appData';
import type { PersonalBestRecord } from '../../data/schemas';

const APP_VERSION = '0.1.0';
const DEFAULT_HFOV_DEG = 103;
const HUD_THROTTLE_MS = 100;
const DURATIONS: readonly number[] = [30000, 60000, 90000] as const;

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioContext) {
    const Ctor =
      (
        window as unknown as {
          AudioContext?: typeof AudioContext;
          webkitAudioContext?: typeof AudioContext;
        }
      ).AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioContext = new Ctor();
    } catch {
      return null;
    }
  }
  return audioContext;
}

function playTone(frequency: number, durationMs: number, volume: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {
      // ignore resume errors in headless/test environments
    });
  }
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;
  gainNode.gain.value = volume;
  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);
  const now = ctx.currentTime;
  oscillator.start(now);
  oscillator.stop(now + durationMs / 1000);
}

function playHitBeep(): void {
  playTone(880, 80, 0.12);
}

function playMissBeep(): void {
  playTone(220, 160, 0.12);
}

export interface ArenaSessionProps {
  readonly onExit?: () => void;
}

export function ArenaSession({ onExit }: ArenaSessionProps) {
  const {
    crosshair,
    target,
    invertY,
    soundEnabled,
    debugOverlay: debugOverlayEnabled,
  } = useSettingsStore();
  const { activeProfile } = useProfileStore();
  const navigate = useNavigate();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scratchRef = useRef(createArenaScratch());
  const engineRef = useRef<ReturnType<typeof createSessionEngine> | null>(null);
  const shellRef = useRef<PointerLockShell | null>(null);
  const configRef = useRef<SessionConfig | null>(null);
  const lastHudMsRef = useRef(0);
  const phaseRef = useRef<SessionPhase>('idle');
  const finishedRef = useRef(false);
  const finalizingRef = useRef(false);
  const lastShotsRef = useRef({ hits: 0, misses: 0 });
  const hudRef = useRef({
    remainingMs: 0,
    score: 0,
    accuracy: 0,
    hits: 0,
    misses: 0,
  });

  const [phase, setPhase] = useState<SessionPhase>('idle');
  const [durationMs, setDurationMs] = useState<number>(DURATIONS[0]!);
  const [refreshHz, setRefreshHz] = useState(0);
  const [debugVisible, setDebugVisible] = useState(debugOverlayEnabled);
  const [inputMode, setInputMode] = useState<'unadjusted' | 'adjusted'>('unadjusted');
  const [hud, setHud] = useState({
    remainingMs: 0,
    score: 0,
    accuracy: 0,
    hits: 0,
    misses: 0,
  });
  const [countdownNumber, setCountdownNumber] = useState(0);
  const [debugStats, setDebugStats] = useState({
    countsPerSec: 0,
    eventRateHz: 0,
    yawDeg: 0,
    pitchDeg: 0,
    lastFrameTimeMs: 0,
    lowFps: false,
    refreshHz: 0,
  });
  const [results, setResults] = useState<{
    mode: string;
    score: number;
    accuracy: number;
    hits: number;
    misses: number;
    durationMs: number;
    inputMode: 'unadjusted' | 'adjusted';
    refreshHz: number;
    lowFps: boolean;
    saveStatus: 'saved' | 'error' | null;
    personalBest: PersonalBestRecord | null;
    personalBestUpdated: boolean;
  } | null>(null);

  const handlePause = useCallback(() => {
    const eng = engineRef.current;
    if (eng && phaseRef.current === 'running') {
      eng.pause(performance.now());
      setPhase('paused');
    }
  }, []);

  const handleResume = useCallback(() => {
    const eng = engineRef.current;
    if (eng && phaseRef.current === 'paused') {
      eng.resume(performance.now());
      setPhase('running');
    }
  }, []);

  const handleRestart = useCallback(() => {
    const eng = engineRef.current;
    if (eng) {
      eng.restart(performance.now());
      finishedRef.current = false;
      finalizingRef.current = false;
      setPhase('countdown');
      setResults(null);
    }
  }, []);

  const handleExit = useCallback(() => {
    const eng = engineRef.current;
    if (eng) eng.abort(performance.now());
    shellRef.current?.exitLock();
    finishedRef.current = false;
    finalizingRef.current = false;
    setPhase('idle');
    setResults(null);
    onExit?.();
  }, [onExit]);

  const finalizeSession = useCallback(
    async (state: SessionEngineState) => {
      if (finalizingRef.current) return;
      finalizingRef.current = true;
      const profile = activeProfile;
      const config = configRef.current;
      if (!profile || !config) {
        setPhase('results');
        return;
      }
      try {
        const dataService = getDataService();
        const trials = engineRef.current!.getSummary().trials;
        const result = await dataService.saveTrainingSession({
          profileId: profile.id,
          mode: config.modeId,
          sensUsed: config.sens,
          hfovDeg: config.hfovDeg,
          inputMode: config.inputMode,
          refreshHz: config.refreshHz,
          seed: config.seed,
          durationMs: config.durationMs,
          pausedMs: state.pausedMs,
          lowFps: state.lowFps,
          engineVersion: ENGINE_VERSION,
          appVersion: APP_VERSION,
          score: state.score,
          accuracy: state.accuracy,
          trials: trials.map(t => ({
            outcome: t.outcome,
            metricsJson: t.metrics,
            trajectory: t.trajectory,
          })),
          configHash: gridshotConfigHash(config.durationMs, config.sens),
        });
        setResults({
          mode: config.modeId,
          score: state.score,
          accuracy: state.accuracy,
          hits: state.hits,
          misses: state.misses,
          durationMs: config.durationMs,
          inputMode: config.inputMode,
          refreshHz: config.refreshHz,
          lowFps: state.lowFps,
          saveStatus: 'saved',
          personalBest: result.personalBest,
          personalBestUpdated: result.personalBestUpdated,
        });
      } catch {
        setResults({
          mode: config.modeId,
          score: state.score,
          accuracy: state.accuracy,
          hits: state.hits,
          misses: state.misses,
          durationMs: config.durationMs,
          inputMode: config.inputMode,
          refreshHz: config.refreshHz,
          lowFps: state.lowFps,
          saveStatus: 'error',
          personalBest: null,
          personalBestUpdated: false,
        });
      }
      setPhase('results');
    },
    [activeProfile]
  );

  const beginSession = useCallback(
    async (restart = false) => {
      const shell = shellRef.current;
      if (!shell) return;
      try {
        await shell.requestLock();
      } catch {
        return;
      }
      const now = performance.now();
      let eng = engineRef.current;
      if (!eng) {
        const profile = activeProfile;
        if (!profile) return;
        const seed = Math.floor(Math.random() * 1000000);
        const config: SessionConfig = {
          modeId: 'gridshot',
          seed,
          sens: profile.sens,
          countScale: profile.count_scale,
          hfovDeg: profile.hfov_deg,
          invertY,
          durationMs,
          refreshHz: refreshHz || 60,
          inputMode: shell.inputMode,
        };
        eng = createSessionEngine(config, GRIDSHOT_MODE);
        engineRef.current = eng;
        configRef.current = config;
        setInputMode(shell.inputMode);
      }
      if (restart) {
        eng.restart(now);
        finishedRef.current = false;
        finalizingRef.current = false;
        setResults(null);
      } else {
        eng.start(now);
      }
      phaseRef.current = 'countdown';
      setPhase('countdown');
    },
    [activeProfile, durationMs, invertY, refreshHz]
  );

  const handleStart = useCallback(() => {
    void beginSession(false);
  }, [beginSession]);

  const handlePlayAgain = useCallback(() => {
    void beginSession(true);
  }, [beginSession]);

  const handleViewDashboard = useCallback(() => {
    shellRef.current?.exitLock();
    navigate('/');
  }, [navigate]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (phaseRef.current === 'running') {
          handlePause();
        } else if (phaseRef.current === 'paused') {
          handleExit();
        }
        return;
      }
      if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        if (phaseRef.current === 'idle') {
          void handleStart();
        } else if (phaseRef.current === 'paused') {
          handleResume();
        }
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        if (
          phaseRef.current === 'running' ||
          phaseRef.current === 'paused' ||
          phaseRef.current === 'finished' ||
          phaseRef.current === 'results'
        ) {
          handleRestart();
        }
        return;
      }
      if (e.key === 'F3') {
        setDebugVisible(v => !v);
        return;
      }
      if (e.key === 'F11') {
        e.preventDefault();
        try {
          if (!document.fullscreenElement) {
            void document.documentElement.requestFullscreen();
          } else {
            void document.exitFullscreen();
          }
        } catch {
          // fullscreen not supported/allowed; continue windowed
        }
        return;
      }
    },
    [handlePause, handleExit, handleResume, handleStart, handleRestart]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio;
    syncCanvasDpr(canvas, canvas.clientWidth, canvas.clientHeight, dpr);

    let shell: PointerLockShell | null = null;
    try {
      shell = createPointerLockShell({
        element: canvas,
        onInput: event => {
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
      setInputMode(shell.inputMode);
    } catch {
      shellRef.current = null;
    }

    const shellNonNull = shell!;
    measureRefreshRate({ raf: requestAnimationFrame }).then(hz => {
      setRefreshHz(hz);
      setDebugStats(prev => ({ ...prev, refreshHz: hz }));
    });

    let rafId: number | null = null;
    let stopped = false;
    let lastMs = performance.now();

    const step = (nowMs: number) => {
      if (stopped) return;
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
              hfovDeg: configRef.current?.hfovDeg ?? DEFAULT_HFOV_DEG,
            },
            targets: state.activeTargets.map(t => ({
              id: t.targetId,
              yawDeg: t.yawDeg,
              pitchDeg: t.pitchDeg,
              rDeg: t.rDeg,
            })),
            crosshair: { style: crosshair.style, size: crosshair.size, color: crosshair.color },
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

        if (shouldUpdateHud(lastHudMsRef.current, nowMs, HUD_THROTTLE_MS)) {
          lastHudMsRef.current = nowMs;
          const remaining = Math.max(0, state.durationMs - state.activeMs);
          const next = {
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

        if (state.phase === 'finished' && !finishedRef.current) {
          finishedRef.current = true;
          stopped = true;
          shellNonNull.exitLock();
          if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
          void finalizeSession(state);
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
    window.addEventListener('keydown', handleKeyDown);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    void canvas.focus?.();

    maybeAttachTestInjector({
      engineRef,
      shellRef,
      configRef,
      phaseRef,
    });

    return () => {
      stopped = true;
      if (rafId) cancelAnimationFrame(rafId);
      shell?.dispose();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      data-testid="arena-session"
      tabIndex={-1}
      className="fixed inset-0 z-[60] bg-[#0E0F13] text-[var(--color-text)] outline-none"
      style={{ touchAction: 'none' }}
      onKeyDown={e => handleKeyDown(e.nativeEvent)}
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" aria-hidden="true" />

      {phase === 'idle' && (
        <div className="absolute inset-0 flex items-center justify-center p-6">
          <div
            className="w-full max-w-md rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center shadow-2xl"
            data-testid="arena-idle"
          >
            <h2 className="mb-2 text-2xl font-bold text-[var(--color-text)]">Gridshot</h2>
            <p className="mb-6 text-sm leading-relaxed text-[var(--color-muted)]">
              3×3 grid, cell spacing 12°, 3 targets active, radius L. New target appears in a random
              free cell after each hit. Score: max(0, 100×hits − 50×misses). Click Start to lock the
              pointer and begin.
            </p>
            <div className="mb-6 flex justify-center gap-3">
              {DURATIONS.map(d => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDurationMs(d)}
                  className={`rounded-md border px-3 py-1.5 text-sm ${
                    d === durationMs
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-white'
                      : 'border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-text)] hover:bg-[var(--color-surface-2)]'
                  }`}
                >
                  {d / 1000}s
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleStart}
              data-testid="btn-start-gridshot"
              className="btn btn-primary w-full"
            >
              Start Gridshot
            </button>
          </div>
        </div>
      )}

      {phase === 'countdown' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            data-testid="countdown-overlay"
            className="font-mono text-9xl font-bold text-[var(--color-accent)]"
          >
            {countdownNumber > 0 ? countdownNumber : 3}
          </div>
        </div>
      )}

      {(phase === 'running' || phase === 'paused') && (
        <>
          <ArenaHud
            visible={phase === 'running'}
            remainingMs={hud.remainingMs}
            score={hud.score}
            accuracy={hud.accuracy}
            hits={hud.hits}
            misses={hud.misses}
          />
          <InputStatusBanner inputMode={inputMode} />
          {debugVisible && (
            <DebugOverlay
              visible
              inputMode={inputMode}
              countsPerSec={debugStats.countsPerSec}
              eventRateHz={debugStats.eventRateHz}
              refreshHz={debugStats.refreshHz}
              yawDeg={debugStats.yawDeg}
              pitchDeg={debugStats.pitchDeg}
              lastFrameTimeMs={debugStats.lastFrameTimeMs}
              lowFps={debugStats.lowFps}
            />
          )}
          {debugStats.lowFps && phase === 'running' && (
            <div
              role="status"
              aria-label="Low FPS warning"
              data-testid="low-fps-warning"
              className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-[var(--color-warn)] bg-[var(--color-warn)]/10 px-3 py-2 text-sm text-[var(--color-warn)] shadow-md"
            >
              Low FPS &mdash; results may be less precise (p95 frame time &gt; 12 ms)
            </div>
          )}
          {phase === 'paused' && (
            <PauseOverlay
              paused
              onResume={handleResume}
              onRestart={handleRestart}
              onExit={handleExit}
            />
          )}
        </>
      )}

      {phase === 'results' && results && (
        <ResultsScreen
          mode={results.mode}
          score={results.score}
          accuracy={results.accuracy}
          hits={results.hits}
          misses={results.misses}
          durationMs={results.durationMs}
          inputMode={results.inputMode}
          refreshHz={results.refreshHz}
          lowFps={results.lowFps}
          saveStatus={results.saveStatus}
          personalBest={results.personalBest}
          personalBestUpdated={results.personalBestUpdated}
          onPlayAgain={handlePlayAgain}
          onBackToTraining={handleExit}
          onViewDashboard={handleViewDashboard}
        />
      )}
    </div>
  );
}
