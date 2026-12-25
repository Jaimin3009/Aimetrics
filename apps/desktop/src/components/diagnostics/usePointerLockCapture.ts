// Hook capturing raw mouse movement while pointer-locked.
// Returns the container element to render (full-screen overlay) plus
// start/stop controls and the collected move events. Production-only path:
// no test injection, no Date.now (timestamps from event.timeStamp).
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerLockShell } from '../../input/pointerLockShell';
import { createPointerLockShell } from '../../input/pointerLockShell';

export interface PointerLockCaptureReturn {
  readonly containerRef: React.RefObject<HTMLDivElement | null>;
  readonly locked: boolean;
  readonly inputMode: 'unadjusted' | 'adjusted' | null;
  readonly error: string | null;
  start: () => Promise<void>;
  stop: () => { readonly dx: number; readonly dy: number; readonly t: number }[];
}

export interface UsePointerLockCaptureOptions {
  readonly onUnlock?: () => void;
}

export function usePointerLockCapture(
  options: UsePointerLockCaptureOptions = {}
): PointerLockCaptureReturn {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<PointerLockShell | null>(null);
  const onUnlockRef = useRef(options.onUnlock);
  useEffect(() => {
    onUnlockRef.current = options.onUnlock;
  }, [options.onUnlock]);
  const movesRef = useRef<{ readonly dx: number; readonly dy: number; readonly t: number }[]>([]);
  const [locked, setLocked] = useState(false);
  const [inputMode, setInputMode] = useState<'unadjusted' | 'adjusted' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(async (): Promise<void> => {
    const element = containerRef.current;
    if (!element) {
      setError('Pointer lock target element not mounted');
      return;
    }
    movesRef.current = [];
    setError(null);

    const shell = createPointerLockShell({
      element,
      onInput: event => {
        if (event.type === 'move') {
          movesRef.current = [...movesRef.current, { dx: event.dx, dy: event.dy, t: event.t }];
        }
      },
      onPause: () => {
        setLocked(false);
        setInputMode(null);
        onUnlockRef.current?.();
      },
    });
    shellRef.current = shell;

    try {
      await shell.requestLock();
      setLocked(true);
      setInputMode(shell.inputMode);
    } catch (knownError) {
      const err = knownError instanceof Error ? knownError : new Error(String(knownError));
      setError(err.message);
      setLocked(false);
      setInputMode(null);
    }
  }, []);

  const stop = useCallback((): {
    readonly dx: number;
    readonly dy: number;
    readonly t: number;
  }[] => {
    shellRef.current?.exitLock();
    shellRef.current = null;
    setLocked(false);
    setInputMode(null);
    const moves = movesRef.current;
    movesRef.current = [];
    return moves;
  }, []);

  return {
    containerRef,
    locked,
    inputMode,
    error,
    start,
    stop,
  };
}
