import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { createElement } from 'react';
import {
  createPointerLockShell,
  measureRefreshRate,
  type EngineInputEvent,
  type PointerLockShell,
} from '../src/input/pointerLockShell';
import { InputStatusBanner, PauseOverlay } from '../src/components/arena/InputStatusOverlays';

type LockElement = HTMLElement & {
  requestPointerLock: (options?: PointerLockOptions) => void | Promise<void>;
};

function makeElement(impl?: (options?: PointerLockOptions) => void | Promise<void>): LockElement {
  const element = document.createElement('div') as LockElement;
  element.requestPointerLock = impl ?? (() => Promise.resolve());
  return element;
}

function pointerMove(timeStamp: number, movementX: number, movementY: number): PointerEvent {
  const event = new PointerEvent('pointermove', { movementX, movementY, bubbles: true });
  Object.defineProperty(event, 'timeStamp', { value: timeStamp, configurable: true });
  return event;
}

function pointerMoveWithCoalesced(events: { t: number; dx: number; dy: number }[]): PointerEvent {
  const inner = events.map(({ t, dx, dy }) => {
    const e = new PointerEvent('pointermove', { movementX: dx, movementY: dy, bubbles: true });
    Object.defineProperty(e, 'timeStamp', { value: t, configurable: true });
    return e;
  });
  const outer = new PointerEvent('pointermove', { bubbles: true });
  Object.defineProperty(outer, 'timeStamp', {
    value: events[events.length - 1].t,
    configurable: true,
  });
  outer.getCoalescedEvents = () => inner;
  return outer;
}

function pointerMoveWithoutCoalesced(
  timeStamp: number,
  movementX: number,
  movementY: number
): PointerEvent {
  const event = pointerMove(timeStamp, movementX, movementY);
  Object.defineProperty(event, 'getCoalescedEvents', { value: undefined, configurable: true });
  return event;
}

function pointerDown(timeStamp: number, button: number): PointerEvent {
  const event = new PointerEvent('pointerdown', { button, bubbles: true });
  Object.defineProperty(event, 'timeStamp', { value: timeStamp, configurable: true });
  return event;
}

function downCalls(events: EngineInputEvent[]): Extract<EngineInputEvent, { type: 'down' }>[] {
  return events.filter((e): e is Extract<EngineInputEvent, { type: 'down' }> => e.type === 'down');
}

function moveCalls(events: EngineInputEvent[]): Extract<EngineInputEvent, { type: 'move' }>[] {
  return events.filter((e): e is Extract<EngineInputEvent, { type: 'move' }> => e.type === 'move');
}

describe('createPointerLockShell', () => {
  let element: LockElement;
  let shell: PointerLockShell;
  const onInput = vi.fn<(event: EngineInputEvent) => void>();
  const onPause = vi.fn<(reason: string) => void>();

  beforeEach(() => {
    document.pointerLockElement = null;
    Object.defineProperty(document, 'hidden', {
      value: false,
      configurable: true,
      writable: true,
    });
    onInput.mockClear();
    onPause.mockClear();
    element = makeElement();
    shell = createPointerLockShell({ element, onInput, onPause });
  });

  afterEach(() => {
    shell?.dispose();
    Object.defineProperty(document, 'hidden', {
      value: false,
      configurable: true,
      writable: true,
    });
  });

  describe('requestLock', () => {
    it('succeeds with unadjustedMovement -> inputMode unadjusted, no fallback', async () => {
      await shell.requestLock();
      expect(shell.inputMode).toBe('unadjusted');
      expect(shell.adjustedFallback).toBe(false);
      expect(shell.locked).toBe(true);
    });

    it('supports synchronous/void requestPointerLock implementations', async () => {
      element.requestPointerLock = () => undefined;
      await shell.requestLock();
      expect(shell.inputMode).toBe('unadjusted');
      expect(shell.adjustedFallback).toBe(false);
      expect(shell.locked).toBe(true);
    });

    it('falls back to adjusted when unadjustedMovement rejects', async () => {
      const calls: PointerLockOptions[] = [];
      element.requestPointerLock = options => {
        calls.push(options);
        if (options?.unadjustedMovement) return Promise.reject(new Error('not supported'));
        return undefined;
      };
      await shell.requestLock();
      expect(calls).toEqual([{ unadjustedMovement: true }, undefined]);
      expect(shell.inputMode).toBe('adjusted');
      expect(shell.adjustedFallback).toBe(true);
      expect(shell.locked).toBe(true);
    });

    it('pauses and blocks input on pointerlockchange to null', async () => {
      await shell.requestLock();
      document.pointerLockElement = null;
      document.dispatchEvent(new Event('pointerlockchange'));
      expect(shell.paused).toBe(true);
      expect(shell.locked).toBe(false);
      expect(onPause).toHaveBeenCalledWith('pointer-lock lost');

      element.dispatchEvent(pointerMove(100, 5, 0));
      element.dispatchEvent(pointerDown(100, 0));
      expect(onInput).not.toHaveBeenCalled();
    });

    it('resumes after lock loss and accepts input again', async () => {
      await shell.requestLock();
      document.pointerLockElement = null;
      document.dispatchEvent(new Event('pointerlockchange'));
      expect(shell.paused).toBe(true);

      await shell.resume(2000);
      expect(shell.paused).toBe(false);
      expect(shell.locked).toBe(true);

      element.dispatchEvent(pointerMoveWithCoalesced([{ t: 3000, dx: 1, dy: 2 }]));
      expect(moveCalls(onInput.mock.calls.map(([e]) => e))).toEqual([
        { type: 'move', t: 3000, dx: 1, dy: 2 },
      ]);
    });

    it('pauses on window blur and on visibilitychange when hidden', async () => {
      await shell.requestLock();

      window.dispatchEvent(new Event('blur'));
      expect(shell.paused).toBe(true);
      expect(onPause).toHaveBeenCalledWith('window blur');
      element.dispatchEvent(pointerMove(100, 5, 0));
      expect(onInput).not.toHaveBeenCalled();

      await shell.resume(2000);
      expect(shell.paused).toBe(false);

      Object.defineProperty(document, 'hidden', {
        value: true,
        configurable: true,
        writable: true,
      });
      document.dispatchEvent(new Event('visibilitychange'));
      expect(shell.paused).toBe(true);
      expect(onPause).toHaveBeenCalledWith('visibility hidden');

      await shell.resume(3000);
      expect(shell.paused).toBe(false);
      Object.defineProperty(document, 'hidden', {
        value: false,
        configurable: true,
        writable: true,
      });
      document.dispatchEvent(new Event('visibilitychange'));
      expect(shell.paused).toBe(false);
    });

    it('pauses on pointerlockerror', async () => {
      await shell.requestLock();
      document.dispatchEvent(new Event('pointerlockerror'));
      expect(shell.paused).toBe(true);
      expect(onPause).toHaveBeenCalledWith('pointer-lock error');
    });
  });

  describe('pointermove', () => {
    beforeEach(async () => {
      await shell.requestLock();
    });

    it('emits every coalesced move event in order', () => {
      element.dispatchEvent(
        pointerMoveWithCoalesced([
          { t: 100, dx: 1, dy: 0 },
          { t: 101, dx: 2, dy: 0 },
          { t: 102, dx: 3, dy: 5 },
        ])
      );
      expect(moveCalls(onInput.mock.calls.map(([e]) => e))).toEqual([
        { type: 'move', t: 100, dx: 1, dy: 0 },
        { type: 'move', t: 101, dx: 2, dy: 0 },
        { type: 'move', t: 102, dx: 3, dy: 5 },
      ]);
      expect(shell.diagnostics.eventRateHz).toBe(3);
      expect(shell.diagnostics.countsPerSec).toBe(1);
    });

    it('falls back to the event itself when getCoalescedEvents is missing', () => {
      element.dispatchEvent(pointerMoveWithoutCoalesced(200, 5, -3));
      expect(moveCalls(onInput.mock.calls.map(([e]) => e))).toEqual([
        { type: 'move', t: 200, dx: 5, dy: -3 },
      ]);
    });
  });

  describe('pointerdown', () => {
    beforeEach(async () => {
      await shell.requestLock();
    });

    it('emits a down event for the left button only', () => {
      element.dispatchEvent(pointerDown(500, 0));
      element.dispatchEvent(pointerDown(600, 1));
      element.dispatchEvent(pointerDown(700, 2));
      expect(downCalls(onInput.mock.calls.map(([e]) => e))).toEqual([
        { type: 'down', t: 500, button: 0 },
      ]);
    });

    it('ignores clicks within 150 ms after resume (accidental click guard)', async () => {
      await shell.resume(1000);
      element.dispatchEvent(pointerDown(1050, 0));
      element.dispatchEvent(pointerDown(1100, 0));
      element.dispatchEvent(pointerDown(1150, 0));
      expect(downCalls(onInput.mock.calls.map(([e]) => e))).toEqual([
        { type: 'down', t: 1150, button: 0 },
      ]);
    });

    it('accepts clicks at or after 150 ms after resume', async () => {
      await shell.resume(1000);
      element.dispatchEvent(pointerDown(1150, 0));
      expect(downCalls(onInput.mock.calls.map(([e]) => e))).toEqual([
        { type: 'down', t: 1150, button: 0 },
      ]);
    });

    it('clears paused when requestLock succeeds after blur pause so clicks register', async () => {
      await shell.requestLock();
      window.dispatchEvent(new Event('blur'));
      expect(shell.paused).toBe(true);
      await shell.requestLock();
      expect(shell.paused).toBe(false);
      element.dispatchEvent(pointerDown(2000, 0));
      expect(downCalls(onInput.mock.calls.map(([e]) => e))).toEqual([
        { type: 'down', t: 2000, button: 0 },
      ]);
    });

    it('does not permanently drop clicks if resumedAtMs exceeds event.timeStamp', async () => {
      await shell.resume(5000);
      element.dispatchEvent(pointerDown(100, 0));
      expect(downCalls(onInput.mock.calls.map(([e]) => e))).toEqual([
        { type: 'down', t: 100, button: 0 },
      ]);
    });

    it('emits a single down event even when captured on document and element', async () => {
      await shell.requestLock();
      const evt = pointerDown(2500, 0);
      element.dispatchEvent(evt);
      expect(downCalls(onInput.mock.calls.map(([e]) => e))).toEqual([
        { type: 'down', t: 2500, button: 0 },
      ]);
    });

    it('syncs movementX/movementY on pointerdown before emitting the shot', async () => {
      await shell.requestLock();
      const evt = new Event('pointerdown', { bubbles: true }) as PointerEvent;
      Object.defineProperty(evt, 'timeStamp', { value: 3000 });
      Object.defineProperty(evt, 'button', { value: 0 });
      Object.defineProperty(evt, 'movementX', { value: 12 });
      Object.defineProperty(evt, 'movementY', { value: -4 });
      element.dispatchEvent(evt);
      expect(onInput.mock.calls.map(([e]) => e)).toEqual([
        { type: 'move', t: 3000, dx: 12, dy: -4 },
        { type: 'down', t: 3000, button: 0 },
      ]);
    });
  });

  describe('exitLock and dispose', () => {
    it('exitLock releases the lock state', async () => {
      await shell.requestLock();
      expect(shell.locked).toBe(true);
      shell.exitLock();
      expect(shell.locked).toBe(false);
      expect(shell.paused).toBe(false);
    });

    it('dispose removes listeners and stops forwarding input', async () => {
      await shell.requestLock();
      shell.dispose();
      element.dispatchEvent(pointerMove(100, 5, 0));
      expect(onInput).not.toHaveBeenCalled();
    });
  });
});

describe('InputStatusOverlays', () => {
  it('renders the fallback banner with warning text when input mode is adjusted', () => {
    render(createElement(InputStatusBanner, { inputMode: 'adjusted' }));
    const banner = screen.getByTestId('input-fallback-banner');
    expect(banner.textContent).toBe(
      'Adjusted mouse input — OS pointer acceleration may affect results.'
    );
    expect(banner).toHaveAttribute('role', 'status');
  });

  it('renders nothing when input mode is unadjusted', () => {
    render(createElement(InputStatusBanner, { inputMode: 'unadjusted' }));
    expect(screen.queryByTestId('input-fallback-banner')).toBeNull();
  });

  it('renders the pause overlay with Resume/Restart/Settings/Exit hooks when paused', () => {
    const onResume = vi.fn();
    const onRestart = vi.fn();
    const onExit = vi.fn();
    render(createElement(PauseOverlay, { paused: true, onResume, onRestart, onExit }));
    const overlay = screen.getByTestId('pause-overlay');
    expect(screen.getByTestId('pause-message')).toHaveTextContent(
      'Choose an option below to continue'
    );
    expect(overlay).toHaveAttribute('role', 'dialog');
    expect(overlay).toHaveAttribute('aria-modal', 'true');

    fireEvent.click(screen.getByTestId('btn-pause-settings'));
    expect(screen.getByTestId('pause-settings-panel')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('btn-pause-settings'));
    expect(screen.queryByTestId('pause-settings-panel')).toBeNull();

    fireEvent.click(screen.getByTestId('btn-resume'));
    fireEvent.click(screen.getByTestId('btn-restart'));
    fireEvent.click(screen.getByTestId('btn-exit'));
    expect(onResume).toHaveBeenCalledTimes(1);
    expect(onRestart).toHaveBeenCalledTimes(1);
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when not paused', () => {
    render(
      createElement(PauseOverlay, {
        paused: false,
        onResume: vi.fn(),
        onRestart: vi.fn(),
        onExit: vi.fn(),
      })
    );
    expect(screen.queryByTestId('pause-overlay')).toBeNull();
  });
});

describe('measureRefreshRate', () => {
  it('measures 60 Hz from scripted 16.667 ms frame deltas', async () => {
    const timestamps = Array.from({ length: 11 }, (_, i) => i * 16.667);
    let index = 0;
    const raf = (callback: FrameRequestCallback) => {
      callback(timestamps[index++]);
      return index;
    };
    const hz = await measureRefreshRate({ raf, frameCount: 10 });
    expect(hz).toBe(60);
  });

  it('measures 144 Hz from scripted 6.944 ms frame deltas', async () => {
    const timestamps = Array.from({ length: 11 }, (_, i) => i * 6.944);
    let index = 0;
    const raf = (callback: FrameRequestCallback) => {
      callback(timestamps[index++]);
      return index;
    };
    const hz = await measureRefreshRate({ raf, frameCount: 10 });
    expect(hz).toBe(144);
  });

  it('rejects with AbortError on cancellation', async () => {
    const controller = new AbortController();
    const promise = measureRefreshRate({
      raf: () => {
        // never schedules another frame
      },
      signal: controller.signal,
    });
    controller.abort();
    let error: unknown = null;
    try {
      await promise;
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(DOMException);
    expect((error as DOMException).name).toBe('AbortError');
  });
});
