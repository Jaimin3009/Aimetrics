import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  createSessionEngine,
  createAimMode,
  ENGINE_VERSION,
  type SessionConfig,
  type SessionEngineState,
  type SessionPhase,
  type HoldTrajectory,
  type SessionSummary,
} from '@valo-sens-lab/engine';
import type { PointerLockShell } from '../../input/pointerLockShell';
import { createArenaScratch, type ArenaScratch } from '../../render/arenaRenderer';
import { useSettingsStore } from '../../state/useSettingsStore';
import { useProfileStore } from '../../state/useProfileStore';
import { getDataService, makeTrainingConfigHash } from '../../data/appData';
import type { PersonalBestRecord } from '../../data/schemas';
import { menuModeFor } from '../training/modeCatalog';
import { ArenaHud } from './ArenaHud';
import { ArenaIdlePanel } from './ArenaIdlePanel';
import { InputStatusBanner, PauseOverlay } from './InputStatusOverlays';
import { DebugOverlay } from './DebugOverlay';
import { ResultsScreen } from './ResultsScreen';
import { useArenaKeyboard } from './useArenaKeyboard';
import { useArenaLoop, type DebugStats, type HudSnapshot } from './useArenaLoop';

const APP_VERSION = '0.1.0';
const DEFAULT_HFOV_DEG = 103;
const HUD_THROTTLE_MS = 100;

export interface ArenaSessionProps {
  readonly modeId: string;
  readonly durationMs?: number;
  readonly modeOptions?: Record<string, unknown> | null;
  readonly labConfig?: {
    readonly seed: number;
    readonly sens: number;
    readonly finishAfterTrial?: boolean;
  };
  readonly onLabComplete?: (summary: SessionSummary) => void;
  /** Called when leaving the arena, with the final mode options so the menu
    can keep them in sync (and show matching personal bests). */
  readonly onExit?: (modeOptions: Record<string, unknown>) => void;
}

export function ArenaSession({
  modeId,
  durationMs: durationMsProp,
  modeOptions: initialModeOptions,
  labConfig,
  onLabComplete,
  onExit,
}: ArenaSessionProps) {
  const {
    crosshair,
    target,
    invertY,
    soundEnabled,
    debugOverlay: debugOverlayEnabled,
  } = useSettingsStore();
  const { activeProfile } = useProfileStore();
  const navigate = useNavigate();

  const menu = menuModeFor(modeId);
  const durationMs = durationMsProp ?? createAimMode(modeId).defaultDurationMs;

  const [modeOptions, setModeOptions] = useState<Record<string, unknown> | null>(
    initialModeOptions ?? menu.defaultOptions ?? null
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchRef = useRef<ArenaScratch>(createArenaScratch());
  const engineRef = useRef<ReturnType<typeof createSessionEngine> | null>(null);
  const shellRef = useRef<PointerLockShell | null>(null);
  const configRef = useRef<SessionConfig | null>(null);
  const lastHudMsRef = useRef(0);
  const phaseRef = useRef<SessionPhase>('idle');
  const finishedRef = useRef(false);
  const finalizingRef = useRef(false);
  const labCompleteRef = useRef(onLabComplete);
  const labFinishedRef = useRef<((state: SessionEngineState) => boolean) | null>(null);
  useEffect(() => {
    labCompleteRef.current = onLabComplete;
    labFinishedRef.current = labConfig?.finishAfterTrial
      ? state => state.phase === 'running' && state.trialCount > 0
      : null;
  }, [onLabComplete, labConfig?.finishAfterTrial]);
  const lastShotsRef = useRef({ hits: 0, misses: 0 });
  const hudRef = useRef<HudSnapshot>({
    remainingMs: 0,
    score: 0,
    accuracy: 0,
    hits: 0,
    misses: 0,
  });

  const [phase, setPhase] = useState<SessionPhase>('idle');

  // Pause menu & background CSS animations while an aim drill is active so
  // input timing and frame pacing stay undisturbed.
  useEffect(() => {
    const active = phase === 'countdown' || phase === 'running';
    document.body.classList.toggle('arena-active', active);
    return () => {
      document.body.classList.remove('arena-active');
    };
  }, [phase]);
  const [refreshHz, setRefreshHz] = useState(0);
  const [debugVisible, setDebugVisible] = useState(debugOverlayEnabled);
  const [inputMode, setInputMode] = useState<'unadjusted' | 'adjusted'>('unadjusted');
  const [hud, setHud] = useState<HudSnapshot>({
    remainingMs: 0,
    score: 0,
    accuracy: 0,
    hits: 0,
    misses: 0,
  });
  const [countdownNumber, setCountdownNumber] = useState(0);
  const [debugStats, setDebugStats] = useState<DebugStats>({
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
    holdTrajectories?: readonly HoldTrajectory[];
  } | null>(null);

  const handlePause = useCallback(() => {
    const eng = engineRef.current;
    if (eng && phaseRef.current === 'running') {
      eng.pause(performance.now());
      phaseRef.current = 'paused';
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
    onExit?.(modeOptions ?? {});
  }, [modeOptions, onExit]);

  const finalizeSession = useCallback(
    async (state: SessionEngineState) => {
      if (finalizingRef.current) return;
      finalizingRef.current = true;
      if (labCompleteRef.current && engineRef.current) {
        labCompleteRef.current(engineRef.current.getSummary());
        return;
      }
      const profile = activeProfile;
      const config = configRef.current;
      const holdTrajectories = state.extraMetrics['holdTrajectories'] as
        readonly HoldTrajectory[] | undefined;
      if (!profile || !config) {
        setPhase('results');
        return;
      }
      try {
        const dataService = getDataService();
        const trials = engineRef.current!.getSummary().trials;
        const configHash = makeTrainingConfigHash({
          modeId: config.modeId,
          durationMs: config.durationMs,
          sens: config.sens,
          modeOptions: config.modeOptions ?? null,
        });
        const result = await dataService.saveTrainingSession({
          profileId: profile.id,
          mode: config.modeId,
          sensUsed: config.sens,
          hfovDeg: config.hfovDeg,
          inputMode: config.inputMode,
          refreshHz: config.refreshHz,
          seed: config.seed,
          durationMs: Math.round(state.activeMs),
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
          configHash,
        });
        setResults({
          mode: config.modeId,
          score: state.score,
          accuracy: state.accuracy,
          hits: state.hits,
          misses: state.misses,
          durationMs: Math.round(state.activeMs),
          inputMode: config.inputMode,
          refreshHz: config.refreshHz,
          lowFps: state.lowFps,
          ...(holdTrajectories !== undefined ? { holdTrajectories } : {}),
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
          durationMs: Math.round(state.activeMs),
          inputMode: config.inputMode,
          refreshHz: config.refreshHz,
          lowFps: state.lowFps,
          ...(holdTrajectories !== undefined ? { holdTrajectories } : {}),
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
      if (
        !eng ||
        configRef.current?.modeId !== modeId ||
        configRef.current?.modeOptions !== modeOptions
      ) {
        const profile = activeProfile;
        if (!profile) {
          shell.exitLock();
          return;
        }
        const seed = labConfig?.seed ?? Math.floor(Math.random() * 1000000);
        const config: SessionConfig = {
          modeId,
          seed,
          sens: labConfig?.sens ?? profile.sens,
          countScale: profile.count_scale,
          hfovDeg: profile.hfov_deg,
          invertY,
          durationMs,
          refreshHz: refreshHz || 60,
          inputMode: shell.inputMode,
          ...(modeOptions !== null && modeOptions !== undefined ? { modeOptions } : {}),
        };
        eng = createSessionEngine(config, createAimMode(modeId, modeOptions ?? undefined));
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
    [activeProfile, modeId, durationMs, invertY, refreshHz, modeOptions, labConfig]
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

  const handleKeyDown = useArenaKeyboard({
    phaseRef,
    onPause: handlePause,
    onExit: handleExit,
    onResume: handleResume,
    onStart: handleStart,
    onRestart: handleRestart,
    setDebugVisible,
  });

  useArenaLoop({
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
    onKeyDown: handleKeyDown,
    finalizeSession,
    labFinishedRef,
    defaultHfovDeg: DEFAULT_HFOV_DEG,
    hudThrottleMs: HUD_THROTTLE_MS,
  });

  const durationLabel = modeId === 'gridshot' ? `${durationMs / 1000}s` : menu.durationLabel;

  return (
    <div
      data-testid="arena-session"
      tabIndex={-1}
      className="fixed inset-0 z-[60] bg-[var(--bg-base)] text-[var(--text-primary)] outline-none"
      style={{ touchAction: 'none' }}
      onKeyDown={e => handleKeyDown(e.nativeEvent)}
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" aria-hidden="true" />

      {phase === 'idle' && (
        <ArenaIdlePanel
          modeId={modeId}
          name={menu.name}
          description={menu.description}
          difficulty={menu.difficulty}
          durationLabel={durationLabel}
          modeOptions={modeOptions}
          onModeOptionsChange={setModeOptions}
          onStart={handleStart}
        />
      )}

      {phase === 'countdown' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            data-testid="countdown-overlay"
            className="font-mono text-9xl font-bold text-[var(--accent-blue)]"
          >
            {countdownNumber > 0 ? countdownNumber : 3}
          </div>
        </div>
      )}

      {(phase === 'running' || phase === 'paused') && (
        <>
          {modeId === 'valorant-practice' && (
            <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs text-[var(--text-secondary)]">
              Simulated practice, not an official Valorant mode.
            </p>
          )}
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
              className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-[var(--color-red)] bg-[var(--color-red)]/10 px-3 py-2 text-sm text-[var(--color-red)] shadow-md"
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
          {...results}
          onPlayAgain={handlePlayAgain}
          onBackToTraining={handleExit}
          onViewDashboard={handleViewDashboard}
        />
      )}
    </div>
  );
}
