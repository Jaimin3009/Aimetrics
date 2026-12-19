import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Badge } from '../components/ui/Badge';

const CHARTS = [
  {
    id: 'daily-aim-score',
    name: 'Daily Aim Score',
    description: 'Composite score over time across all training sessions.',
    type: 'LineChart',
    status: 'No data',
  },
  {
    id: 'accuracy-over-time',
    name: 'Accuracy Over Time',
    description: 'Hit rate percentage across sessions.',
    type: 'LineChart',
    status: 'No data',
  },
  {
    id: 'reaction-time',
    name: 'Reaction Time Over Time',
    description: 'Mean/best/worst reaction time trends.',
    type: 'LineChart',
    status: 'No data',
  },
  {
    id: 'performance-by-mode',
    name: 'Performance by Mode',
    description: 'Scores broken down by training mode.',
    type: 'BarChart',
    status: 'No data',
  },
  {
    id: 'sensitivity-vs-composite',
    name: 'Sensitivity vs Composite',
    description: 'Composite score with SE bars across tested sensitivities.',
    type: 'ScatterChart with error bars',
    status: 'No data',
  },
  {
    id: 'sensitivity-vs-stability',
    name: 'Sensitivity vs Stability',
    description: 'Stability RMS across sensitivities.',
    type: 'LineChart',
    status: 'No data',
  },
  {
    id: 'sensitivity-vs-flick',
    name: 'Sensitivity vs Flick',
    description: 'Flick metrics (TTK, overshoot) across sensitivities.',
    type: 'LineChart',
    status: 'No data',
  },
  {
    id: 'sensitivity-vs-micro',
    name: 'Sensitivity vs Micro',
    description: 'Micro-adjustment metrics across sensitivities.',
    type: 'LineChart',
    status: 'No data',
  },
  {
    id: 'sensitivity-vs-tracking',
    name: 'Sensitivity vs Tracking',
    description: 'Tracking time-on-target across sensitivities.',
    type: 'LineChart',
    status: 'No data',
  },
];

export function AnalyticsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6" data-testid="analytics-page">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-[var(--color-text)]">Analytics</h1>
        <p className="text-[var(--color-muted)]">
          Visualize your training progress and sensitivity analysis results. All charts are
          hand-written SVG components with tooltips and accessible text alternatives.
        </p>
      </header>

      <section aria-labelledby="training-charts-heading" className="space-y-4">
        <h2 id="training-charts-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Training Progress
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {CHARTS.slice(0, 4).map(chart => (
            <Card key={chart.id}>
              <CardHeader>
                <CardTitle className="text-base">{chart.name}</CardTitle>
                <CardDescription className="text-xs">{chart.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex min-h-[200px] items-center justify-center">
                <EmptyState title="No data" description={chart.status} className="p-4" />
              </CardContent>
              <CardFooter>
                <Badge variant="neutral">{chart.type}</Badge>
              </CardFooter>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="sensitivity-charts-heading" className="space-y-4">
        <h2
          id="sensitivity-charts-heading"
          className="text-xl font-semibold text-[var(--color-text)]"
        >
          Sensitivity Analysis
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {CHARTS.slice(4).map(chart => (
            <Card key={chart.id}>
              <CardHeader>
                <CardTitle className="text-base">{chart.name}</CardTitle>
                <CardDescription className="text-xs">{chart.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex min-h-[200px] items-center justify-center">
                <EmptyState title="No data" description={chart.status} className="p-4" />
              </CardContent>
              <CardFooter>
                <Badge variant="neutral">{chart.type}</Badge>
              </CardFooter>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="personal-bests-heading" className="space-y-4">
        <h2 id="personal-bests-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Personal Bests
        </h2>
        <EmptyState
          title="No personal bests yet"
          description="Complete training sessions to set personal bests. Bests are tracked per mode + config hash (size, speed, duration, sensitivity)."
        />
      </section>

      <section
        aria-labelledby="charts-info-heading"
        className="space-y-4 border-t border-[var(--color-border)] pt-4"
      >
        <h2 id="charts-info-heading" className="text-xl font-semibold text-[var(--color-text)]">
          Chart Implementation
        </h2>
        <Card variant="outlined">
          <CardContent className="space-y-2 text-sm text-[var(--color-muted)]">
            <p>
              • LineChart, BarChart, ScatterChart (with error bars), Sparkline — hand-written SVG
              components
            </p>
            <p>
              • Canvas trajectory plot for stability holds (target circle, path, start/end markers,
              deviation color gradient)
            </p>
            <p>
              • All charts have tooltips, axis labels with units, accessible text alternatives, and
              handle empty data
            </p>
            <p>
              • Charts required: daily aim score, accuracy over time, reaction time over time,
              performance by mode
            </p>
            <p>
              • Sensitivity Lab charts: sensitivity vs composite (with SE), stability, flick, micro,
              tracking
            </p>
            <p>• Implementation in Phase 7 (Analytics, coach, daily plan)</p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
