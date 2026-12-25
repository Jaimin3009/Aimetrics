import { resolveTargetColor } from './targetColors';
import type { CameraView } from '@valo-sens-lab/core';
import {
  anglesToUnitVec,
  focalLengthPx,
  projectVector,
  targetBoundaryVectors,
} from '@valo-sens-lab/core';

export interface ArenaCamera {
  yawDeg: number;
  pitchDeg: number;
  hfovDeg: number;
}

export interface ArenaTarget {
  id?: string | number;
  coverYawDeg?: number;
  yawDeg: number;
  pitchDeg: number;
  rDeg: number;
  color?: string;
  variant?: 'standard' | 'decoy' | 'head' | 'body';
  colorHint?: 'primary' | 'decoy' | 'head' | 'body';
  shape?: 'circle' | 'diamond' | 'humanoid';
}

export interface ArenaCrosshair {
  style: 'dot' | 'cross' | 'both';
  size: number;
  color: string;
}

export interface ArenaViewport {
  cssWidth: number;
  cssHeight: number;
  devicePixelRatio: number;
}

export interface ArenaRenderProps {
  camera: ArenaCamera;
  targets: readonly ArenaTarget[];
  crosshair: ArenaCrosshair;
  targetColor: string;
  colorblindSafe: boolean;
  arenaTheme?: 'daylight' | 'dark';
  hitFlash?: number;
  missFlash?: number;
  viewport: ArenaViewport;
}

export interface ArenaScratch {
  points: { x: number; y: number }[];
}

export function createArenaScratch(segments = 24): ArenaScratch {
  return {
    points: Array.from({ length: segments }, () => ({ x: 0, y: 0 })),
  };
}

/** UI palette constants mirroring the CSS design tokens (kept in sync with
 *  styles/index.css so canvas rendering never drifts from the UI palette). */
export const COLOR_RED = '#ff453a';
export const COLOR_ORANGE = '#ff9f0a';
export const COLOR_GREEN = '#30d158';

const BG_COLOR_DARK = '#09090B';
const BG_COLOR_DAYLIGHT = '#2B2D31';

let cachedSunCanvas: HTMLCanvasElement | null = null;
let cachedSunW = 0;
let cachedSunH = 0;

function drawArenaBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  arenaTheme: 'daylight' | 'dark'
): void {
  if (arenaTheme !== 'daylight') {
    ctx.fillStyle = BG_COLOR_DARK;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  // Static Daylight backdrop: #2B2D31 base + warm top-left sunlight gradient.
  // Cached to an offscreen canvas on resize so per-frame draw is a single fast blit.
  if (
    typeof document !== 'undefined' &&
    (!cachedSunCanvas || cachedSunW !== width || cachedSunH !== height)
  ) {
    try {
      const off = document.createElement('canvas');
      off.width = Math.max(1, Math.round(width));
      off.height = Math.max(1, Math.round(height));
      const octx = off.getContext('2d');
      if (octx) {
        octx.fillStyle = BG_COLOR_DAYLIGHT;
        octx.fillRect(0, 0, off.width, off.height);
        const radius = Math.hypot(off.width, off.height) * 0.92;
        const grad = octx.createRadialGradient(0, 0, 0, 0, 0, radius);
        grad.addColorStop(0, 'rgba(255, 226, 176, 0.30)');
        grad.addColorStop(0.32, 'rgba(245, 206, 150, 0.14)');
        grad.addColorStop(0.68, 'rgba(180, 148, 112, 0.04)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        octx.fillStyle = grad;
        octx.fillRect(0, 0, off.width, off.height);
        cachedSunCanvas = off;
        cachedSunW = width;
        cachedSunH = height;
      }
    } catch {
      cachedSunCanvas = null;
    }
  }

  if (cachedSunCanvas) {
    ctx.drawImage(cachedSunCanvas, 0, 0, width, height);
  } else {
    ctx.fillStyle = BG_COLOR_DAYLIGHT;
    ctx.fillRect(0, 0, width, height);
  }
}

/** Valorant-style practice body silhouette: semi-transparent fill with a
 *  subtle stroke. Matches the body hit zone angular radius (2.2x head). */
export const BODY_FILL = 'rgba(235, 235, 247, 0.10)';
export const BODY_STROKE = 'rgba(235, 235, 247, 0.55)';

export function syncCanvasDpr(
  canvas: HTMLCanvasElement,
  cssWidth: number,
  cssHeight: number,
  dpr: number
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawPitchReference(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  focalLength: number,
  pitchDeg: number
): void {
  const levels = [-20, -10, 0, 10, 20];
  ctx.lineWidth = 1;
  for (const level of levels) {
    const screenY = height / 2 + focalLength * Math.tan(((pitchDeg - level) * Math.PI) / 180);
    if (screenY < 0 || screenY > height) continue;
    ctx.strokeStyle = level === 0 ? 'rgba(255, 255, 255, 0.10)' : 'rgba(255, 255, 255, 0.05)';
    ctx.beginPath();
    ctx.moveTo(0, screenY);
    ctx.lineTo(width, screenY);
    ctx.stroke();
  }
}

function drawCrosshair(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  crosshair: ArenaCrosshair,
  hitFlash = 0,
  missFlash = 0
): void {
  const { style, size, color } = crosshair;
  if (size <= 0) return;
  const activeColor = missFlash > 0.2 ? '#FF4D5A' : color;
  const pop = hitFlash > 0 ? 1 + hitFlash * 0.35 : 1;
  const r = size * pop;

  // High-contrast dark outline keeps crosshair legible even in top-left Daylight sun.
  if (style === 'dot' || style === 'both') {
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1.25, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = activeColor;
    ctx.fill();
  }
  if (style === 'cross' || style === 'both') {
    const arm = Math.max(4, size * 2.2) * pop;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - arm, cy);
    ctx.lineTo(cx + arm, cy);
    ctx.moveTo(cx, cy - arm);
    ctx.lineTo(cx, cy + arm);
    ctx.stroke();

    ctx.strokeStyle = activeColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - arm, cy);
    ctx.lineTo(cx + arm, cy);
    ctx.moveTo(cx, cy - arm);
    ctx.lineTo(cx, cy + arm);
    ctx.stroke();
  }
  if (hitFlash > 0.05) {
    ctx.strokeStyle = `rgba(236, 234, 230, ${(hitFlash * 0.85).toFixed(2)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(8, size * 3) + (1 - hitFlash) * 10, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function angularRadiusToPx(view: CameraView, rDeg: number): number {
  const f = focalLengthPx(view.width, view.hfovDeg);
  const tanR = Math.tan((rDeg * Math.PI) / 180);
  return f * tanR;
}

function drawDiamondTarget(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rDeg: number,
  view: CameraView,
  fillStyle: string
): void {
  const rPx = angularRadiusToPx(view, rDeg);
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(cx, cy - rPx);
  ctx.lineTo(cx + rPx, cy);
  ctx.lineTo(cx, cy + rPx);
  ctx.lineTo(cx - rPx, cy);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = fillStyle;
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function renderArena(
  ctx: CanvasRenderingContext2D,
  props: ArenaRenderProps,
  scratch: ArenaScratch
): void {
  const { cssWidth: width, cssHeight: height } = props.viewport;
  const { yawDeg, pitchDeg, hfovDeg } = props.camera;
  const focalLength = focalLengthPx(width, hfovDeg);
  const view: CameraView = { yawDeg, pitchDeg, hfovDeg, width, height };

  const arenaTheme = props.arenaTheme ?? 'daylight';
  drawArenaBackground(ctx, width, height, arenaTheme);

  drawPitchReference(ctx, width, height, focalLength, pitchDeg);

  const baseColor = resolveTargetColor(props.targetColor, props.colorblindSafe);

  // Cover is scenery. Draw it behind all hit zones, anchored at spawn.
  for (const target of props.targets) {
    if (target.coverYawDeg === undefined) continue;
    const edge = projectVector(
      anglesToUnitVec({ yawDeg: target.coverYawDeg, pitchDeg: target.pitchDeg }),
      view
    );
    if (!edge) continue;
    const side = Math.sign(target.coverYawDeg);
    ctx.fillStyle = '#1c1c1e';
    ctx.fillRect(edge.x, 0, side * width * 0.045, height);
    ctx.fillStyle = '#38383a';
    ctx.fillRect(edge.x, 0, side * 2, height);
  }
  for (const target of props.targets) {
    const centerVec = anglesToUnitVec({ yawDeg: target.yawDeg, pitchDeg: target.pitchDeg });
    const center = projectVector(centerVec, view);
    if (!center) continue;

    if (target.shape === 'diamond') {
      drawDiamondTarget(ctx, center.x, center.y, target.rDeg, view, target.color ?? COLOR_ORANGE);
      continue;
    }
    const boundary = targetBoundaryVectors(
      { yawDeg: target.yawDeg, pitchDeg: target.pitchDeg },
      target.rDeg,
      24
    );
    let allVisible = true;
    for (let i = 0; i < boundary.length; i++) {
      const src = boundary[i];
      if (!src) {
        allVisible = false;
        break;
      }
      const projected = projectVector(src, view);
      if (!projected) {
        allVisible = false;
        break;
      }
      const dst = scratch.points[i];
      if (!dst) {
        allVisible = false;
        break;
      }
      dst.x = projected.x;
      dst.y = projected.y;
    }
    if (!allVisible) continue;

    ctx.beginPath();
    const first = scratch.points[0];
    if (!first) continue;
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i < boundary.length; i++) {
      const pt = scratch.points[i];
      if (!pt) break;
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.closePath();
    const body = target.variant === 'body';
    ctx.fillStyle = target.color ?? (body ? BODY_FILL : baseColor);
    ctx.fill();
    if (body) {
      // Trace the actual hit boundary. The matching head has its own target.
      ctx.strokeStyle = BODY_STROKE;
      ctx.lineWidth = 1;
      ctx.stroke();
      const r = angularRadiusToPx(view, target.rDeg);
      ctx.beginPath();
      ctx.moveTo(center.x - r * 0.8, center.y - r * 0.42);
      ctx.lineTo(center.x, center.y + r * 0.12);
      ctx.lineTo(center.x + r * 0.8, center.y - r * 0.42);
      ctx.stroke();
    } else {
      // High-contrast dark outline keeps targets crisp in Daylight warm highlight.
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  drawCrosshair(
    ctx,
    width / 2,
    height / 2,
    props.crosshair,
    props.hitFlash ?? 0,
    props.missFlash ?? 0
  );
}
