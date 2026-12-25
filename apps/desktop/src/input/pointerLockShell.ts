export interface EngineMoveEvent {
  type: 'move';
  t: number;
  dx: number;
  dy: number;
}

export interface EngineDownEvent {
  type: 'down';
  t: number;
  button: number;
}

export type EngineInputEvent = EngineMoveEvent | EngineDownEvent;

export type InputMode = 'unadjusted' | 'adjusted';

const ACCIDENTAL_CLICK_GUARD_MS = 150;
const DIAGNOSTIC_WINDOW_MS = 1000;

export interface PointerLockShellOptions {
  element: HTMLElement;
  onInput: (event: EngineInputEvent) => void;
  onPause: (reason: string) => void;
}

export interface PointerLockShellDiagnostics {
  eventRateHz: number;
  countsPerSec: number;
}

export interface PointerLockShell {
  readonly inputMode: InputMode;
  readonly adjustedFallback: boolean;
  readonly locked: boolean;
  readonly paused: boolean;
  readonly diagnostics: PointerLockShellDiagnostics;
  requestLock(): Promise<void>;
  resume(nowMs: number): Promise<void>;
  exitLock(): void;
  dispose(): void;
}

function defaultRaf(callback: FrameRequestCallback): number {
  return requestAnimationFrame(callback);
}

function pruneWindow(timestamps: number[], now: number): void {
  const cutoff = now - DIAGNOSTIC_WINDOW_MS;
  let start = 0;
  while (start < timestamps.length) {
    const value = timestamps[start];
    if (value === undefined || value >= cutoff) break;
    start++;
  }
  if (start > 0) {
    timestamps.splice(0, start);
  }
}

function medianOf(values: number[]): number {
  const sorted = values.slice().sort((a, b) => a - b);
  const n = sorted.length;
  if (n === 0) return 0;
  const mid = Math.floor(n / 2);
  if (n % 2 === 1) {
    const m = sorted[mid];
    return m !== undefined ? m : 0;
  }
  const a = sorted[mid - 1];
  const b = sorted[mid];
  if (a === undefined || b === undefined) return 0;
  return (a + b) / 2;
}

export function createPointerLockShell(options: PointerLockShellOptions): PointerLockShell {
  const { element, onInput, onPause } = options;

  let inputMode: InputMode = 'unadjusted';
  let adjustedFallback = false;
  let locked = false;
  let paused = false;
  let resumedAtMs: number | null = null;

  const rawMoveTimes: number[] = [];
  const coalescedMoveTimes: number[] = [];
  const seenDownEvents = new WeakSet<Event>();

  const pause = (reason: string): void => {
    paused = true;
    locked = false;
    onPause(reason);
  };

  const handlePointerLockChange = (): void => {
    const nowLocked = document.pointerLockElement === element;
    if (locked && !nowLocked) {
      pause('pointer-lock lost');
    } else if (!locked && nowLocked) {
      locked = true;
      paused = false;
    }
  };

  const handlePointerLockError = (): void => {
    pause('pointer-lock error');
  };

  const handleWindowBlur = (): void => {
    pause('window blur');
  };

  const handleVisibilityChange = (): void => {
    if (document.hidden) {
      pause('visibility hidden');
    }
  };

  const handlePointerMove = (event: PointerEvent): void => {
    const isLocked = locked || document.pointerLockElement === element;
    if (paused || !isLocked) return;
    const now = event.timeStamp;
    pruneWindow(rawMoveTimes, now);
    rawMoveTimes.push(now);
    pruneWindow(rawMoveTimes, now);

    const rawCoalesced = event.getCoalescedEvents?.();
    const coalesced = rawCoalesced && rawCoalesced.length > 0 ? rawCoalesced : [event];
    for (const source of coalesced) {
      const moveEvent: EngineMoveEvent = {
        type: 'move',
        t: source.timeStamp,
        dx: source.movementX || 0,
        dy: source.movementY || 0,
      };
      onInput(moveEvent);
      pruneWindow(coalescedMoveTimes, moveEvent.t);
      coalescedMoveTimes.push(moveEvent.t);
      pruneWindow(coalescedMoveTimes, moveEvent.t);
    }
  };

  const handlePointerDown = (event: PointerEvent): void => {
    if (seenDownEvents.has(event)) return;
    if (event.button !== 0) return;
    const isLocked = locked || document.pointerLockElement === element;
    if (paused || !isLocked) return;
    if (resumedAtMs !== null) {
      const elapsed = event.timeStamp - resumedAtMs;
      if (elapsed >= 0 && elapsed < ACCIDENTAL_CLICK_GUARD_MS) return;
      resumedAtMs = null;
    }
    seenDownEvents.add(event);
    const dx = event.movementX || 0;
    const dy = event.movementY || 0;
    if (dx !== 0 || dy !== 0) {
      onInput({
        type: 'move',
        t: event.timeStamp,
        dx,
        dy,
      });
    }
    onInput({ type: 'down', t: event.timeStamp, button: 0 });
  };

  const handleDocumentPointerDown = (event: PointerEvent): void => {
    if (document.pointerLockElement !== element && !locked) return;
    // Only intercept clicks inside the locked session (not unrelated UI before lock).
    if (document.pointerLockElement !== element && event.target !== element) return;
    handlePointerDown(event);
  };

  element.addEventListener('pointermove', handlePointerMove);
  element.addEventListener('pointerdown', handlePointerDown);
  document.addEventListener('pointerdown', handleDocumentPointerDown, { capture: true });
  document.addEventListener('pointerlockchange', handlePointerLockChange);
  document.addEventListener('pointerlockerror', handlePointerLockError);
  window.addEventListener('blur', handleWindowBlur);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  async function requestPointerLockWithOptions(
    pointerLockOptions: PointerLockOptions | undefined
  ): Promise<void> {
    const result = element.requestPointerLock(pointerLockOptions) as Promise<void> | void;
    if (result instanceof Promise) {
      await result;
    }
  }

  async function requestLock(): Promise<void> {
    try {
      await requestPointerLockWithOptions({ unadjustedMovement: true });
      inputMode = 'unadjusted';
      adjustedFallback = false;
      locked = true;
      paused = false;
      return;
    } catch {
      // fall through to the adjusted fallback
    }
    try {
      await requestPointerLockWithOptions(undefined);
      inputMode = 'adjusted';
      adjustedFallback = true;
      locked = true;
      paused = false;
    } catch (error) {
      locked = false;
      throw error;
    }
  }

  async function resume(nowMs: number): Promise<void> {
    resumedAtMs = nowMs;
    paused = false;
    try {
      await requestLock();
    } catch (error) {
      paused = true;
      throw error;
    }
  }

  function exitLock(): void {
    paused = false;
    locked = false;
    try {
      document.exitPointerLock();
    } catch {
      // unlock may fail if already unlocked; state is already cleared
    }
  }

  function dispose(): void {
    element.removeEventListener('pointermove', handlePointerMove);
    element.removeEventListener('pointerdown', handlePointerDown);
    document.removeEventListener('pointerdown', handleDocumentPointerDown, { capture: true });
    document.removeEventListener('pointerlockchange', handlePointerLockChange);
    document.removeEventListener('pointerlockerror', handlePointerLockError);
    window.removeEventListener('blur', handleWindowBlur);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    paused = true;
    locked = false;
    resumedAtMs = null;
    rawMoveTimes.length = 0;
    coalescedMoveTimes.length = 0;
  }

  return {
    get inputMode(): InputMode {
      return inputMode;
    },
    get adjustedFallback(): boolean {
      return adjustedFallback;
    },
    get locked(): boolean {
      return locked;
    },
    get paused(): boolean {
      return paused;
    },
    get diagnostics(): PointerLockShellDiagnostics {
      return {
        eventRateHz: coalescedMoveTimes.length,
        countsPerSec: rawMoveTimes.length,
      };
    },
    requestLock,
    resume,
    exitLock,
    dispose,
  };
}

export interface MeasureRefreshRateOptions {
  frameCount?: number;
  raf?: (callback: FrameRequestCallback) => number;
  signal?: AbortSignal;
}

export function measureRefreshRate(options: MeasureRefreshRateOptions = {}): Promise<number> {
  const { frameCount = 120, raf = defaultRaf, signal } = options;
  return new Promise<number>((resolve, reject) => {
    const deltas: number[] = [];
    let lastTimestamp: number | null = null;
    let settled = false;

    const settle = (): void => {
      settled = true;
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
    };

    const onAbort = (): void => {
      if (settled) return;
      settle();
      reject(new DOMException('The operation was aborted.', 'AbortError'));
    };

    if (signal?.aborted) {
      onAbort();
      return;
    }
    if (signal) {
      signal.addEventListener('abort', onAbort);
    }

    const onFrame = (timestamp: number): void => {
      if (settled) return;
      if (lastTimestamp !== null) {
        deltas.push(timestamp - lastTimestamp);
      }
      lastTimestamp = timestamp;
      if (deltas.length >= frameCount) {
        settle();
        resolve(Math.round(1000 / medianOf(deltas)));
        return;
      }
      raf(onFrame);
    };

    raf(onFrame);
  });
}
