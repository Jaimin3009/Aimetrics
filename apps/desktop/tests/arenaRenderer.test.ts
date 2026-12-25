import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { render, screen } from '@testing-library/react';
import {
  createArenaScratch,
  renderArena,
  syncCanvasDpr,
  type ArenaRenderProps,
  type ArenaTarget,
} from '../src/render/arenaRenderer';
import { ArenaHud, shouldUpdateHud } from '../src/components/arena/ArenaHud';

interface RecordedCall {
  method: string;
  args: unknown[];
}

class MockContext {
  calls: RecordedCall[] = [];
  private _fillStyle = '';
  private _strokeStyle = '';
  lineWidth = 0;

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
  clearRect(_x: number, _y: number, _w: number, _h: number) {
    this.record('clearRect', _x, _y, _w, _h);
  }
  fillRect(_x: number, _y: number, _w: number, _h: number) {
    this.record('fillRect', _x, _y, _w, _h);
  }
  setTransform(_a: number, _b: number, _c: number, _d: number, _e: number, _f: number) {
    this.record('setTransform', _a, _b, _c, _d, _e, _f);
  }
}

function createMockCanvas(): { canvas: HTMLCanvasElement; ctx: MockContext } {
  const ctx = new MockContext();
  const canvas = {
    width: 0,
    height: 0,
    style: { width: '', height: '' },
    getContext: () => ctx,
  } as unknown as HTMLCanvasElement;
  return { canvas, ctx };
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
  renderArena(ctx, props, createArenaScratch());
  return ctx;
}

function target(
  id: string | number,
  yawDeg: number,
  pitchDeg: number,
  rDeg: number,
  color?: string
): ArenaTarget {
  return { id, yawDeg, pitchDeg, rDeg, color };
}

describe('syncCanvasDpr', () => {
  it('dpr 1: backing store equals css size, css size kept, transform identity', () => {
    const { canvas, ctx } = createMockCanvas();
    syncCanvasDpr(canvas, 800, 600, 1);
    expect(canvas.width).toBe(800);
    expect(canvas.height).toBe(600);
    expect(canvas.style.width).toBe('800px');
    expect(canvas.style.height).toBe('600px');
    expect(ctx.calls.find(c => c.method === 'setTransform')?.args).toEqual([1, 0, 0, 1, 0, 0]);
  });

  it('dpr 1.5: backing store is css size times dpr, css size unchanged', () => {
    const { canvas, ctx } = createMockCanvas();
    syncCanvasDpr(canvas, 800, 600, 1.5);
    expect(canvas.width).toBe(1200);
    expect(canvas.height).toBe(900);
    expect(canvas.style.width).toBe('800px');
    expect(canvas.style.height).toBe('600px');
    expect(ctx.calls.find(c => c.method === 'setTransform')?.args).toEqual([1.5, 0, 0, 1.5, 0, 0]);
  });

  it('dpr 2: backing store doubles, css size unchanged', () => {
    const { canvas, ctx } = createMockCanvas();
    syncCanvasDpr(canvas, 800, 600, 2);
    expect(canvas.width).toBe(1600);
    expect(canvas.height).toBe(1200);
    expect(canvas.style.width).toBe('800px');
    expect(canvas.style.height).toBe('600px');
    expect(ctx.calls.find(c => c.method === 'setTransform')?.args).toEqual([2, 0, 0, 2, 0, 0]);
  });
});

describe('renderArena projection invariance under DPR', () => {
  it('produces identical draw calls for dpr 1 and dpr 2 with the same css size', () => {
    const t = target(1, 0, 0, 1.4);
    const ctx1 = renderCalls({
      targets: [t],
      viewport: { cssWidth: 800, cssHeight: 600, devicePixelRatio: 1 },
    });
    const ctx2 = renderCalls({
      targets: [t],
      viewport: { cssWidth: 800, cssHeight: 600, devicePixelRatio: 2 },
    });
    expect(ctx1.calls).toEqual(ctx2.calls);
  });
});

describe('renderArena target visibility', () => {
  it('fills a target in front of the camera with the target color', () => {
    const ctx = renderCalls({
      targets: [target(1, 0, 0, 1.4)],
      crosshair: { style: 'cross', size: 2, color: '#FFFFFF' },
    });
    const fillStyleCalls = ctx.calls.filter(
      c => c.method === 'fillStyle' && c.args[0] === '#ff453a'
    );
    expect(fillStyleCalls).toHaveLength(1);
    expect(ctx.calls.filter(c => c.method === 'fill')).toHaveLength(1);
  });

  it('skips a target behind the camera', () => {
    const ctx = renderCalls({
      targets: [target(2, 180, 0, 1.4)],
      crosshair: { style: 'dot', size: 2, color: '#FFFFFF' },
    });
    expect(ctx.calls.filter(c => c.method === 'fillStyle' && c.args[0] === '#ff453a')).toHaveLength(
      0
    );
    // Only the crosshair dot outline + dot fill are drawn (no target fill).
    expect(ctx.calls.filter(c => c.method === 'fill')).toHaveLength(2);
  });

  it('draws only visible targets when one is behind the camera', () => {
    const ctx = renderCalls({
      targets: [target(1, 0, 0, 1.4), target(2, 180, 0, 1.4)],
      crosshair: { style: 'cross', size: 2, color: '#FFFFFF' },
    });
    expect(ctx.calls.filter(c => c.method === 'fillStyle' && c.args[0] === '#ff453a')).toHaveLength(
      1
    );
    expect(ctx.calls.filter(c => c.method === 'fill')).toHaveLength(1);
  });

  it('supports per-target color override', () => {
    const ctx = renderCalls({
      targets: [target(1, 0, 0, 1.4, '#00FF00')],
      crosshair: { style: 'cross', size: 2, color: '#FFFFFF' },
    });
    expect(ctx.calls.filter(c => c.method === 'fillStyle' && c.args[0] === '#00FF00')).toHaveLength(
      1
    );
  });

  it('uses the colorblind-safe palette when enabled', () => {
    const ctx = renderCalls({
      targets: [target(1, 0, 0, 1.4)],
      targetColor: 'purple',
      colorblindSafe: true,
      crosshair: { style: 'cross', size: 2, color: '#FFFFFF' },
    });
    expect(ctx.calls.filter(c => c.method === 'fillStyle' && c.args[0] === '#bf5af2')).toHaveLength(
      1
    );
  });

  it('projects boundary points into the preallocated scratch array', () => {
    const ctx = renderCalls({
      targets: [target(1, 5, -3, 1.4)],
      crosshair: { style: 'cross', size: 2, color: '#FFFFFF' },
    });
    expect(ctx.calls.filter(c => c.method === 'fillStyle' && c.args[0] === '#ff453a')).toHaveLength(
      1
    );
    expect(ctx.calls.filter(c => c.method === 'fill')).toHaveLength(1);
  });

  it('draws a low-contrast horizon line at screen center when pitch is 0', () => {
    const ctx = renderCalls({
      targets: [],
      crosshair: { style: 'cross', size: 2, color: '#FFFFFF' },
    });
    expect(ctx.calls.some(c => c.method === 'moveTo' && c.args[0] === 0 && c.args[1] === 300)).toBe(
      true
    );
    expect(
      ctx.calls.some(c => c.method === 'lineTo' && c.args[0] === 800 && c.args[1] === 300)
    ).toBe(true);
  });
});

describe('renderArena crosshair', () => {
  const cx = 400;
  const cy = 300;

  it('dot draws an outlined arc at the canvas center only', () => {
    const ctx = renderCalls({
      targets: [],
      crosshair: { style: 'dot', size: 4, color: '#FFFFFF' },
    });
    const arcs = ctx.calls.filter(c => c.method === 'arc');
    expect(arcs).toHaveLength(2);
    expect(arcs[0]!.args).toEqual([cx, cy, 5.25, 0, 2 * Math.PI]);
    expect(arcs[1]!.args).toEqual([cx, cy, 4, 0, 2 * Math.PI]);
    expect(ctx.calls.filter(c => c.method === 'fill')).toHaveLength(2);
  });

  it('cross draws four outlined arms through the canvas center only', () => {
    const ctx = renderCalls({
      targets: [],
      crosshair: { style: 'cross', size: 6, color: '#FFFFFF' },
    });
    const arm = Math.max(4, 6 * 2.2);
    const lineToArgs = ctx.calls.filter(c => c.method === 'lineTo').map(c => c.args);
    const moveToArgs = ctx.calls.filter(c => c.method === 'moveTo').map(c => c.args);
    expect(lineToArgs).toContainEqual([cx + arm, cy]);
    expect(lineToArgs).toContainEqual([cx, cy + arm]);
    expect(moveToArgs).toContainEqual([cx - arm, cy]);
    expect(moveToArgs).toContainEqual([cx, cy - arm]);
    expect(ctx.calls.filter(c => c.method === 'arc')).toHaveLength(0);
    expect(ctx.calls.filter(c => c.method === 'fill')).toHaveLength(0);
    expect(ctx.calls.filter(c => c.method === 'stroke').length).toBeGreaterThanOrEqual(2);
  });

  it('both draws an outlined dot and cross at the canvas center', () => {
    const ctx = renderCalls({
      targets: [],
      crosshair: { style: 'both', size: 2, color: '#FFFFFF' },
    });
    const arm = Math.max(4, 2 * 2.2);
    const arcs = ctx.calls.filter(c => c.method === 'arc');
    expect(arcs).toHaveLength(2);
    const bothLineToArgs = ctx.calls.filter(c => c.method === 'lineTo').map(c => c.args);
    expect(bothLineToArgs).toContainEqual([cx + arm, cy]);
    expect(bothLineToArgs).toContainEqual([cx, cy + arm]);
    const bothMoveToArgs = ctx.calls.filter(c => c.method === 'moveTo').map(c => c.args);
    expect(bothMoveToArgs).toContainEqual([cx - arm, cy]);
    expect(bothMoveToArgs).toContainEqual([cx, cy - arm]);
    expect(ctx.calls.filter(c => c.method === 'fill')).toHaveLength(2);
    expect(ctx.calls.filter(c => c.method === 'stroke').length).toBeGreaterThanOrEqual(2);
    expect(arcs[1]!.args.slice(0, 2)).toEqual([cx, cy]);
  });

  it('draws a hit pop ring when hitFlash is active', () => {
    const ctx = renderCalls({
      targets: [],
      crosshair: { style: 'dot', size: 2, color: '#FFFFFF' },
      hitFlash: 0.8,
    });
    expect(ctx.calls.filter(c => c.method === 'arc')).toHaveLength(3);
  });
});

describe('shouldUpdateHud', () => {
  it('throttles at the default 100ms interval', () => {
    expect(shouldUpdateHud(0, 50)).toBe(false);
    expect(shouldUpdateHud(0, 100)).toBe(true);
    expect(shouldUpdateHud(0, 99)).toBe(false);
    expect(shouldUpdateHud(100, 200)).toBe(true);
    expect(shouldUpdateHud(500, 500)).toBe(false);
  });

  it('supports a custom min interval', () => {
    expect(shouldUpdateHud(0, 250, 250)).toBe(true);
    expect(shouldUpdateHud(0, 249, 250)).toBe(false);
  });
});

describe('ArenaHud', () => {
  it('renders timer, score, accuracy, hits, and misses when visible', () => {
    render(
      createElement(ArenaHud, {
        visible: true,
        remainingMs: 30000,
        score: 120,
        accuracy: 83.33,
        hits: 8,
        misses: 2,
      })
    );
    expect(screen.getByTestId('arena-hud')).toBeInTheDocument();
    expect(screen.getByTestId('hud-timer')).toHaveTextContent('00:30');
    expect(screen.getByTestId('hud-score')).toHaveTextContent('120');
    expect(screen.getByTestId('hud-accuracy')).toHaveTextContent('83.3%');
    expect(screen.getByTestId('hud-hits')).toHaveTextContent('8');
    expect(screen.getByTestId('hud-misses')).toHaveTextContent('2');
  });

  it('renders nothing when hidden', () => {
    render(
      createElement(ArenaHud, {
        visible: false,
        remainingMs: 30000,
        score: 0,
        accuracy: 0,
        hits: 0,
        misses: 0,
      })
    );
    expect(screen.queryByTestId('arena-hud')).toBeNull();
  });
});
