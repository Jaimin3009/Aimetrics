import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { useInRouterContext, useLocation } from 'react-router-dom';
import { createAimMode } from '@valo-sens-lab/engine';
import { ArenaSession } from '../components/arena/ArenaSession';
import { getDataService, makeTrainingConfigHash } from '../data/appData';
import type { PersonalBestRecord, SessionRecord } from '../data/schemas';
import {
  MENU_MODES,
  TRAINING_MODE_IDS,
  menuModeFor,
  valorantPracticeDifficultyLabel,
} from '../components/training/modeCatalog';
import { TrainingModeIcon } from '../components/training/TrainingModeIcon';
import { TrainingModePanel } from '../components/training/TrainingModePanel';

const DURATIONS: readonly number[] = [30000, 60000, 90000] as const;

interface ModeCardData {
  readonly personalBest: PersonalBestRecord | null;
  readonly lastResult: SessionRecord | null;
}

function resolveValidModeId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  return TRAINING_MODE_IDS.includes(raw) ? raw : null;
}

export function TrainingPage() {
  const inRouter = useInRouterContext();
  return inRouter ? <TrainingPageWithRouter /> : <TrainingPageContent requestedModeId={null} />;
}

function TrainingPageWithRouter() {
  const location = useLocation();
  const stateMode =
    location.state && typeof location.state === 'object' && 'modeId' in location.state
      ? (location.state as { readonly modeId?: unknown }).modeId
      : undefined;
  const queryMode = new URLSearchParams(location.search).get('mode');
  const requestedModeId = resolveValidModeId(queryMode) ?? resolveValidModeId(stateMode);
  return <TrainingPageContent requestedModeId={requestedModeId} />;
}

function TrainingPageContent({ requestedModeId }: { readonly requestedModeId: string | null }) {
  const [showArena, setShowArena] = useState(requestedModeId !== null);
  const [selectedModeId, setSelectedModeId] = useState<string>(requestedModeId ?? 'gridshot');
  const [selectedDuration, setSelectedDuration] = useState<number>(DURATIONS[1]!);
  const [modeOptions, setModeOptions] = useState<Record<string, Record<string, unknown>>>({});
  const [modeData, setModeData] = useState<Record<string, ModeCardData>>({});
  const [loading, setLoading] = useState(true);
  const [expandedModeId, setExpandedModeId] = useState<string | null>(null);
  const [sourceRect, setSourceRect] = useState<DOMRect | null>(null);

  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const lightRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const mounted = useRef(true);
  const handledRequestedMode = useRef<string | null>(requestedModeId);

  useEffect(() => {
    if (requestedModeId !== null && requestedModeId !== handledRequestedMode.current) {
      handledRequestedMode.current = requestedModeId;
      setSelectedModeId(requestedModeId);
      setShowArena(true);
    }
  }, [requestedModeId]);

  const getModeOptions = useCallback(
    (modeId: string): Record<string, unknown> | null =>
      modeOptions[modeId] ?? menuModeFor(modeId).defaultOptions ?? null,
    [modeOptions]
  );

  useEffect(() => {
    mounted.current = true;
    (async () => {
      let dataService;
      try {
        dataService = getDataService();
      } catch {
        setLoading(false);
        return;
      }
      let profile;
      try {
        profile = await dataService.getActiveProfile();
      } catch {
        profile = null;
      }
      if (!profile || !mounted.current) {
        setLoading(false);
        return;
      }

      const sessions = await dataService.listRecentSessions(profile.id, 50).catch(() => []);
      const lastByMode = new Map<string, SessionRecord>();
      for (const session of sessions) {
        if (!lastByMode.has(session.mode)) lastByMode.set(session.mode, session);
      }

      const next: Record<string, ModeCardData> = {};
      await Promise.all(
        TRAINING_MODE_IDS.map(async modeId => {
          const durationMs =
            modeId === 'gridshot' ? selectedDuration : createAimMode(modeId).defaultDurationMs;
          const configHash = makeTrainingConfigHash({
            modeId,
            durationMs,
            sens: profile.sens,
            modeOptions: getModeOptions(modeId),
          });
          const personalBest = await dataService.getPersonalBest(profile.id, modeId, configHash);
          if (!mounted.current) return;
          next[modeId] = {
            personalBest,
            lastResult: lastByMode.get(modeId) ?? null,
          };
        })
      );
      if (!mounted.current) return;
      setModeData(next);
      setLoading(false);
    })();
    return () => {
      mounted.current = false;
    };
  }, [selectedDuration, getModeOptions]);

  const handleCardHoverMove = useCallback(
    (modeId: string, event: MouseEvent<HTMLButtonElement>) => {
      const card = cardRefs.current[modeId];
      const light = lightRefs.current[modeId];
      if (!card || !light) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const rect = card.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const px = x / rect.width - 0.5;
      const py = y / rect.height - 0.5;
      card.style.transform = `perspective(800px) rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 7).toFixed(2)}deg) translate3d(0, -4px, 0)`;
      light.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    },
    []
  );

  const handleCardLeave = useCallback((modeId: string) => {
    const card = cardRefs.current[modeId];
    const light = lightRefs.current[modeId];
    if (card) card.style.transform = '';
    if (light) light.style.transform = 'translate3d(-999px, -999px, 0)';
  }, []);

  const handleOpenPanel = useCallback((modeId: string) => {
    const rect = cardRefs.current[modeId]?.getBoundingClientRect() ?? null;
    setSourceRect(rect);
    setExpandedModeId(modeId);
  }, []);

  const handleClosePanel = useCallback(() => {
    const returnId = expandedModeId;
    setExpandedModeId(null);
    if (returnId) {
      requestAnimationFrame(() => cardRefs.current[returnId]?.focus());
    }
  }, [expandedModeId]);

  const handleStart = useCallback((modeId: string) => {
    setExpandedModeId(null);
    setSelectedModeId(modeId);
    setShowArena(true);
  }, []);

  const handleExit = useCallback((modeId: string, options: Record<string, unknown>) => {
    setModeOptions(prev => ({ ...prev, [modeId]: options }));
    setShowArena(false);
  }, []);

  if (showArena) {
    const duration =
      selectedModeId === 'gridshot'
        ? selectedDuration
        : createAimMode(selectedModeId).defaultDurationMs;
    return (
      <ArenaSession
        key={selectedModeId}
        modeId={selectedModeId}
        durationMs={duration}
        modeOptions={getModeOptions(selectedModeId)}
        onExit={options => handleExit(selectedModeId, options ?? {})}
      />
    );
  }

  const expandedMode = expandedModeId ? menuModeFor(expandedModeId) : null;
  const expandedData = expandedModeId ? modeData[expandedModeId] : undefined;
  const expandedOptions = expandedModeId ? getModeOptions(expandedModeId) : null;
  const expandedDifficulty =
    expandedMode && expandedMode.modeId === 'valorant-practice' && expandedOptions?.['difficulty']
      ? valorantPracticeDifficultyLabel(String(expandedOptions['difficulty']))
      : (expandedMode?.difficulty ?? '');

  return (
    <div className="training-shell" data-testid="training-page">
      <header className="training-header">
        <h1 className="training-title">Training Modes</h1>
        <p className="training-subtitle">Select any drill to inspect details and launch offline.</p>
      </header>

      {loading ? (
        <div className="flex justify-center py-24">
          <span className="loading-spinner" aria-hidden="true" />
          <span className="ml-3 text-[var(--text-secondary)]">Loading drills…</span>
        </div>
      ) : (
        <section aria-label="Training modes grid">
          <div className="t-grid">
            {MENU_MODES.map(mode => {
              const resolvedOptions = getModeOptions(mode.modeId);
              const displayedDifficulty =
                mode.modeId === 'valorant-practice' && resolvedOptions?.['difficulty']
                  ? valorantPracticeDifficultyLabel(String(resolvedOptions['difficulty']))
                  : mode.difficulty;
              return (
                <button
                  key={mode.modeId}
                  ref={el => {
                    cardRefs.current[mode.modeId] = el;
                  }}
                  type="button"
                  className="tcard"
                  data-testid={`mode-card-${mode.modeId}`}
                  onMouseMove={e => handleCardHoverMove(mode.modeId, e)}
                  onMouseLeave={() => handleCardLeave(mode.modeId)}
                  onClick={() => handleOpenPanel(mode.modeId)}
                >
                  <span
                    ref={el => {
                      lightRefs.current[mode.modeId] = el;
                    }}
                    className="tcard-light"
                    aria-hidden="true"
                  />
                  <TrainingModeIcon modeId={mode.modeId} />
                  <span className="tcard-name">{mode.name}</span>
                  <span className={`tcard-tag tcard-tag--${displayedDifficulty.toLowerCase()}`}>
                    {displayedDifficulty}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {expandedMode && (
        <TrainingModePanel
          mode={expandedMode}
          displayedDifficulty={expandedDifficulty}
          sourceRect={sourceRect}
          personalBest={expandedData?.personalBest ?? null}
          lastResult={expandedData?.lastResult ?? null}
          selectedDuration={selectedDuration}
          onDurationChange={setSelectedDuration}
          onStart={() => handleStart(expandedMode.modeId)}
          onClose={handleClosePanel}
        />
      )}
    </div>
  );
}
