import { describe, it, expect } from 'vitest';
import {
  BODY_FILL,
  BODY_STROKE,
  COLOR_GREEN,
  COLOR_ORANGE,
  COLOR_RED,
  createArenaScratch,
  renderArena,
  type ArenaRenderProps,
  type ArenaTarget,
} from '../src/render/arenaRenderer';

interface RecordedCall {
  method: string;
  args: unknown[];
}

class MockContext {
  calls: RecordedCall[] = [];
  private _fillStyle = '';
  private _strokeStyle = '';
  lineWidth = 0;
  lineCap = '';
  textAlign = '';
  textBaseline = '';
  font = '';

  set fillStyle(value: string) {
    this._fillStyle = value;
    this.record('fillStyle', value);
  }
  get fillStyle(): string {
    return this._fillStyle;
  }
  set strokeStyle(value: string) {
    this._strokeStyle = value;
    this.record('strokeStyle', value);
  }
  get strokeStyle(): string {
    return this._strokeStyle;
  }

  private record(method: string, ...args: unknown[]): void {
    this.calls.push({ method, args });
  }

  beginPath() {
    this.record('beginPath');
  }
  moveTo(x: number, y: number) {
    this.record('moveTo', x, y);
  }
  lineTo(x: number, y: number) {
    this.record('lineTo', x, y);
  }
  closePath() {
    this.record('closePath');
  }
  fill() {
    this.record('fill');
  }
  stroke() {
    this.record('stroke');
  }
  arc(x: number, y: number, radius: number, startAngle: number, endAngle: number) {
    this.record('arc', x, y, radius, startAngle, endAngle);
  }
  rect(x: number, y: number, w: number, h: number) {
    this.record('rect', x, y, w, h);
  }
  roundRect(...args: unknown[]) {
    this.record('roundRect', args);
  }
  clearRect() {
    return;
  }
  fillRect() {
    return;
  }
  setTransform() {
    return;
  }
  fillText() {
    return;
  }
  measureText() {
    return { width: 0 };
  }
  save() {
    this.record('save');
  }
  restore() {
    this.record('restore');
  }
  translate() {
    this.record('translate');
  }
  rotate() {
    this.record('rotate');
  }
}

const baseProps: ArenaRenderProps = {
  camera: { yawDeg: 0, pitchDeg: 0, hfovDeg: 103 },
  targets: [],
  crosshair: { style: 'cross', size: 2, color: '#FFFFFF' },
  targetColor: 'red',
  colorblindSafe: false,
  viewport: { cssWidth: 800, cssHeight: 600, devicePixelRatio: 1 },
};

function renderCalls(overrides: Partial<ArenaRenderProps>): MockContext {
  const ctx = new MockContext();
  const props: ArenaRenderProps = { ...baseProps, ...overrides };
  if (overrides.targets !== undefined) props.targets = overrides.targets;
  if (overrides.camera !== undefined) props.camera = overrides.camera;
  if (overrides.crosshair !== undefined) props.crosshair = overrides.crosshair;
  if (overrides.viewport !== undefined) props.viewport = overrides.viewport;
  renderArena(ctx as unknown as CanvasRenderingContext2D, props, createArenaScratch());
  return ctx;
}

function target(
  id: string | number,
  yawDeg: number,
  pitchDeg: number,
  rDeg: number,
  overrides?: Partial<ArenaTarget>
): ArenaTarget {
  return { id, yawDeg, pitchDeg, rDeg, ...overrides };
}

describe('renderArena per-mode target shapes (Section 7.6)', () => {
  it('draws a reflex decoy as an orange diamond on the hit zone', () => {
    const ctx = renderCalls({
      targets: [
        target(1, 0, 0, 1.4, {
          variant: 'decoy',
          colorHint: 'decoy',
          shape: 'diamond',
        }),
      ],
    });
    expect(
      ctx.calls.filter(c => c.method === 'fillStyle' && c.args[0] === COLOR_ORANGE)
    ).toHaveLength(1);
    expect(ctx.calls.filter(c => c.method === 'fill')).toHaveLength(1);
    // stroke count also includes pitch-reference lines + crosshair, so assert the
    // diamond's orange stroke exists rather than the total stroke count.
    expect(
      ctx.calls.filter(c => c.method === 'strokeStyle' && c.args[0] === COLOR_ORANGE)
    ).toHaveLength(1);
    expect(ctx.calls.filter(c => c.method === 'stroke').length).toBeGreaterThanOrEqual(1);

    // Only the diamond uses closePath (pitch reference + crosshair are open
    // polylines), so closePath === 1 uniquely identifies the diamond outline.
    expect(ctx.calls.filter(c => c.method === 'closePath')).toHaveLength(1);
    // Diamond corners sit on the projected hit zone: one corner on the vertical
    // midline at top and bottom, one on the horizontal midline at left/right.
    const cx = 400;
    const cy = 300;
    const pts = ctx.calls
      .filter(c => c.method === 'moveTo' || c.method === 'lineTo')
      .map(c => c.args as [number, number]);
    const onVertical = pts.filter(([x]) => Math.abs(x - cx) < 1).map(([, y]) => y);
    const onHorizontal = pts.filter(([, y]) => Math.abs(y - cy) < 1).map(([x]) => x);
    expect(onVertical.length).toBeGreaterThanOrEqual(2);
    expect(onHorizontal.length).toBeGreaterThanOrEqual(2);
    const vSpan = Math.max(...onVertical) - Math.min(...onVertical);
    const hSpan = Math.max(...onHorizontal) - Math.min(...onHorizontal);
    expect(vSpan).toBeGreaterThan(2);
    expect(hSpan).toBeGreaterThan(2);
  });

  it('draws a primary reflex target as a red disc', () => {
    const ctx = renderCalls({
      targets: [
        target(1, 0, 0, 1.4, { variant: 'standard', colorHint: 'primary', shape: 'circle' }),
      ],
    });
    expect(ctx.calls.filter(c => c.method === 'fillStyle' && c.args[0] === COLOR_RED)).toHaveLength(
      1
    );
    expect(ctx.calls.filter(c => c.method === 'fill')).toHaveLength(1);
  });

  it('applies an explicit per-target color over the variant color', () => {
    const ctx = renderCalls({
      targets: [
        target(1, 0, 0, 1.4, {
          variant: 'decoy',
          shape: 'diamond',
          color: '#00FF00',
        }),
      ],
    });
    expect(ctx.calls.filter(c => c.method === 'fillStyle' && c.args[0] === '#00FF00')).toHaveLength(
      1
    );
    expect(
      ctx.calls.filter(c => c.method === 'fillStyle' && c.args[0] === COLOR_ORANGE)
    ).toHaveLength(0);
  });

  it('falls back to the base target color for a plain target', () => {
    const ctx = renderCalls({
      targets: [target(1, 0, 0, 1.4)],
    });
    expect(ctx.calls.filter(c => c.method === 'fillStyle' && c.args[0] === COLOR_RED)).toHaveLength(
      1
    );
    expect(ctx.calls.filter(c => c.method === 'fill')).toHaveLength(1);
  });

  it('projects a head with the same 24-segment boundary as its hit disc', () => {
    const ctx = renderCalls({
      targets: [target(1, 0, 0, 0.46, { variant: 'head', shape: 'humanoid' })],
    });
    const end = ctx.calls.findIndex(c => c.method === 'closePath');
    const path = ctx.calls.slice(end - 24, end);
    expect(path.filter(c => c.method === 'lineTo')).toHaveLength(23);
    const xs = path.map(c => Number(c.args[0]));
    expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(400);
    expect(ctx.calls.filter(c => c.method === 'fill')).toHaveLength(1);
  });
  it('draws a valorant-practice body silhouette matching the body hit zone', () => {
    const bodyR = 0.46 * 2.2; // head15m radius times body multiplier
    const ctx = renderCalls({
      targets: [
        target(1, 55, -7, bodyR, { variant: 'body', colorHint: 'body', shape: 'humanoid' }),
      ],
    });
    expect(
      ctx.calls.filter(c => c.method === 'fillStyle' && c.args[0] === BODY_FILL).length
    ).toBeGreaterThanOrEqual(1);
    expect(
      ctx.calls.filter(c => c.method === 'strokeStyle' && c.args[0] === BODY_STROKE)
    ).toHaveLength(1);
    // The paired head target is drawn separately, never duplicated in the torso.
    expect(ctx.calls.filter(c => c.method === 'arc')).toHaveLength(0);
    expect(ctx.calls.filter(c => c.method === 'fill')).toHaveLength(1);
    expect(ctx.calls.filter(c => c.method === 'closePath')).toHaveLength(1);
  });
});

describe('renderArena deviation color helpers', () => {
  // Exported constants are exercised by the per-mode tests above; this block
  // guards the palette values against accidental drift from the CSS tokens.
  it('palette constants match the UI design tokens', () => {
    expect(COLOR_RED).toBe('#ff453a'); // --color-red
    expect(COLOR_ORANGE).toBe('#ff9f0a'); // --color-orange
    expect(COLOR_GREEN).toBe('#30d158'); // --color-green
    expect(BODY_FILL).toBe('rgba(235, 235, 247, 0.10)');
    expect(BODY_STROKE).toBe('rgba(235, 235, 247, 0.55)');
  });
});
