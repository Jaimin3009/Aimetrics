import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { ScatterErrorChart } from './SvgCharts';
import { StabilityTrajectoryCanvas } from './StabilityTrajectoryCanvas';
import type { LatestSensitivitySnapshot, StabilityTrajectorySnapshot } from './analyticsAdapter';

export interface SensitivityChartsGridProps {
  readonly latestSensitivity: LatestSensitivitySnapshot | null;
  readonly latestStabilityTrajectory: StabilityTrajectorySnapshot | null;
}

const SENSITIVITY_CHARTS = [
  {
    key: 'composite',
    title: 'Sensitivity vs Composite',
    unit: 'score (±1 SE)',
    color: 'var(--accent-blue)',
    withSe: true,
  },
  {
    key: 'stability',
    title: 'Sensitivity vs Stability',
    unit: 'score',
    color: 'var(--color-green)',
    withSe: false,
  },
  {
    key: 'flick',
    title: 'Sensitivity vs Flick',
    unit: 'score',
    color: 'var(--color-orange)',
    withSe: false,
  },
  {
    key: 'micro',
    title: 'Sensitivity vs Micro',
    unit: 'score',
    color: 'var(--color-teal)',
    withSe: false,
  },
  {
    key: 'tracking',
    title: 'Sensitivity vs Tracking',
    unit: 'score',
    color: 'var(--color-purple)',
    withSe: false,
  },
] as const;

const EMPTY_LABEL = 'Unavailable — complete a Sensitivity Lab run to plot sensitivity curves.';

/** Grid of Sensitivity Lab SVG scatter charts and stability hold trajectory canvas. */
export function SensitivityChartsGrid({
  latestSensitivity,
  latestStabilityTrajectory,
}: SensitivityChartsGridProps) {
  const sensPoints = latestSensitivity?.points ?? [];
  return (
    <section aria-labelledby="sensitivity-charts-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="sensitivity-charts-heading"
          className="text-xl font-semibold text-[var(--text-primary)]"
        >
          Sensitivity Analysis
        </h2>
        {latestSensitivity && (
          <Badge
            variant={
              latestSensitivity.confidence === 'High'
                ? 'ok'
                : latestSensitivity.confidence === 'Medium'
                  ? 'info'
                  : 'warn'
            }
            size="sm"
          >
            Latest run: {latestSensitivity.confidence} confidence · winner{' '}
            {latestSensitivity.winner.toFixed(2)}
          </Badge>
        )}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {SENSITIVITY_CHARTS.map(cfg => (
          <Card key={cfg.key}>
            <CardHeader>
              <CardTitle className="text-base">{cfg.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <ScatterErrorChart
                title={cfg.title}
                unit={cfg.unit}
                color={cfg.color}
                emptyLabel={EMPTY_LABEL}
                data={sensPoints.map(p => ({
                  x: p.sens,
                  xLabel: p.sens.toFixed(2),
                  y: p[cfg.key],
                  ...(cfg.withSe ? { se: p.se } : {}),
                  highlight: p.isWinner ? 'winner' : p.inPlateau ? 'plateau' : 'default',
                }))}
              />
            </CardContent>
          </Card>
        ))}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Stability Hold Trajectory</CardTitle>
          </CardHeader>
          <CardContent>
            <StabilityTrajectoryCanvas snapshot={latestStabilityTrajectory} size={200} />
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
