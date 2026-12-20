import { useCallback, useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { EmptyState, TrainingEmptyIcon } from '../components/ui/EmptyState';
import { Badge } from '../components/ui/Badge';
import { ArenaSession } from '../components/arena/ArenaSession';
import { getDataService, gridshotConfigHash } from '../data/appData';
import type { PersonalBestRecord, SessionRecord } from '../data/schemas';

const COMING_SOON = 'Coming in Phase 5';

interface TrainingMode {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly difficulty: string;
  readonly duration: string;
  readonly score: string;
  readonly comingSoon?: boolean;
}

const TRAINING_MODES: readonly TrainingMode[] = [
  {
    id: 'gridshot',
    name: 'Gridshot',
    description:
      '3×3 grid, cell spacing 12°, 3 targets active, radius L. Hit targets as they appear.',
    difficulty: 'Beginner',
    duration: '30/60/90s',
    score: 'max(0, 100×hits − 50×misses)',
  },
  {
    id: 'microshot',
    name: 'Microshot',
    description: '3 active targets radius XS/S inside a 6° cluster around view center.',
    difficulty: 'Intermediate',
    duration: '60s',
    score: 'max(0, 100×hits − 50×misses)',
    comingSoon: true,
  },
  {
    id: 'flick',
    name: 'Flick',
    description: 'One target at a time, radius M/S. Distance buckets: short/medium/long.',
    difficulty: 'Intermediate',
    duration: '40 trials',
    score: 'Hit rate, TTK, overshoot/undershoot',
    comingSoon: true,
  },
  {
    id: 'precision',
    name: 'Precision',
    description: 'One stationary target at a time, radius XS/S, random positions.',
    difficulty: 'Advanced',
    duration: '40 trials',
    score: 'Hit rate, normalized final error',
    comingSoon: true,
  },
  {
    id: 'tracking',
    name: 'Tracking',
    description: 'One target moves on a seeded smooth path. Speeds: slow/medium/fast.',
    difficulty: 'Intermediate',
    duration: '30s',
    score: 'Time-on-target %, error stats',
    comingSoon: true,
  },
  {
    id: 'sixshot',
    name: 'Sixshot',
    description: '6 targets radius S, min separation 4°, within a 30° wide field.',
    difficulty: 'Advanced',
    duration: '60s',
    score: 'Rounds completed, mean clear time',
    comingSoon: true,
  },
  {
    id: 'moving-target',
    name: 'Moving Target',
    description: 'Strafing targets that must be shot by clicking. Includes direction changes.',
    difficulty: 'Advanced',
    duration: '40 trials',
    score: 'Hit rate, TTK, lead error',
    comingSoon: true,
  },
  {
    id: 'headshot',
    name: 'Headshot',
    description: 'Head-sized targets at 5/15/30m. Exposure windows: easy/medium/hard.',
    difficulty: 'Advanced',
    duration: '40 exposures',
    score: 'First-shot hit rate, TTK',
    comingSoon: true,
  },
  {
    id: 'reflex',
    name: 'Reflex',
    description: 'Wait 0.8–3.0s, then target appears within 3°. 25% decoys.',
    difficulty: 'Advanced',
    duration: '30 trials',
    score: 'Mean/best/worst RT, false clicks',
    comingSoon: true,
  },
  {
    id: 'crosshair-stability',
    name: 'Crosshair Stability',
    description: 'Hold on head-sized target (5/15/30m) for 3/5/10/15s.',
    difficulty: 'Advanced',
    duration: '6 holds',
    score: 'Stability metrics (RMS, jitter, drift)',
    comingSoon: true,
  },
  {
    id: 'close-range-flick',
    name: 'Close-range Flick',
    description: 'Large angular targets (head at 2m) placed 30–120° away.',
    difficulty: 'Advanced',
    duration: '30 trials',
    score: 'Hit rate, TTK, overshoot/undershoot',
    comingSoon: true,
  },
  {
    id: 'target-switching',
    name: 'Target Switching',
    description: 'Two targets visible at once, at least 25° apart; hit both in any order.',
    difficulty: 'Advanced',
    duration: '60s',
    score: 'Switches per second, accuracy',
    comingSoon: true,
  },
  {
    id: 'valorant-practice',
    name: 'Valorant-style Practice',
    description:
      'Generic humanoid silhouettes appear from cover. Head circle and body shape. Simulated practice, not an official Valorant mode.',
    difficulty: 'Expert',
    duration: '5 min',
    score: 'Headshot rate, TTK, accuracy',
    comingSoon: true,
  },
];

const DURATIONS: readonly number[] = [30000, 60000, 90000] as const;

export function TrainingPage() {
  const [showArena, setShowArena] = useState(false);
  const [selectedDuration, setSelectedDuration] = useState<number>(DURATIONS[0]!);
  const [pb, setPb] = useState<PersonalBestRecord | null>(null);
  const [lastResult, setLastResult] = useState<SessionRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      let dataService;
      try {
        dataService = getDataService();
      } catch {
        setLoading(false);
        return;
      }
      try {
        const profile = await dataService.getActiveProfile();
        if (!profile || !mounted) {
          setLoading(false);
          return;
        }
        const configHash = gridshotConfigHash(selectedDuration!, profile.sens);
        const [personalBest, sessions] = await Promise.all([
          dataService.getPersonalBest(profile.id, 'gridshot', configHash),
          dataService.listRecentSessions(profile.id, 10),
        ]);
        if (!mounted) return;
        setPb(personalBest);
        setLastResult(sessions.find(s => s.mode === 'gridshot') ?? null);
      } catch {
        // leave personal best / last result empty
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [selectedDuration]);

  const handleStartGridshot = useCallback(() => {
    setShowArena(true);
  }, []);

  if (showArena) {
    return <ArenaSession onExit={() => setShowArena(false)} />;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6" data-testid="training-page">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-[var(--color-text)]">Aim Training</h1>
        <p className="text-[var(--color-muted)]">
          Select a training mode to begin. All modes work fully offline.
        </p>
      </header>

      <section aria-labelledby="modes-heading" className="space-y-4">
        <h2 id="modes-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Training Modes
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {TRAINING_MODES.map(mode => {
            const isGridshot = mode.id === 'gridshot';
            return (
              <Card
                key={mode.id}
                className="transition-colors duration-150 hover:border-[var(--color-accent)]"
              >
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{mode.name}</CardTitle>
                      <CardDescription className="text-xs">{mode.description}</CardDescription>
                    </div>
                    <Badge variant={isGridshot ? 'info' : 'warn'} className="mt-0.5 shrink-0">
                      {isGridshot ? mode.difficulty : COMING_SOON}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {isGridshot ? (
                    <GridshotCardContent
                      duration={selectedDuration}
                      setDuration={setSelectedDuration}
                      pb={pb}
                      lastResult={lastResult}
                      loading={loading}
                      onStart={handleStartGridshot}
                    />
                  ) : (
                    <ComingSoonCardContent duration={mode.duration} score={mode.score} />
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <section
        aria-labelledby="coming-soon-heading"
        className="space-y-4 border-t border-[var(--color-border)] pt-4"
      >
        <h2 id="coming-soon-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Mode Status
        </h2>
        <EmptyState
          icon={<TrainingEmptyIcon />}
          title="Additional modes coming in Phase 5"
          description={
            <>
              Gridshot is fully implemented. The remaining 12 modes (Microshot, Flick, Precision,
              Tracking, Sixshot, Moving Target, Headshot, Reflex, Crosshair Stability, Close-range
              Flick, Target Switching, Valorant-style Practice) arrive in Phase 5.
            </>
          }
        />
      </section>
    </div>
  );
}

function GridshotCardContent({
  duration,
  setDuration,
  pb,
  lastResult,
  loading,
  onStart,
}: {
  readonly duration: number;
  readonly setDuration: (d: number) => void;
  readonly pb: PersonalBestRecord | null;
  readonly lastResult: SessionRecord | null;
  readonly loading: boolean;
  readonly onStart: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-sm text-[var(--color-muted)]">
        <span>⏱ {duration / 1000}s</span>
        <span>📊 max(0, 100×hits − 50×misses)</span>
      </div>
      <div className="flex justify-center gap-3">
        {DURATIONS.map(d => (
          <button
            key={d}
            type="button"
            onClick={() => setDuration(d)}
            className={`rounded-md border px-3 py-1.5 text-sm ${
              d === duration
                ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-white'
                : 'border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-text)] hover:bg-[var(--color-surface-2)]'
            }`}
          >
            {d / 1000}s
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded border border-[var(--color-border)] bg-[var(--color-surface-2)] p-3 text-center">
          <p className="text-xs text-[var(--color-muted)]">Personal best</p>
          <p className="font-mono font-bold text-[var(--color-text)]">{pb ? pb.best_score : '—'}</p>
        </div>
        <div className="rounded border border-[var(--color-border)] bg-[var(--color-surface-2)] p-3 text-center">
          <p className="text-xs text-[var(--color-muted)]">Last result</p>
          <p className="font-mono font-bold text-[var(--color-text)]">
            {lastResult ? new Date(lastResult.started_at).toLocaleDateString() : '—'}
          </p>
        </div>
      </div>
      {loading && <p className="text-xs text-[var(--color-muted)]">Loading…</p>}
      <Button variant="primary" className="w-full" data-testid="start-gridshot" onClick={onStart}>
        Start Gridshot
      </Button>
    </div>
  );
}

function ComingSoonCardContent({
  duration,
  score,
}: {
  readonly duration: string;
  readonly score: string;
}) {
  return (
    <div className="space-y-3 opacity-60">
      <div className="flex items-center gap-4 text-sm text-[var(--color-muted)]">
        <span>⏱ {duration}</span>
        <span>📊 {score}</span>
      </div>
      <Button variant="secondary" className="w-full" disabled data-testid="start-coming-soon">
        Coming in Phase 5
      </Button>
    </div>
  );
}
