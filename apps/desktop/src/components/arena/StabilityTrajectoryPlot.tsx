import { useEffect, useRef } from 'react';
import { wrapYawDeg } from '@valo-sens-lab/core';
import type { HoldTrajectory, HoldTrajectoryPoint } from '@valo-sens-lab/engine';

const size = 560;
const center = size / 2;

function drawHold(ctx: CanvasRenderingContext2D, hold: HoldTrajectory) {
  const { points, targetRDeg, targetYawDeg, targetPitchDeg, maxDeviationDeg } = hold;
  const scale = (center - 24) / Math.max(targetRDeg * 1.25, maxDeviationDeg);
  const x = (p: HoldTrajectoryPoint) => center + wrapYawDeg(p.yawDeg - targetYawDeg) * scale;
  const y = (p: HoldTrajectoryPoint) => center - (p.pitchDeg - targetPitchDeg) * scale;
  ctx.clearRect(0, 0, size, size);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#8e8e93';
  ctx.beginPath();
  ctx.arc(center, center, targetRDeg * scale, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.lineWidth = 4;
  for (const [i, p] of points.entries()) {
    const prev = points[i - 1];
    if (!prev) continue;
    // Green at the center, amber at the rim, red at twice the radius.
    const ratio = Math.min(2, p.deviationDeg / targetRDeg);
    ctx.strokeStyle = 'hsl(' + (ratio < 1 ? 136 - 88 * ratio : 48 - 44 * (ratio - 1)) + ' 85% 58%)';
    ctx.beginPath();
    ctx.moveTo(x(prev), y(prev));
    ctx.lineTo(x(p), y(p));
    ctx.stroke();
  }
  const first = points[0],
    last = points.at(-1);
  if (!first || !last) return;
  ctx.strokeStyle = '#64d2ff';
  ctx.beginPath();
  ctx.arc(x(first), y(first), 14, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = '#f5f5f7';
  ctx.beginPath();
  ctx.arc(x(last), y(last), 7, 0, 2 * Math.PI);
  ctx.fill();
}

export function StabilityTrajectoryPlot({ hold }: { readonly hold: HoldTrajectory }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) drawHold(ctx, hold);
  }, [hold]);
  const { points, targetRDeg, meanDeviationDeg, maxDeviationDeg } = hold;
  if (!points.length) return <p role="status">Trajectory unavailable</p>;
  const summary = [
    'Hold ' + (hold.holdIdx + 1),
    'mean deviation ' + meanDeviationDeg.toFixed(2) + '°',
    'max deviation ' + maxDeviationDeg.toFixed(2) + '°',
    'target radius ' + targetRDeg.toFixed(2) + '°',
  ].join(', ');
  return (
    <figure className="mx-auto max-w-xs text-xs text-[var(--text-secondary)]">
      <figcaption className="mb-2 text-[var(--text-primary)]">{summary}</figcaption>
      <div className="flex items-center gap-1">
        <span className="rotate-180 [writing-mode:vertical-rl]">Pitch (°)</span>
        <canvas
          ref={ref}
          role="img"
          aria-label={summary}
          title={summary}
          width={size}
          height={size}
          className="min-w-0 flex-1 rounded-lg bg-[var(--bg-base)]"
        />
      </div>
      <p className="mt-1">Yaw (°)</p>
      <p>Blue ring · start &nbsp; White dot · end</p>
      <p>Green at center · Amber at rim · Red beyond</p>
    </figure>
  );
}
