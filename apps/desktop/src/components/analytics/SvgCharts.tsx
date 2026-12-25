import { useState } from 'react';
import { CHART_PAD, CHART_WIDTH, chartBounds, formatChartTick } from './chartUtils';

export {
  ScatterErrorChart,
  type ScatterErrorChartProps,
  type ScatterErrorDatum,
} from './ScatterErrorChart';

export interface SeriesDatum {
  readonly label: string;
  readonly value: number;
  readonly rolling?: number | null;
  readonly detail?: string;
}

interface ChartBaseProps {
  readonly title: string;
  readonly unit: string;
  readonly emptyLabel?: string;
  readonly height?: number;
}

export interface LineChartProps extends ChartBaseProps {
  readonly data: readonly SeriesDatum[];
  readonly color?: string;
  readonly rollingLabel?: string;
  readonly xAxisLabel?: string;
}

export interface BarDatum {
  readonly label: string;
  readonly value: number;
  readonly detail?: string;
}

export interface BarChartProps extends ChartBaseProps {
  readonly data: readonly BarDatum[];
  readonly color?: string;
  readonly xAxisLabel?: string;
}

function EmptyChartBox({ label, height }: { readonly label: string; readonly height: number }) {
  return (
    <div
      className="flex items-center justify-center rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-tertiary)] px-4 text-center text-sm text-[var(--text-secondary)]"
      style={{ minHeight: `${height}px` }}
      role="status"
    >
      {label}
    </div>
  );
}

/** Accessible hand-written SVG line chart with optional rolling average overlay and hover tooltip. */
export function LineChart({
  title,
  unit,
  data,
  color = 'var(--accent-blue)',
  rollingLabel = 'Rolling avg',
  xAxisLabel = 'Session / Date',
  emptyLabel = 'Unavailable',
  height = 200,
}: LineChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (data.length === 0) return <EmptyChartBox label={emptyLabel} height={height} />;

  const allVals = data.flatMap(d => (d.rolling != null ? [d.value, d.rolling] : [d.value]));
  const { min, max, span } = chartBounds(allVals);
  const plotW = CHART_WIDTH - CHART_PAD.left - CHART_PAD.right;
  const plotH = height - CHART_PAD.top - CHART_PAD.bottom;
  const xOf = (idx: number): number =>
    data.length === 1
      ? CHART_PAD.left + plotW / 2
      : CHART_PAD.left + (idx / (data.length - 1)) * plotW;
  const yOf = (val: number): number => CHART_PAD.top + plotH - ((val - min) / span) * plotH;

  const linePath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(d.value).toFixed(1)}`)
    .join(' ');
  const rollingPoints = data
    .map((d, i) => (d.rolling != null ? { i, val: d.rolling } : null))
    .filter((p): p is { i: number; val: number } => p !== null);
  const rollingPath =
    rollingPoints.length >= 2
      ? rollingPoints
          .map(
            (p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.i).toFixed(1)} ${yOf(p.val).toFixed(1)}`
          )
          .join(' ')
      : '';

  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => min + f * span);
  const hovered = hoverIdx !== null ? data[hoverIdx] : undefined;
  const ariaSummary = `${title} (${unit}): ${data.length} points, min ${min.toFixed(1)}, max ${max.toFixed(1)}, latest ${data[data.length - 1]!.value.toFixed(1)}.`;

  return (
    <div className="space-y-1">
      <div className="flex min-h-[18px] items-center justify-between text-xs text-[var(--text-secondary)]">
        <span>{hovered ? `${hovered.label}: ${hovered.value.toFixed(2)} ${unit}` : unit}</span>
        {rollingPath && <span className="text-[var(--color-teal)]">-- {rollingLabel}</span>}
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
        {rollingPath && (
          <path
            d={rollingPath}
            fill="none"
            stroke="var(--color-teal)"
            strokeWidth={1.6}
            strokeDasharray="5 4"
            strokeOpacity={0.9}
          />
        )}
        {data.length >= 2 && (
          <path d={linePath} fill="none" stroke={color} strokeWidth={2.2} strokeLinejoin="round" />
        )}
        {data.map((d, i) => (
          <circle
            key={`${d.label}-${i}`}
            cx={xOf(i)}
            cy={yOf(d.value)}
            r={hoverIdx === i ? 5.5 : 3.5}
            fill={color}
            stroke="var(--bg-base)"
            strokeWidth={1.5}
            onMouseEnter={() => setHoverIdx(i)}
            onFocus={() => setHoverIdx(i)}
            tabIndex={0}
          >
            <title>{`${d.label}: ${d.value.toFixed(2)} ${unit}${d.detail ? ` — ${d.detail}` : ''}`}</title>
          </circle>
        ))}
        <text x={CHART_PAD.left} y={height - 16} fontSize="10" fill="var(--text-secondary)">
          {data[0]!.label}
        </text>
        {data.length > 1 && (
          <text
            x={CHART_WIDTH - CHART_PAD.right}
            y={height - 16}
            textAnchor="end"
            fontSize="10"
            fill="var(--text-secondary)"
          >
            {data[data.length - 1]!.label}
          </text>
        )}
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

/** Accessible hand-written SVG bar chart for mode breakdowns. */
export function BarChart({
  title,
  unit,
  data,
  color = 'var(--accent-blue)',
  xAxisLabel = 'Mode',
  emptyLabel = 'Unavailable',
  height = 220,
}: BarChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (data.length === 0) return <EmptyChartBox label={emptyLabel} height={height} />;

  const maxVal = Math.max(...data.map(d => d.value), 1);
  const plotW = CHART_WIDTH - CHART_PAD.left - CHART_PAD.right;
  const plotH = height - CHART_PAD.top - CHART_PAD.bottom - 10;
  const step = plotW / data.length;
  const barW = Math.min(44, Math.max(12, step * 0.62));
  const ticks = [0, 0.5, 1].map(f => f * maxVal);
  const hovered = hoverIdx !== null ? data[hoverIdx] : undefined;
  const ariaSummary = `${title} (${unit}): ${data.map(d => `${d.label} ${d.value.toFixed(1)}`).join(', ')}.`;

  return (
    <div className="space-y-1">
      <div className="min-h-[18px] text-xs text-[var(--text-secondary)]">
        {hovered ? `${hovered.label}: ${hovered.value.toFixed(2)} ${unit}` : unit}
      </div>
      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${height}`}
        className="w-full"
        role="img"
        aria-label={ariaSummary}
        onMouseLeave={() => setHoverIdx(null)}
      >
        {ticks.map(tick => {
          const y = CHART_PAD.top + plotH - (tick / maxVal) * plotH;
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
        {data.map((d, i) => {
          const barH = Math.max(2, (d.value / maxVal) * plotH);
          const x = CHART_PAD.left + i * step + (step - barW) / 2;
          const y = CHART_PAD.top + plotH - barH;
          return (
            <g
              key={d.label}
              onMouseEnter={() => setHoverIdx(i)}
              onFocus={() => setHoverIdx(i)}
              tabIndex={0}
            >
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={4}
                fill={hoverIdx === i ? 'var(--color-teal)' : color}
              >
                <title>{`${d.label}: ${d.value.toFixed(2)} ${unit}${d.detail ? ` — ${d.detail}` : ''}`}</title>
              </rect>
              <text
                x={x + barW / 2}
                y={CHART_PAD.top + plotH + 14}
                textAnchor="middle"
                fontSize="9.5"
                fill="var(--text-secondary)"
              >
                {d.label.length > 10 ? `${d.label.slice(0, 9)}…` : d.label}
              </text>
            </g>
          );
        })}
        <text
          x={CHART_PAD.left + plotW / 2}
          y={height - 4}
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

/** Compact inline SVG sparkline with accessible label. */
export function Sparkline({
  values,
  label,
  color = 'var(--accent-blue)',
  width = 120,
  height = 32,
}: {
  readonly values: readonly number[];
  readonly label: string;
  readonly color?: string;
  readonly width?: number;
  readonly height?: number;
}) {
  if (values.length < 2) {
    return (
      <span className="text-xs text-[var(--text-secondary)]" aria-label={`${label}: unavailable`}>
        —
      </span>
    );
  }
  const { min, span } = chartBounds(values);
  const path = values
    .map((v, i) => {
      const x = 3 + (i / (values.length - 1)) * (width - 6);
      const y = 3 + (height - 6) - ((v - min) / span) * (height - 6);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`${label} sparkline (${values.length} points)`}
      className="shrink-0"
    >
      <path d={path} fill="none" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    </svg>
  );
}
