import { useEffect, useRef } from 'react';
import type { StabilityTrajectorySnapshot } from './analyticsAdapter';

export interface StabilityTrajectoryCanvasProps {
  readonly snapshot: StabilityTrajectorySnapshot | null;
  readonly size?: number;
}

function deviationColor(ratio: number): string {
  if (ratio <= 0.5) return '#30d158';
  if (ratio <= 1.0) return '#ff9f0a';
  return '#ff453a';
}

/**
 * Canvas 2D trajectory plot for crosshair stability holds (Section 14):
 * target circle, path colored by radial deviation, and start/end markers.
 */
export function StabilityTrajectoryCanvas({
  snapshot,
  size = 240,
}: StabilityTrajectoryCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !snapshot || snapshot.points.length < 2) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const maxDist = Math.max(
      snapshot.targetRadiusDeg * 1.4,
      ...snapshot.points.map(p => Math.hypot(p.xDeg, p.yDeg))
    );
    const scale = (size * 0.42) / Math.max(0.01, maxDist);

    // Target radius circle
    ctx.beginPath();
    ctx.arc(cx, cy, snapshot.targetRadiusDeg * scale, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(235, 235, 245, 0.45)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    // Crosshair center
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy);
    ctx.lineTo(cx + 6, cy);
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx, cy + 6);
    ctx.strokeStyle = 'rgba(235, 235, 245, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Deviation-colored path segments
    for (let i = 1; i < snapshot.points.length; i++) {
      const prev = snapshot.points[i - 1]!;
      const curr = snapshot.points[i]!;
      const dist = Math.hypot(curr.xDeg, curr.yDeg);
      ctx.beginPath();
      ctx.moveTo(cx + prev.xDeg * scale, cy - prev.yDeg * scale);
      ctx.lineTo(cx + curr.xDeg * scale, cy - curr.yDeg * scale);
      ctx.strokeStyle = deviationColor(dist / snapshot.targetRadiusDeg);
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Start (blue) and end (white) markers
    const first = snapshot.points[0]!;
    const last = snapshot.points[snapshot.points.length - 1]!;
    ctx.beginPath();
    ctx.arc(cx + first.xDeg * scale, cy - first.yDeg * scale, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#0a84ff';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx + last.xDeg * scale, cy - last.yDeg * scale, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#f5f5f7';
    ctx.fill();
  }, [snapshot, size]);

  if (!snapshot || snapshot.points.length < 2) {
    return (
      <div
        className="flex items-center justify-center rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-tertiary)] p-4 text-center text-sm text-[var(--text-secondary)]"
        style={{ minHeight: `${size}px` }}
        role="status"
      >
        Unavailable — run a Crosshair Stability session to record a hold trajectory.
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <canvas
        ref={canvasRef}
        style={{ width: `${size}px`, height: `${size}px` }}
        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)]"
        role="img"
        aria-label={`Stability hold trajectory with ${snapshot.points.length} samples relative to target center.`}
      />
      <p className="text-xs text-[var(--text-secondary)]">
        Green ≤ 0.5× radius · Orange ≤ 1× radius · Red &gt; 1× radius · Blue start · White end
      </p>
    </div>
  );
}
