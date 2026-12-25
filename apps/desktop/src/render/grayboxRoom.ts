import {
  anglesToUnitVec,
  focalLengthPx,
  projectVector,
  type CameraView,
  type ScreenPoint,
  type Vec3,
} from '@valo-sens-lab/core';

export type ArenaThemeMode = 'daylight' | 'dark';

// World-space architectural graybox training bay (camera sits at origin looking toward +Z).
const WALL_Z = 16;
const LEDGE_Z = 14.6;
const NEAR_Z = 1.2;
const HALF_W = 18;
const FLOOR_Y = -5.4;
const LEDGE_TOP_Y = -3.6;
const CEIL_Y = 8.4;
const TILE = 1.5; // 24 tiles across back wall; L targets span ~1.1 tiles

// Pre-built offscreen matte concrete grain pattern (deterministic, static, zero flicker).
let cachedGrainPattern: CanvasPattern | null = null;
let grainAttempted = false;

function getGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (grainAttempted) return cachedGrainPattern;
  grainAttempted = true;
  if (typeof document === 'undefined' || typeof ctx.createPattern !== 'function') return null;
  try {
    const size = 128;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    if (!octx) return null;
    const img = octx.createImageData(size, size);
    const data = img.data;
    // Tiny deterministic LCG for subtle plaster/concrete micro-texture.
    let s = 0x51a7b3c9;
    for (let i = 0; i < size * size; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const n = (s >>> 24) & 255;
      const v = n > 128 ? 255 : 0;
      const a = Math.round(Math.abs(n - 128) * 0.07); // subtle matte concrete micro-texture
      const idx = i * 4;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = a;
    }
    octx.putImageData(img, 0, 0);
    cachedGrainPattern = ctx.createPattern(off, 'repeat');
  } catch {
    cachedGrainPattern = null;
  }
  return cachedGrainPattern;
}

function projectClippedQuad(
  pts: readonly [Vec3, Vec3, Vec3, Vec3],
  view: CameraView
): [ScreenPoint, ScreenPoint, ScreenPoint, ScreenPoint] | null {
  const p0 = projectVector(pts[0], view);
  const p1 = projectVector(pts[1], view);
  const p2 = projectVector(pts[2], view);
  const p3 = projectVector(pts[3], view);
  if (!p0 || !p1 || !p2 || !p3) return null;
  return [p0, p1, p2, p3];
}

function fillQuad(
  ctx: CanvasRenderingContext2D,
  quad: readonly [ScreenPoint, ScreenPoint, ScreenPoint, ScreenPoint],
  fill: string,
  stroke?: string,
  lineWidth = 1
): void {
  ctx.beginPath();
  ctx.moveTo(quad[0].x, quad[0].y);
  ctx.lineTo(quad[1].x, quad[1].y);
  ctx.lineTo(quad[2].x, quad[2].y);
  ctx.lineTo(quad[3].x, quad[3].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function strokeSegment(
  ctx: CanvasRenderingContext2D,
  a: Vec3,
  b: Vec3,
  view: CameraView,
  strokeStyle: string,
  lineWidth = 1
): void {
  const pa = projectVector(a, view);
  const pb = projectVector(b, view);
  if (!pa || !pb) return;
  ctx.beginPath();
  ctx.moveTo(pa.x, pa.y);
  ctx.lineTo(pb.x, pb.y);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawRoomTilesBackWall(
  ctx: CanvasRenderingContext2D,
  view: CameraView,
  isDaylight: boolean
): void {
  const light = isDaylight ? '#565a60' : '#181b20';
  const dark = isDaylight ? '#474a4f' : '#121519';
  const gridLine = isDaylight ? 'rgba(20, 22, 26, 0.22)' : 'rgba(90, 98, 112, 0.28)';
  const cols = Math.ceil((HALF_W * 2) / TILE);
  const rows = Math.ceil((CEIL_Y - LEDGE_TOP_Y) / TILE);

  for (let r = 0; r < rows; r++) {
    const y0 = LEDGE_TOP_Y + r * TILE;
    const y1 = Math.min(CEIL_Y, y0 + TILE);
    for (let c = 0; c < cols; c++) {
      const x0 = -HALF_W + c * TILE;
      const x1 = Math.min(HALF_W, x0 + TILE);
      const q = projectClippedQuad(
        [
          { x: x0, y: y0, z: WALL_Z },
          { x: x1, y: y0, z: WALL_Z },
          { x: x1, y: y1, z: WALL_Z },
          { x: x0, y: y1, z: WALL_Z },
        ],
        view
      );
      if (!q) continue;
      fillQuad(ctx, q, (r + c) % 2 === 0 ? light : dark, gridLine, 0.75);
    }
  }

  // Subtle architectural panel seam divisions every 4 tiles (6m bays).
  const seam = isDaylight ? 'rgba(18, 20, 24, 0.36)' : 'rgba(116, 128, 148, 0.32)';
  for (let x = -HALF_W; x <= HALF_W; x += TILE * 4) {
    strokeSegment(
      ctx,
      { x, y: LEDGE_TOP_Y, z: WALL_Z },
      { x, y: CEIL_Y, z: WALL_Z },
      view,
      seam,
      1
    );
  }
}

function drawRoomLedge(ctx: CanvasRenderingContext2D, view: CameraView, isDaylight: boolean): void {
  const topA = isDaylight ? '#7c7e80' : '#23272e';
  const topB = isDaylight ? '#6e7073' : '#1b1f25';
  const frontA = isDaylight ? '#595b60' : '#181b20';
  const frontB = isDaylight ? '#4c4e53' : '#121519';
  const gridLine = isDaylight ? 'rgba(20, 22, 26, 0.24)' : 'rgba(92, 100, 114, 0.28)';
  const cols = Math.ceil((HALF_W * 2) / TILE);

  for (let c = 0; c < cols; c++) {
    const x0 = -HALF_W + c * TILE;
    const x1 = Math.min(HALF_W, x0 + TILE);
    const topQ = projectClippedQuad(
      [
        { x: x0, y: LEDGE_TOP_Y, z: LEDGE_Z },
        { x: x1, y: LEDGE_TOP_Y, z: LEDGE_Z },
        { x: x1, y: LEDGE_TOP_Y, z: WALL_Z },
        { x: x0, y: LEDGE_TOP_Y, z: WALL_Z },
      ],
      view
    );
    if (topQ) {
      fillQuad(ctx, topQ, c % 2 === 0 ? topA : topB, gridLine, 0.75);
    }
    const frontQ = projectClippedQuad(
      [
        { x: x0, y: FLOOR_Y, z: LEDGE_Z },
        { x: x1, y: FLOOR_Y, z: LEDGE_Z },
        { x: x1, y: LEDGE_TOP_Y, z: LEDGE_Z },
        { x: x0, y: LEDGE_TOP_Y, z: LEDGE_Z },
      ],
      view
    );
    if (frontQ) {
      fillQuad(ctx, frontQ, c % 2 === 0 ? frontA : frontB, gridLine, 0.75);
    }
  }
  // Highlight lip along ledge edge.
  strokeSegment(
    ctx,
    { x: -HALF_W, y: LEDGE_TOP_Y, z: LEDGE_Z },
    { x: HALF_W, y: LEDGE_TOP_Y, z: LEDGE_Z },
    view,
    isDaylight ? 'rgba(235, 230, 218, 0.35)' : 'rgba(130, 142, 162, 0.32)',
    1.1
  );
}

function drawRoomFloor(ctx: CanvasRenderingContext2D, view: CameraView, isDaylight: boolean): void {
  const cols = Math.ceil((HALF_W * 2) / TILE);
  const rows = Math.ceil((LEDGE_Z - NEAR_Z) / TILE);
  const gridLine = isDaylight ? 'rgba(26, 28, 34, 0.2)' : 'rgba(104, 114, 130, 0.34)';

  for (let r = 0; r < rows; r++) {
    const z0 = NEAR_Z + r * TILE;
    const z1 = Math.min(LEDGE_Z, z0 + TILE);
    // Warm sunlight band hits the rear half of the floor in Daylight mode.
    const inSunBand = isDaylight && z0 >= 6.5 && z0 <= 13.5;
    for (let c = 0; c < cols; c++) {
      const x0 = -HALF_W + c * TILE;
      const x1 = Math.min(HALF_W, x0 + TILE);
      const isLightTile = (r + c) % 2 === 0;
      let fill: string;
      if (isDaylight) {
        fill = inSunBand
          ? isLightTile
            ? '#aba69b'
            : '#9c978c'
          : isLightTile
            ? '#70747a'
            : '#63676d';
      } else {
        fill = isLightTile ? '#21252b' : '#1a1d23';
      }
      const q = projectClippedQuad(
        [
          { x: x0, y: FLOOR_Y, z: z0 },
          { x: x1, y: FLOOR_Y, z: z0 },
          { x: x1, y: FLOOR_Y, z: z1 },
          { x: x0, y: FLOOR_Y, z: z1 },
        ],
        view
      );
      if (q) {
        fillQuad(ctx, q, fill, gridLine, 0.75);
      }
    }
  }
}

function drawRoomSideWalls(
  ctx: CanvasRenderingContext2D,
  view: CameraView,
  isDaylight: boolean
): void {
  const rows = Math.ceil((CEIL_Y - FLOOR_Y) / TILE);
  const depthSteps = Math.ceil((WALL_Z - NEAR_Z) / TILE);
  const gridLine = isDaylight ? 'rgba(20, 22, 26, 0.2)' : 'rgba(90, 98, 112, 0.26)';

  for (const side of [-1, 1] as const) {
    const x = side * HALF_W;
    // Left wall catches warm sunlight; right wall stays cool-shaded.
    const light = isDaylight ? (side < 0 ? '#85827a' : '#505358') : '#171a20';
    const dark = isDaylight ? (side < 0 ? '#76736c' : '#43464b') : '#121519';
    for (let r = 0; r < rows; r++) {
      const y0 = FLOOR_Y + r * TILE;
      const y1 = Math.min(CEIL_Y, y0 + TILE);
      for (let d = 0; d < depthSteps; d++) {
        const z0 = NEAR_Z + d * TILE;
        const z1 = Math.min(WALL_Z, z0 + TILE);
        const q = projectClippedQuad(
          [
            { x, y: y0, z: z0 },
            { x, y: y0, z: z1 },
            { x, y: y1, z: z1 },
            { x, y: y1, z: z0 },
          ],
          view
        );
        if (q) {
          fillQuad(ctx, q, (r + d) % 2 === 0 ? light : dark, gridLine, 0.75);
        }
      }
    }
  }
}

function drawRoomCeiling(
  ctx: CanvasRenderingContext2D,
  view: CameraView,
  isDaylight: boolean
): void {
  const cols = Math.ceil((HALF_W * 2) / TILE);
  const rows = Math.ceil((WALL_Z - 6.5) / TILE);
  const gridLine = isDaylight ? 'rgba(24, 26, 30, 0.2)' : 'rgba(84, 92, 108, 0.22)';
  const light = isDaylight ? '#62656a' : '#14171c';
  const dark = isDaylight ? '#55585d' : '#101217';

  for (let r = 0; r < rows; r++) {
    const z0 = 6.5 + r * TILE;
    const z1 = Math.min(WALL_Z, z0 + TILE);
    for (let c = 0; c < cols; c++) {
      const x0 = -HALF_W + c * TILE;
      const x1 = Math.min(HALF_W, x0 + TILE);
      const q = projectClippedQuad(
        [
          { x: x0, y: CEIL_Y, z: z0 },
          { x: x1, y: CEIL_Y, z: z0 },
          { x: x1, y: CEIL_Y, z: z1 },
          { x: x0, y: CEIL_Y, z: z1 },
        ],
        view
      );
      if (q) {
        fillQuad(ctx, q, (r + c) % 2 === 0 ? light : dark, gridLine, 0.7);
      }
    }
  }
}

function drawCornerAOAndTexture(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  view: CameraView,
  isDaylight: boolean
): void {
  if (typeof ctx.createLinearGradient === 'function') {
    const topLeft = projectVector({ x: -HALF_W, y: CEIL_Y, z: WALL_Z }, view);
    const botLeft = projectVector({ x: -HALF_W, y: LEDGE_TOP_Y, z: WALL_Z }, view);
    const topRight = projectVector({ x: HALF_W, y: CEIL_Y, z: WALL_Z }, view);
    const botRight = projectVector({ x: HALF_W, y: LEDGE_TOP_Y, z: WALL_Z }, view);

    // Subtle ceiling-wall ambient occlusion.
    if (topLeft && botLeft && topRight && botRight) {
      const yTop = Math.max(0, Math.min(topLeft.y, topRight.y));
      const yMid = yTop + Math.max(24, height * 0.14);
      const ceilAO = ctx.createLinearGradient(0, yTop, 0, yMid);
      ceilAO.addColorStop(0, isDaylight ? 'rgba(12, 14, 18, 0.42)' : 'rgba(0, 0, 0, 0.62)');
      ceilAO.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = ceilAO;
      ctx.fillRect(0, yTop, width, yMid - yTop);

      // Floor-to-ledge base ambient occlusion.
      const yBase = Math.max(botLeft.y, botRight.y);
      const floorAO = ctx.createLinearGradient(0, yBase - 34, 0, yBase);
      floorAO.addColorStop(0, 'rgba(0, 0, 0, 0)');
      floorAO.addColorStop(1, isDaylight ? 'rgba(14, 16, 20, 0.34)' : 'rgba(0, 0, 0, 0.55)');
      ctx.fillStyle = floorAO;
      ctx.fillRect(0, Math.max(0, yBase - 34), width, 34);
    }

    // Soft warm key light wash from upper left/skylight in Daylight mode.
    if (isDaylight && typeof ctx.createRadialGradient === 'function') {
      const radius = Math.hypot(width, height) * 0.86;
      const sun = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
      sun.addColorStop(0, 'rgba(255, 228, 180, 0.20)');
      sun.addColorStop(0.35, 'rgba(245, 210, 158, 0.08)');
      sun.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // Static matte concrete grain overlay across room surfaces.
  const pattern = getGrainPattern(ctx);
  if (pattern) {
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
  }
}

export function drawGrayboxRoom(
  ctx: CanvasRenderingContext2D,
  view: CameraView,
  arenaTheme: ArenaThemeMode
): void {
  const { width, height } = view;
  const isDaylight = arenaTheme === 'daylight';

  // Open skylight backdrop (Daylight) or deep charcoal void (Dark).
  if (isDaylight && typeof ctx.createLinearGradient === 'function') {
    const sky = ctx.createLinearGradient(0, 0, 0, height * 0.45);
    sky.addColorStop(0, '#6a8ba8');
    sky.addColorStop(0.6, '#48596b');
    sky.addColorStop(1, '#2b2d31');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.fillStyle = isDaylight ? '#2B2D31' : '#09090B';
    ctx.fillRect(0, 0, width, height);
  }

  // Only execute heavy 3D quad projection when the canvas supports real rendering.
  if (typeof ctx.createLinearGradient !== 'function') {
    return;
  }

  drawRoomTilesBackWall(ctx, view, isDaylight);
  drawRoomSideWalls(ctx, view, isDaylight);
  drawRoomLedge(ctx, view, isDaylight);
  drawRoomFloor(ctx, view, isDaylight);
  drawRoomCeiling(ctx, view, isDaylight);
  drawCornerAOAndTexture(ctx, width, height, view, isDaylight);
}

export function drawTargetFloorShadow(
  ctx: CanvasRenderingContext2D,
  targetYawDeg: number,
  targetPitchDeg: number,
  targetRDeg: number,
  view: CameraView,
  isDaylight: boolean
): void {
  if (typeof ctx.ellipse !== 'function') return;
  const dir = anglesToUnitVec({ yawDeg: targetYawDeg, pitchDeg: targetPitchDeg });
  if (dir.z <= 0.15) return;
  // Project orb straight down onto the floor plane at the back-wall depth band.
  const zFloor = Math.min(LEDGE_Z - 0.6, Math.max(NEAR_Z + 1.0, (dir.z / 1) * (WALL_Z - 2.4)));
  const xFloor = (dir.x / dir.z) * zFloor;
  if (Math.abs(xFloor) > HALF_W - 0.5) return;

  const pt = projectVector({ x: xFloor, y: FLOOR_Y + 0.02, z: zFloor }, view);
  if (!pt || pt.y < 0 || pt.y > view.height) return;

  const f = focalLengthPx(view.width, view.hfovDeg);
  const rx = Math.max(6, Math.min(48, f * Math.tan((targetRDeg * Math.PI) / 180) * 0.95));
  const ry = Math.max(2.5, rx * 0.28);

  ctx.save?.();
  ctx.beginPath();
  ctx.ellipse(pt.x, pt.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = isDaylight ? 'rgba(20, 22, 26, 0.34)' : 'rgba(0, 0, 0, 0.52)';
  ctx.fill();
  ctx.restore?.();
}

export function fillShadedSphere(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rPx: number,
  baseColor: string
): void {
  if (typeof ctx.createRadialGradient === 'function' && rPx >= 2) {
    // Key light enters from upper-left/skylight, creating crisp 3D volume like Aimlabs spheres.
    const grad = ctx.createRadialGradient(
      cx - rPx * 0.34,
      cy - rPx * 0.36,
      rPx * 0.08,
      cx,
      cy,
      rPx * 1.04
    );
    grad.addColorStop(0, baseColor);
    grad.addColorStop(0.68, baseColor);
    grad.addColorStop(1, '#101216');
    ctx.fillStyle = grad;
    ctx.fill();

    // Soft satin top-left specular highlight overlay.
    const spec = ctx.createRadialGradient(
      cx - rPx * 0.32,
      cy - rPx * 0.34,
      0,
      cx - rPx * 0.28,
      cy - rPx * 0.3,
      rPx * 0.62
    );
    spec.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    spec.addColorStop(0.55, 'rgba(255, 255, 255, 0.08)');
    spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = spec;
    ctx.fill();
  } else {
    ctx.fillStyle = baseColor;
    ctx.fill();
  }
}
