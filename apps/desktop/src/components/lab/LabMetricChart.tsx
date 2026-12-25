import type { CandidateModuleSummary } from './labResultsModel';

interface LabMetricChartProps {
  readonly title: string;
  readonly metricLabel: string;
  readonly data: readonly CandidateModuleSummary[];
  readonly getValue: (row: CandidateModuleSummary) => number;
  readonly getSe?: (row: CandidateModuleSummary) => number;
  readonly winner: number;
  readonly plateau: readonly number[];
  readonly accentColor?: string;
}

const WIDTH = 420;
const HEIGHT = 210;
const PAD = { top: 20, right: 20, bottom: 38, left: 44 };

export function LabMetricChart({
  title,
  metricLabel,
  data,
  getValue,
  getSe,
  winner,
  plateau,
  accentColor = 'var(--accent-blue)',
}: LabMetricChartProps) {
  const sorted = [...data].sort((a, b) => a.sens - b.sens);
  if (sorted.length === 0) {
    return (
      <figure className="lab-chart-card">
        <figcaption className="lab-chart-title">{title}</figcaption>
        <p className="text-sm text-[var(--text-secondary)]">Unavailable</p>
      </figure>
    );
  }

  const values = sorted.map(row => ({
    row,
    y: getValue(row),
    se: getSe ? getSe(row) : 0,
  }));

  const rawMin = Math.min(...values.map(v => v.y - v.se));
  const rawMax = Math.max(...values.map(v => v.y + v.se));
  const yMin = Math.max(0, Math.floor((rawMin - 5) / 5) * 5);
  const yMax = Math.min(100, Math.ceil((rawMax + 5) / 5) * 5);
  const ySpan = Math.max(10, yMax - yMin);

  const sensMin = sorted[0]!.sens;
  const sensMax = sorted[sorted.length - 1]!.sens;
  const sensSpan = sensMax - sensMin;

  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;

  const xOf = (sens: number): number =>
    sensSpan === 0 ? PAD.left + plotW / 2 : PAD.left + ((sens - sensMin) / sensSpan) * plotW;
  const yOf = (val: number): number => PAD.top + plotH - ((val - yMin) / ySpan) * plotH;

  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => yMin + f * ySpan);
  const plateauVals = sorted.filter(row => plateau.includes(row.sens)).map(r => xOf(r.sens));
  const hasPlateauBand = plateauVals.length >= 2;
  const plateauLeft = hasPlateauBand ? Math.min(...plateauVals) - 8 : 0;
  const plateauWidth = hasPlateauBand ? Math.max(...plateauVals) - plateauLeft + 8 : 0;

  const linePath = values
    .map(
      (v, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(v.row.sens).toFixed(1)} ${yOf(v.y).toFixed(1)}`
    )
    .join(' ');

  const summary = values
    .map(
      v =>
        `${v.row.sens.toFixed(2)}: ${v.y.toFixed(1)}${v.se > 0 ? ` ± ${v.se.toFixed(1)} SE` : ''}`
    )
    .join(', ');

  return (
    <figure className="lab-chart-card">
      <figcaption className="lab-chart-title">
        <span>{title}</span>
        <span className="lab-chart-unit">{getSe ? `${metricLabel} (±1 SE)` : metricLabel}</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`${title} chart. ${summary}`}
        className="lab-chart-svg"
      >
        {hasPlateauBand && (
          <rect
            x={plateauLeft}
            y={PAD.top}
            width={plateauWidth}
            height={plotH}
            fill="var(--color-green)"
            fillOpacity={0.08}
          />
        )}

        {ticks.map(t => {
          const y = yOf(t);
          return (
            <g key={t}>
              <line
                x1={PAD.left}
                y1={y}
                x2={WIDTH - PAD.right}
                y2={y}
                stroke="var(--border-subtle)"
                strokeDasharray="3 3"
                strokeOpacity={0.6}
              />
              <text
                x={PAD.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="var(--text-secondary)"
              >
                {t.toFixed(0)}
              </text>
            </g>
          );
        })}

        <path d={linePath} fill="none" stroke={accentColor} strokeWidth={2.2} strokeOpacity={0.9} />

        {values.map(v => {
          const cx = xOf(v.row.sens);
          const cy = yOf(v.y);
          const isWinner = v.row.sens === winner;
          const inPlateau = plateau.includes(v.row.sens);
          const yTop = yOf(Math.min(yMax, v.y + v.se));
          const yBot = yOf(Math.max(yMin, v.y - v.se));
          const fill = isWinner
            ? 'var(--color-green)'
            : inPlateau
              ? 'var(--color-teal)'
              : accentColor;
          return (
            <g key={v.row.sens}>
              {v.se > 0 && (
                <g stroke={fill} strokeWidth={1.6} strokeOpacity={0.9}>
                  <line x1={cx} y1={yTop} x2={cx} y2={yBot} />
                  <line x1={cx - 4} y1={yTop} x2={cx + 4} y2={yTop} />
                  <line x1={cx - 4} y1={yBot} x2={cx + 4} y2={yBot} />
                </g>
              )}
              <circle
                cx={cx}
                cy={cy}
                r={isWinner ? 5.5 : 4}
                fill={fill}
                stroke="var(--bg-base)"
                strokeWidth={1.5}
              >
                <title>
                  {`${v.row.sens.toFixed(2)}: ${v.y.toFixed(2)}${v.se > 0 ? ` ± ${v.se.toFixed(2)} SE` : ''}${isWinner ? ' (winner)' : inPlateau ? ' (plateau)' : ''}`}
                </title>
              </circle>
              <text
                x={cx}
                y={HEIGHT - 16}
                textAnchor="middle"
                fontSize="10"
                fontFamily="ui-monospace, SFMono-Regular, monospace"
                fill={isWinner ? 'var(--color-green)' : 'var(--text-secondary)'}
                fontWeight={isWinner ? 700 : 400}
              >
                {v.row.sens.toFixed(2)}
              </text>
            </g>
          );
        })}

        <text
          x={PAD.left + plotW / 2}
          y={HEIGHT - 3}
          textAnchor="middle"
          fontSize="10"
          fill="var(--text-secondary)"
        >
          Sensitivity
        </text>
      </svg>
    </figure>
  );
}
