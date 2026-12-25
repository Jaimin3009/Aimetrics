import { useCallback, useEffect, useRef, useState } from 'react';
import { useInRouterContext, useLocation } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { ArenaSession } from '../components/arena/ArenaSession';
import { getDataService, makeTrainingConfigHash } from '../data/appData';
import type { PersonalBestRecord, SessionRecord } from '../data/schemas';
import { createAimMode } from '@valo-sens-lab/engine';
import {
  MENU_MODES,
  TRAINING_MODE_IDS,
  menuModeFor,
  valorantPracticeDifficultyLabel,
} from '../components/training/modeCatalog';
import { ModePreview } from '../components/training/ModePreview';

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

  const mounted = useRef(true);
  const handledRequestedMode = useRef<string | null>(requestedModeId);

  useEffect(() => {
    if (requestedModeId !== null && requestedModeId !== handledRequestedMode.current) {
      handledRequestedMode.current = requestedModeId;
      setSelectedModeId(requestedModeId);
      setShowArena(true);
    }
  }, [requestedModeId]);

  /** Resolved options for a mode, falling back to its menu defaults. */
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
          const [personalBest] = await Promise.all([
            dataService.getPersonalBest(profile.id, modeId, configHash),
          ]);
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

  const handleStart = useCallback((modeId: string) => {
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

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6" data-testid="training-page">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-[var(--text-primary)]">Aim Training</h1>
        <p className="text-[var(--text-secondary)]">
          Select a training mode to begin. All modes work fully offline.
        </p>
      </header>

      {loading ? (
        <div className="flex justify-center py-24">
          <span className="loading-spinner" aria-hidden="true" />
          <span className="ml-3 text-[var(--text-secondary)]">Loading results…</span>
        </div>
      ) : (
        <>
          <section aria-labelledby="modes-heading" className="space-y-4">
            <h2 id="modes-heading" className="text-xl font-semibold text-[var(--text-primary)]">
              Training Modes
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {MENU_MODES.map(mode => {
                const data = modeData[mode.modeId];
                const personalBest = data?.personalBest ?? null;
                const lastResult = data?.lastResult ?? null;
                const isGridshot = mode.modeId === 'gridshot';
                const resolvedOptions = getModeOptions(mode.modeId);
                // Display the actual selected difficulty for valorant-practice so the
                // menu stays in sync with the arena selection (and its PB).
                const displayedDifficulty =
                  mode.modeId === 'valorant-practice' && resolvedOptions?.['difficulty']
                    ? valorantPracticeDifficultyLabel(String(resolvedOptions['difficulty']))
                    : mode.difficulty;
                return (
                  <Card
                    key={mode.modeId}
                    className="mode-card transition-colors duration-150 hover:border-[var(--border-opaque)]"
                  >
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="mb-2 flex items-center gap-2">
                            <span
                              className={`difficulty-chip difficulty-chip--${displayedDifficulty.toLowerCase()}`}
                            >
                              {displayedDifficulty}
                            </span>
                            <span className="ml-auto text-xs text-[var(--text-tertiary)]">
                              {mode.durationLabel}
                            </span>
                          </div>
                          <CardTitle className="text-base">{mode.name}</CardTitle>
                          <CardDescription className="text-sm text-[var(--text-secondary)]">
                            {mode.description}
                          </CardDescription>
                        </div>
                        <ModePreview
                          modeId={mode.modeId}
                          className="h-11 w-20 shrink-0 opacity-75"
                        />
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {isGridshot ? (
                        <GridshotCardContent
                          duration={selectedDuration}
                          setDuration={setSelectedDuration}
                        />
                      ) : (
                        <FixedModeMeta duration={mode.durationLabel} score={mode.scoreLabel} />
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] p-3 text-center">
                          <p className="text-xs text-[var(--text-tertiary)]">Personal best</p>
                          <p
                            className="font-mono font-bold text-[var(--text-primary)]"
                            data-testid={`pb-${mode.modeId}`}
                          >
                            {personalBest ? String(personalBest.best_score) : 'Unavailable'}
                          </p>
                        </div>
                        <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] p-3 text-center">
                          <p className="text-xs text-[var(--text-tertiary)]">Last result</p>
                          <p
                            className="font-mono font-bold text-[var(--text-primary)]"
                            data-testid={`last-result-${mode.modeId}`}
                          >
                            {lastResult
                              ? new Date(lastResult.started_at).toLocaleDateString()
                              : 'Unavailable'}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="primary"
                        className="w-full"
                        data-testid={`start-${mode.modeId}`}
                        onClick={() => handleStart(mode.modeId)}
                      >
                        Start {mode.name}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>

          <section className="space-y-2 border-t border-[var(--border-subtle)] pt-6">
            <h2 className="text-xl font-semibold text-[var(--text-primary)]">
              Mode status — all {MENU_MODES.length} registered modes are implemented
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Select any card above to launch its mode through the arena session. Results save per
              mode and config (duration × sensitivity), so personal bests compare only like with
              like. Runs are fully local; nothing leaves the machine.
            </p>
          </section>
        </>
      )}
    </div>
  );
}

function GridshotCardContent({
  duration,
  setDuration,
}: {
  readonly duration: number;
  readonly setDuration: (d: number) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-sm text-[var(--text-secondary)]">
        <span>⏱ {duration / 1000}s</span>
        <span>📊 max(0, 100×hits − 50×misses)</span>
      </div>
      <div className="flex justify-center gap-3">
        {DURATIONS.map(d => (
          <button
            key={d}
            type="button"
            onClick={() => setDuration(d)}
            className={`border-color-[var(--border-subtle)] rounded-md border bg-[var(--bg-tertiary)] px-3 py-1.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-hover)] ${
              d === duration
                ? 'border-[var(--accent-blue)] bg-[var(--accent-blue)] text-[var(--bg-base)]'
                : ''
            }`}
          >
            {d / 1000}s
          </button>
        ))}
      </div>
    </div>
  );
}

function FixedModeMeta({ duration, score }: { readonly duration: string; readonly score: string }) {
  return (
    <div className="flex items-center gap-4 text-sm text-[var(--text-secondary)]">
      <span>⏱ {duration}</span>
      <span>📊 {score}</span>
    </div>
  );
}
