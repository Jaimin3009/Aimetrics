import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Toggle } from '../components/ui/Toggle';
import { EmptyState } from '../components/ui/EmptyState';

const PRESETS = [
  { value: 'quick', label: 'Quick — 4 candidates, 2 rounds (~20 min)' },
  { value: 'standard', label: 'Standard — 5 candidates, 3 rounds (~45 min)' },
  { value: 'full', label: 'Full — All candidates (default 8), 3 rounds (split across sittings)' },
];

const DEFAULT_CANDIDATES = [0.14, 0.15, 0.16, 0.17, 0.18, 0.19, 0.2, 0.21];

const WEIGHT_DEFAULTS = {
  flick: 20,
  micro: 20,
  stability: 25,
  tracking: 15,
  firstShot: 15,
  consistency: 5,
};

const noop = () => {
  // Intentional no-op for placeholder handlers
};

export function SensitivityLabPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6" data-testid="sensitivity-lab-page">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-[var(--color-text)]">Sensitivity Lab</h1>
        <p className="text-[var(--color-muted)]">
          Find your optimal sensitivity through a scientifically designed protocol. All comparisons
          are fair: same seeds, same targets, same order (Williams design).
        </p>
      </header>

      <section aria-labelledby="preset-heading" className="space-y-4">
        <h2 id="preset-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Run Preset
        </h2>
        <Card>
          <CardHeader>
            <CardTitle>Select Preset</CardTitle>
            <CardDescription>Choose a preset or customize your run below.</CardDescription>
          </CardHeader>
          <CardContent>
            <Select label="Preset" options={PRESETS} value="quick" onChange={noop} />
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="candidates-heading" className="space-y-4">
        <h2 id="candidates-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Candidate Sensitivities
        </h2>
        <Card>
          <CardHeader>
            <CardTitle>Edit Candidates</CardTitle>
            <CardDescription>
              Minimum 2, maximum 10 candidates. Step size: 0.01. Your current sensitivity (0.17) is
              included by default.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {DEFAULT_CANDIDATES.map(sens => (
                <Button
                  key={sens.toString()}
                  variant="secondary"
                  size="sm"
                  disabled
                  data-testid={`candidate-${sens}`}
                >
                  {sens}
                </Button>
              ))}
            </div>
            <p className="mt-3 text-sm text-[var(--color-muted)]">
              Candidate editor (add/remove) will be implemented in Phase 6.
            </p>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="options-heading" className="space-y-4">
        <h2 id="options-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Run Options
        </h2>
        <Card>
          <CardHeader>
            <CardTitle>Blind Mode & Weights</CardTitle>
            <CardDescription>
              Blind mode ON by default: candidates shown as "Setting A, B, C…" with random mapping.
              Sensitivity numbers hidden until results.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Toggle checked={true} onChange={noop} label="Blind mode (recommended)" />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Input label="Flick Weight" type="number" value={WEIGHT_DEFAULTS.flick} disabled />
              <Input label="Micro Weight" type="number" value={WEIGHT_DEFAULTS.micro} disabled />
              <Input
                label="Stability Weight"
                type="number"
                value={WEIGHT_DEFAULTS.stability}
                disabled
              />
              <Input
                label="Tracking Weight"
                type="number"
                value={WEIGHT_DEFAULTS.tracking}
                disabled
              />
              <Input
                label="First-shot Weight"
                type="number"
                value={WEIGHT_DEFAULTS.firstShot}
                disabled
              />
              <Input
                label="Consistency Weight"
                type="number"
                value={WEIGHT_DEFAULTS.consistency}
                disabled
              />
            </div>
            <p className="text-sm text-[var(--color-muted)]">
              Weight editor will be implemented in Phase 6.
            </p>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="blocks-heading" className="space-y-4">
        <h2 id="blocks-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Block Structure (per candidate, per round)
        </h2>
        <Card>
          <CardContent className="space-y-2">
            <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
              <div className="rounded-lg bg-[var(--color-surface-2)] p-3">
                <p className="font-medium text-[var(--color-text)]">1. Practice</p>
                <p className="text-[var(--color-muted)]">8s flick practice (not recorded)</p>
              </div>
              <div className="rounded-lg bg-[var(--color-surface-2)] p-3">
                <p className="font-medium text-[var(--color-text)]">2. Flick</p>
                <p className="text-[var(--color-muted)]">20 trials (mixed buckets, size M/S)</p>
              </div>
              <div className="rounded-lg bg-[var(--color-surface-2)] p-3">
                <p className="font-medium text-[var(--color-text)]">3. Micro-adjustment</p>
                <p className="text-[var(--color-muted)]">20 trials (radius XS/S, 6° cluster)</p>
              </div>
              <div className="rounded-lg bg-[var(--color-surface-2)] p-3">
                <p className="font-medium text-[var(--color-text)]">4. Stability</p>
                <p className="text-[var(--color-muted)]">3 holds × 5s on head-15m</p>
              </div>
              <div className="rounded-lg bg-[var(--color-surface-2)] p-3">
                <p className="font-medium text-[var(--color-text)]">5. Tracking</p>
                <p className="text-[var(--color-muted)]">2 passes × 10s (medium, head-15m)</p>
              </div>
              <div className="rounded-lg bg-[var(--color-surface-2)] p-3">
                <p className="font-medium text-[var(--color-text)]">6. Headshot Precision</p>
                <p className="text-[var(--color-muted)]">20 exposures (mixed distances)</p>
              </div>
            </div>
            <p className="text-sm text-[var(--color-muted)]">
              20-second enforced rest between blocks (skippable after 10s). Williams design balances
              order across rounds.
            </p>
          </CardContent>
        </Card>
      </section>

      <section
        aria-labelledby="start-heading"
        className="space-y-4 border-t border-[var(--color-border)] pt-4"
      >
        <h2 id="start-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Start Run
        </h2>
        <EmptyState
          title="Sensitivity Lab not yet implemented"
          description="The Sensitivity Lab (Phase 6) will implement the run planner, block runner, rest screens, resume/abandon, analysis, results page, charts, comparison view, validation plan, and export."
        />
      </section>
    </div>
  );
}
