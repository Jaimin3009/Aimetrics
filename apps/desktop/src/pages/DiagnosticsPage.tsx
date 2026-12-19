import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Badge } from '../components/ui/Badge';

const DIAGNOSTIC_TESTS = [
  {
    id: 'idle-noise',
    name: 'Idle Noise Test',
    description: 'Keep hands off mouse for 3 seconds. Records total counts (expected 0).',
    duration: '3s',
    status: 'Not run',
  },
  {
    id: 'swipe-distance',
    name: 'Swipe Distance Test',
    description: 'Swipe exactly 10cm and 20cm horizontally (3 reps each). Computes measured DPI.',
    duration: '~30s',
    status: 'Not run',
  },
  {
    id: 'acceleration',
    name: 'Acceleration Check',
    description:
      'Swipe 10cm slowly (~2s) and quickly (~0.2s), 3 times each. Checks for pointer acceleration.',
    duration: '~30s',
    status: 'Not run',
  },
  {
    id: 'event-rate',
    name: 'Event Rate Estimate',
    description:
      'Move mouse for 5s. Estimates median interval between coalesced events (browser estimate).',
    duration: '5s',
    status: 'Not run',
  },
  {
    id: 'stability',
    name: 'Stability Test',
    description:
      'Reuses Crosshair Stability mode. Measures RMS, jitter, drift, unintentional corrections.',
    duration: '~30s',
    status: 'Not run',
  },
  {
    id: 'click-response',
    name: 'Click Response Test',
    description: 'Reuses Reflex mode. Measures reaction time, anticipations, false clicks.',
    duration: '~60s',
    status: 'Not run',
  },
  {
    id: 'movement-smoothness',
    name: 'Movement Smoothness',
    description: 'Jerk index of a slow, steady horizontal tracking pass.',
    duration: '~15s',
    status: 'Not run',
  },
];

export function DiagnosticsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6" data-testid="diagnostics-page">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-[var(--color-text)]">Mouse Diagnostics</h1>
        <p className="text-[var(--color-muted)]">
          Run diagnostic tests to verify your mouse setup, check for acceleration, and measure
          sensor noise. All tests use the same engine as training modes for consistent measurements.
        </p>
      </header>

      <section aria-labelledby="calibration-wizard-heading" className="space-y-4">
        <h2
          id="calibration-wizard-heading"
          className="text-xl font-semibold text-[var(--color-text)]"
        >
          Calibration Wizard
        </h2>
        <Card>
          <CardHeader>
            <CardTitle>Guided Calibration</CardTitle>
            <CardDescription>
              Step-by-step wizard: profile check → idle noise → swipe distance → acceleration →
              event rate. Results stored with countScale applied to your profile.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="primary" disabled data-testid="start-calibration">
              Start Calibration Wizard (Not implemented)
            </Button>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              Calibration wizard will be implemented in Phase 4.
            </p>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="diagnostic-tests-heading" className="space-y-4">
        <h2
          id="diagnostic-tests-heading"
          className="text-xl font-semibold text-[var(--color-text)]"
        >
          Individual Diagnostic Tests
        </h2>
        <div className="space-y-3">
          {DIAGNOSTIC_TESTS.map(test => (
            <Card
              key={test.id}
              className="transition-colors duration-150 hover:border-[var(--color-accent)]"
            >
              <CardContent className="flex flex-col gap-4 p-4 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0 flex-1">
                  <h3 className="font-medium text-[var(--color-text)]">{test.name}</h3>
                  <p className="mt-1 text-sm text-[var(--color-muted)]">{test.description}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Badge variant="neutral">{test.duration}</Badge>
                  <Badge variant="neutral">{test.status}</Badge>
                  <Button variant="secondary" size="sm" disabled data-testid={`run-${test.id}`}>
                    Run (disabled)
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="history-heading" className="space-y-4">
        <h2 id="history-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Diagnostic History
        </h2>
        <EmptyState
          title="No diagnostic history yet"
          description="Run the calibration wizard or individual tests to build a history of your mouse performance."
        />
      </section>

      <section
        aria-labelledby="notes-heading"
        className="space-y-4 border-t border-[var(--color-border)] pt-4"
      >
        <h2 id="notes-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Important Notes
        </h2>
        <Card variant="outlined">
          <CardContent className="space-y-2 text-sm text-[var(--color-muted)]">
            <p>
              • This app cannot detect hardware information that Windows or the browser does not
              expose.
            </p>
            <p>
              • We do not diagnose medical conditions. Wording for tremor: "movement jitter measured
              by this test; not a medical assessment."
            </p>
            <p>• We do not change any Windows settings. Only guidance text is shown.</p>
            <p>• Event rate is a browser estimate, not a hardware polling-rate reading.</p>
            <p>
              • Measured DPI may differ from marketed DPI due to sensor implementation and surface.
            </p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
