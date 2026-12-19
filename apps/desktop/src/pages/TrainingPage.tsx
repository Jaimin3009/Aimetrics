import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { EmptyState, TrainingEmptyIcon } from '../components/ui/EmptyState';
import { Badge } from '../components/ui/Badge';

const TRAINING_MODES = [
  {
    id: 'gridshot',
    name: 'Gridshot',
    description: '3×3 grid, 3 targets active, radius L. Hit targets as they appear.',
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
  },
  {
    id: 'flick',
    name: 'Flick',
    description: 'One target at a time, radius M/S. Distance buckets: short/medium/long.',
    difficulty: 'Intermediate',
    duration: '40 trials',
    score: 'Hit rate, TTK, overshoot/undershoot',
  },
  {
    id: 'precision',
    name: 'Precision',
    description: 'One stationary target at a time, radius XS/S, random positions.',
    difficulty: 'Advanced',
    duration: '40 trials',
    score: 'Hit rate, normalized final error',
  },
  {
    id: 'tracking',
    name: 'Tracking',
    description: 'One target moves on a seeded smooth path. Speeds: slow/medium/fast.',
    difficulty: 'Intermediate',
    duration: '30s',
    score: 'Time-on-target %, error stats',
  },
  {
    id: 'sixshot',
    name: 'Sixshot',
    description: '6 targets radius S, min separation 4°, within a 30° wide field.',
    difficulty: 'Advanced',
    duration: '60s',
    score: 'Rounds completed, mean clear time',
  },
  {
    id: 'moving-target',
    name: 'Moving Target',
    description: 'Strafing targets that must be shot by clicking. Includes direction changes.',
    difficulty: 'Advanced',
    duration: '40 trials',
    score: 'Hit rate, TTK, lead error',
  },
  {
    id: 'headshot',
    name: 'Headshot',
    description: 'Head-sized targets at 5/15/30m. Exposure windows: easy/medium/hard.',
    difficulty: 'Advanced',
    duration: '40 exposures',
    score: 'First-shot hit rate, TTK',
  },
  {
    id: 'reflex',
    name: 'Reflex',
    description: 'Wait 0.8–3.0s, then target appears within 3°. 25% decoys.',
    difficulty: 'Advanced',
    duration: '30 trials',
    score: 'Mean/best/worst RT, false clicks',
  },
  {
    id: 'crosshair-stability',
    name: 'Crosshair Stability',
    description: 'Hold on head-sized target (5/15/30m) for 3/5/10/15s.',
    difficulty: 'Advanced',
    duration: '6 holds',
    score: 'Stability metrics (RMS, jitter, drift)',
  },
  {
    id: 'close-range-flick',
    name: 'Close-range Flick',
    description: 'Large angular targets (head at 2m) placed 30–120° away.',
    difficulty: 'Advanced',
    duration: '30 trials',
    score: 'Hit rate, TTK, overshoot/undershoot',
  },
  {
    id: 'target-switching',
    name: 'Target Switching',
    description: 'Two targets visible at once, at least 25° apart; hit both in any order.',
    difficulty: 'Advanced',
    duration: '60s',
    score: 'Switches per second, accuracy',
  },
  {
    id: 'valorant-practice',
    name: 'Valorant-style Practice',
    description: 'Generic humanoid silhouettes appear from cover. Head circle and body shape.',
    difficulty: 'Expert',
    duration: '5 min',
    score: 'Headshot rate, TTK, accuracy',
  },
];

export function TrainingPage() {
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
          {TRAINING_MODES.map(mode => (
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
                  <Badge variant="info" className="mt-0.5 shrink-0">
                    {mode.difficulty}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-4 text-sm text-[var(--color-muted)]">
                  <span>⏱ {mode.duration}</span>
                  <span>📊 {mode.score}</span>
                </div>
                <Button
                  variant="primary"
                  className="w-full"
                  disabled
                  data-testid={`start-${mode.id}`}
                >
                  Start {mode.name} (Not implemented)
                </Button>
              </CardContent>
            </Card>
          ))}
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
          title="Training modes not yet implemented"
          description="The training engine (Phase 3) will implement all modes with canvas rendering, pointer-lock input, and session lifecycle. This page shows the planned modes from the specification."
        />
      </section>
    </div>
  );
}
