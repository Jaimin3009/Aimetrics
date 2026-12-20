import { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeIdleNoise } from '@valo-sens-lab/core';
import { testHandlersRef } from '../calibrationTestInjector';
import { usePointerLockCapture } from '../usePointerLockCapture';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/Card';
import { Button } from '../../ui/Button';

const IDLE_NOISE_DURATION_MS = 3000;

export interface IdleNoiseStepProps {
  readonly onComplete: (result: {
    totalCounts: number;
    countsPerSec: number;
    hasNoise: boolean;
  }) => void;
}

export function IdleNoiseStep({ onComplete }: IdleNoiseStepProps) {
  const { containerRef, start, stop, inputMode, error } = usePointerLockCapture();
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [result, setResult] = useState<{
    totalCounts: number;
    countsPerSec: number;
    hasNoise: boolean;
  } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimer(), [clearTimer]);

  // Register test-only handler so the injector can script idle noise without pointer lock.
  useEffect(() => {
    const handler = (
      moves: readonly { readonly dx: number; readonly dy: number }[],
      durationMs: number
    ) => {
      setPhase('running');
      const analysis = analyzeIdleNoise(moves, durationMs);
      setResult({
        totalCounts: analysis.totalCounts,
        countsPerSec: analysis.countsPerSec,
        hasNoise: analysis.hasNoise,
      });
      setPhase('done');
    };
    testHandlersRef.current.onIdleNoise = handler;
    return () => {
      delete testHandlersRef.current.onIdleNoise;
    };
  }, []);

  const handleStart = useCallback(async () => {
    if (testHandlersRef.current.onIdleNoise) {
      // Test mode: the injector supplies moves via injectIdleNoise externally.
      setPhase('running');
      return;
    }
    setPhase('running');
    setResult(null);
    await start();
    timerRef.current = setTimeout(() => {
      const moves = stop();
      const analysis = analyzeIdleNoise(moves, IDLE_NOISE_DURATION_MS);
      setResult({
        totalCounts: analysis.totalCounts,
        countsPerSec: analysis.countsPerSec,
        hasNoise: analysis.hasNoise,
      });
      setPhase('done');
    }, IDLE_NOISE_DURATION_MS);
  }, [start, stop]);

  const handleComplete = useCallback(() => {
    if (result) {
      onComplete(result);
    }
  }, [onComplete, result]);

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>2 / 6 — Idle Noise Test (3 s)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4">
          <p className="text-sm text-[var(--color-muted)]">
            Keep your hands off the mouse for 3 seconds. Expected total counts: 0.
          </p>
          {phase === 'idle' && (
            <>
              <div
                ref={containerRef}
                className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm"
                aria-hidden="true"
              >
                <span className="text-[var(--color-text)]">Click Start to lock pointer</span>
              </div>
              <Button
                variant="primary"
                disabled={error !== null}
                onClick={handleStart}
                data-testid="wizard-idle-start"
              >
                {error ? 'Pointer lock unavailable' : 'Start (keep hands off mouse)'}
              </Button>
              {error && <p className="text-sm text-[var(--color-danger)]">{error}</p>}
            </>
          )}
          {phase === 'running' && (
            <>
              <p className="text-sm font-medium text-[var(--color-text)]">
                Recording… hands off the mouse.
              </p>
              <p className="text-xs text-[var(--color-muted)]">
                Input mode: {inputMode ?? 'locking…'}
              </p>
              <div
                ref={containerRef}
                className="pointer-events-none fixed inset-0 z-50 bg-black/30 backdrop-blur-sm"
                aria-hidden="true"
              />
            </>
          )}
          {phase === 'done' && result && (
            <div className="space-y-2">
              <p className="text-sm text-[var(--color-muted)]">Total counts</p>
              <p className="font-mono font-bold text-[var(--color-text)]">{result.totalCounts}</p>
              <p className="text-sm text-[var(--color-muted)]">Counts per second</p>
              <p className="font-mono font-bold text-[var(--color-text)]">
                {result.countsPerSec.toFixed(2)}
              </p>
              <p
                className={`text-sm font-medium ${result.hasNoise ? 'text-[var(--color-warn)]' : 'text-[var(--color-ok)]'}`}
              >
                {result.hasNoise ? 'Noise detected' : 'No significant idle noise'}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
      {phase === 'done' && (
        <Button variant="primary" onClick={handleComplete} data-testid="wizard-idle-complete">
          Next: Swipe Distance Test
        </Button>
      )}
    </section>
  );
}
