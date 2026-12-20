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
  id: string | number;
  yawDeg: number;
  pitchDeg: number;
  rDeg: number;
  color?: string;
  kind?: string;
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

const TARGET_COLORS: Record<string, string> = {
  red: '#EF4444',
  green: '#22C55E',
  blue: '#3B82F6',
  yellow: '#EAB308',
  purple: '#8B5CF6',
  orange: '#F97316',
  cyan: '#06B6D4',
  white: '#FFFFFF',
};

const COLORBLIND_SAFE_COLORS: Record<string, string> = {
  red: '#EF4444',
  green: '#22C55E',
  blue: '#3B82F6',
  yellow: '#EAB308',
  purple: '#A855F7',
  orange: '#F97316',
  cyan: '#06B6D4',
  white: '#FFFFFF',
};

const DEFAULT_TARGET_COLOR = '#EF4444';
const BG_COLOR = '#0E0F13';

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

function resolveTargetColor(targetColor: string, colorblindSafe: boolean): string {
  const palette = colorblindSafe ? COLORBLIND_SAFE_COLORS : TARGET_COLORS;
  const color = palette[targetColor];
  return color !== undefined ? color : DEFAULT_TARGET_COLOR;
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
  crosshair: ArenaCrosshair
): void {
  const { style, size, color } = crosshair;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1;
  if (style === 'dot' || style === 'both') {
    ctx.beginPath();
    ctx.arc(cx, cy, size, 0, Math.PI * 2);
    ctx.fill();
  }
  if (style === 'cross' || style === 'both') {
    ctx.beginPath();
    ctx.moveTo(cx - size, cy);
    ctx.lineTo(cx + size, cy);
    ctx.moveTo(cx, cy - size);
    ctx.lineTo(cx, cy + size);
    ctx.stroke();
  }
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

  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(0, 0, width, height);

  drawPitchReference(ctx, width, height, focalLength, pitchDeg);

  const baseColor = resolveTargetColor(props.targetColor, props.colorblindSafe);

  for (const target of props.targets) {
    const centerVec = anglesToUnitVec({ yawDeg: target.yawDeg, pitchDeg: target.pitchDeg });
    const center = projectVector(centerVec, view);
    if (!center) continue;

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
    ctx.fillStyle = target.color !== undefined ? target.color : baseColor;
    ctx.fill();
  }

  drawCrosshair(ctx, width / 2, height / 2, props.crosshair);
}
