import { useState } from 'react';
import { CHART_PAD, CHART_WIDTH, chartBounds, formatChartTick } from './chartUtils';

export interface ScatterErrorDatum {
  readonly x: number;
  readonly xLabel: string;
  readonly y: number;
  readonly se?: number;
  readonly highlight?: 'winner' | 'plateau' | 'default';
  readonly detail?: string;
}

export interface ScatterErrorChartProps {
  readonly title: string;
  readonly unit: string;
  readonly data: readonly ScatterErrorDatum[];
  readonly color?: string;
  readonly xAxisLabel?: string;
  readonly emptyLabel?: string;
  readonly height?: number;
}

/** Accessible hand-written SVG scatter chart with optional ±1 SE error bars. */
export function ScatterErrorChart({
  title,
  unit,
  data,
  color = 'var(--accent-blue)',
  xAxisLabel = 'Sensitivity',
  emptyLabel = 'Unavailable',
  height = 200,
}: ScatterErrorChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-tertiary)] px-4 text-center text-sm text-[var(--text-secondary)]"
        style={{ minHeight: `${height}px` }}
        role="status"
      >
        {emptyLabel}
      </div>
    );
  }

  const sorted = [...data].sort((a, b) => a.x - b.x);
  const allVals = sorted.flatMap(d => [d.y - (d.se ?? 0), d.y + (d.se ?? 0)]);
  const { min, span } = chartBounds(allVals);
  const xMin = sorted[0]!.x;
  const xMax = sorted[sorted.length - 1]!.x;
  const xSpan = xMax - xMin;
  const plotW = CHART_WIDTH - CHART_PAD.left - CHART_PAD.right;
  const plotH = height - CHART_PAD.top - CHART_PAD.bottom;

  const xOf = (x: number): number =>
    xSpan === 0 ? CHART_PAD.left + plotW / 2 : CHART_PAD.left + ((x - xMin) / xSpan) * plotW;
  const yOf = (y: number): number => CHART_PAD.top + plotH - ((y - min) / span) * plotH;

  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => min + f * span);
  const linePath = sorted
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xOf(d.x).toFixed(1)} ${yOf(d.y).toFixed(1)}`)
    .join(' ');
  const hovered = hoverIdx !== null ? sorted[hoverIdx] : undefined;
  const ariaSummary = `${title} (${unit}): ${sorted.map(d => `${d.xLabel}: ${d.y.toFixed(1)}`).join(', ')}.`;

  return (
    <div className="space-y-1">
      <div className="min-h-[18px] text-xs text-[var(--text-secondary)]">
        {hovered
          ? `${hovered.xLabel}: ${hovered.y.toFixed(2)}${hovered.se ? ` ± ${hovered.se.toFixed(2)} SE` : ''} ${unit}`
          : unit}
      </div>
      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${height}`}
        className="w-full"
        role="img"
        aria-label={ariaSummary}
        onMouseLeave={() => setHoverIdx(null)}
      >
        {ticks.map(tick => {
          const y = yOf(tick);
          return (
            <g key={tick}>
              <line
                x1={CHART_PAD.left}
                y1={y}
                x2={CHART_WIDTH - CHART_PAD.right}
                y2={y}
                stroke="var(--border-subtle)"
                strokeDasharray="3 3"
                strokeOpacity={0.55}
              />
              <text
                x={CHART_PAD.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="var(--text-secondary)"
              >
                {formatChartTick(tick)}
              </text>
            </g>
          );
        })}

        {sorted.length >= 2 && (
          <path d={linePath} fill="none" stroke={color} strokeWidth={1.8} strokeOpacity={0.7} />
        )}

        {sorted.map((d, i) => {
          const cx = xOf(d.x);
          const cy = yOf(d.y);
          const se = d.se ?? 0;
          const fill =
            d.highlight === 'winner'
              ? 'var(--color-green)'
              : d.highlight === 'plateau'
                ? 'var(--color-teal)'
                : color;
          return (
            <g key={d.xLabel}>
              {se > 0 && (
                <g stroke={fill} strokeWidth={1.5}>
                  <line x1={cx} y1={yOf(d.y + se)} x2={cx} y2={yOf(d.y - se)} />
                  <line x1={cx - 4} y1={yOf(d.y + se)} x2={cx + 4} y2={yOf(d.y + se)} />
                  <line x1={cx - 4} y1={yOf(d.y - se)} x2={cx + 4} y2={yOf(d.y - se)} />
                </g>
              )}
              <circle
                cx={cx}
                cy={cy}
                r={d.highlight === 'winner' ? 5.5 : 4}
                fill={fill}
                stroke="var(--bg-base)"
                strokeWidth={1.5}
                onMouseEnter={() => setHoverIdx(i)}
                onFocus={() => setHoverIdx(i)}
                tabIndex={0}
              >
                <title>{`${d.xLabel}: ${d.y.toFixed(2)}${se > 0 ? ` ± ${se.toFixed(2)} SE` : ''} ${unit}${d.detail ? ` (${d.detail})` : ''}`}</title>
              </circle>
              <text
                x={cx}
                y={height - 16}
                textAnchor="middle"
                fontSize="10"
                fill={d.highlight === 'winner' ? 'var(--color-green)' : 'var(--text-secondary)'}
              >
                {d.xLabel}
              </text>
            </g>
          );
        })}

        <text
          x={CHART_PAD.left + plotW / 2}
          y={height - 3}
          textAnchor="middle"
          fontSize="10"
          fill="var(--text-secondary)"
        >
          {xAxisLabel}
        </text>
      </svg>
    </div>
  );
}
