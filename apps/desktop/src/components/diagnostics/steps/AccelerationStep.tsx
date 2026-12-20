import { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeAccelerationCheck } from '@valo-sens-lab/core';
import { testHandlersRef } from '../calibrationTestInjector';
import { usePointerLockCapture } from '../usePointerLockCapture';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/Card';
import { Button } from '../../ui/Button';

const SLOW_REPS = 3;
const FAST_REPS = 3;

export interface AccelerationStepProps {
  readonly onComplete: (result: {
    slowMean: number;
    fastMean: number;
    diffPct: number;
    flagged: boolean;
    warning: string | null;
  }) => void;
}

export function AccelerationStep({ onComplete }: AccelerationStepProps) {
  const { containerRef, start, stop } = usePointerLockCapture();
  const [phase, setPhase] = useState<'idle' | 'capturing' | 'done'>('idle');
  const [repIndex, setRepIndex] = useState(0);
  const [slowCounts, setSlowCounts] = useState<number[]>([]);
  const [fastCounts, setFastCounts] = useState<number[]>([]);
  const [capturedCounts, setCapturedCounts] = useState(0);
  const [result, setResult] = useState<{
    slowMean: number;
    fastMean: number;
    diffPct: number;
    flagged: boolean;
    warning: string | null;
  } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimer(), [clearTimer]);

  // Test-only: scripted acceleration counts without pointer lock.
  useEffect(() => {
    const handler = (slow: readonly number[], fast: readonly number[]) => {
      setSlowCounts(Array.from(slow));
      setFastCounts(Array.from(fast));
      setPhase('done');
      const outcome = analyzeAccelerationCheck(Array.from(slow), Array.from(fast));
      setResult({
        slowMean: outcome.slowMean,
        fastMean: outcome.fastMean,
        diffPct: outcome.diffPct,
        flagged: outcome.flagged,
        warning: outcome.warning,
      });
    };
    testHandlersRef.current.onAcceleration = handler;
    return () => {
      delete testHandlersRef.current.onAcceleration;
    };
  }, []);

  const totalReps = SLOW_REPS + FAST_REPS;
  const isSlow = repIndex < SLOW_REPS;
  const currentLabel = isSlow
    ? `Slow swipe ${repIndex + 1}/${SLOW_REPS} (~2 s)`
    : `Fast swipe ${repIndex - SLOW_REPS + 1}/${FAST_REPS} (~0.2 s)`;

  const handleStartRep = useCallback(async () => {
    if (testHandlersRef.current.onAcceleration) {
      return;
    }
    setCapturedCounts(0);
    setPhase('capturing');
    await start();
  }, [start]);

  const handleCompleteRep = useCallback(() => {
    if (testHandlersRef.current.onAcceleration) {
      return;
    }
    const moves = stop();
    const counts = moves.reduce((sum, m) => sum + Math.abs(m.dx), 0);
    setCapturedCounts(0);
    const nextSlow = isSlow ? [...slowCounts, counts] : slowCounts;
    const nextFast = !isSlow ? [...fastCounts, counts] : fastCounts;
    if (isSlow) {
      setSlowCounts(nextSlow);
    } else {
      setFastCounts(nextFast);
    }
    if (repIndex + 1 >= totalReps) {
      setPhase('done');
      const outcome = analyzeAccelerationCheck(nextSlow, nextFast);
      setResult({
        slowMean: outcome.slowMean,
        fastMean: outcome.fastMean,
        diffPct: outcome.diffPct,
        flagged: outcome.flagged,
        warning: outcome.warning,
      });
    } else {
      setPhase('idle');
      setRepIndex(prev => prev + 1);
    }
  }, [stop, isSlow, repIndex, slowCounts, fastCounts, totalReps]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      e.preventDefault();
      if (phase === 'capturing') {
        handleCompleteRep();
      } else if (phase === 'idle') {
        void handleStartRep();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [phase, handleStartRep, handleCompleteRep]);

  const done = phase === 'done' && !!result;

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>4 / 6 — Acceleration Check</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4">
          <p className="text-sm text-[var(--color-muted)]">
            Swipe the same 10 cm slowly (~2 s) and quickly (~0.2 s).{' '}
            {slowCounts.length + fastCounts.length}/{totalReps} reps complete.
          </p>
          {phase === 'idle' && repIndex < totalReps && (
            <div
              ref={containerRef}
              className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm"
              aria-hidden="true"
            >
              <span className="text-[var(--color-text)]">Click Start Rep to lock pointer</span>
            </div>
          )}
          {phase === 'capturing' && (
            <>
              <p className="text-sm font-medium text-[var(--color-text)]">{currentLabel}</p>
              <p className="text-sm text-[var(--color-muted)]">
                Horizontal counts so far: {capturedCounts}
              </p>
              <div
                ref={containerRef}
                className="pointer-events-none fixed inset-0 z-50 bg-black/30 backdrop-blur-sm"
                aria-hidden="true"
              />
            </>
          )}
          {phase === 'capturing' && (
            <Button
              variant="secondary"
              onClick={handleCompleteRep}
              data-testid="wizard-accel-complete-rep"
            >
              Complete Rep
            </Button>
          )}
          {phase === 'idle' && repIndex < totalReps && !testHandlersRef.current.onAcceleration && (
            <Button variant="primary" onClick={handleStartRep} data-testid="wizard-accel-start-rep">
              Start Rep ({currentLabel})
            </Button>
          )}
          {phase === 'idle' && repIndex < totalReps && testHandlersRef.current.onAcceleration && (
            <p className="text-sm text-[var(--color-muted)]">
              Test mode: use injectAcceleration to complete all reps.
            </p>
          )}
        </CardContent>
      </Card>

      {done && result && (
        <Card>
          <CardContent className="space-y-3 p-4">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">Acceleration results</h3>
            <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
              <div className="space-y-1">
                <p className="text-xs text-[var(--color-muted)]">Slow mean counts</p>
                <p className="font-mono font-bold text-[var(--color-text)]">
                  {result.slowMean.toFixed(0)}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-[var(--color-muted)]">Fast mean counts</p>
                <p className="font-mono font-bold text-[var(--color-text)]">
                  {result.fastMean.toFixed(0)}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-[var(--color-muted)]">Difference</p>
                <p className="font-mono font-bold text-[var(--color-text)]">
                  {result.diffPct.toFixed(1)}%
                </p>
              </div>
            </div>
            {result.flagged && result.warning && (
              <div className="rounded border border-[var(--color-warn)] bg-[var(--color-warn)]/10 p-3">
                <p className="text-sm font-medium text-[var(--color-warn)]">{result.warning}</p>
              </div>
            )}
            {!result.flagged && (
              <p className="text-sm text-[var(--color-ok)]">
                No significant acceleration detected (&le; 3% difference).
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {done && (
        <Button
          variant="primary"
          onClick={() => onComplete(result)}
          data-testid="wizard-accel-complete"
        >
          Next: Event-Rate Estimate
        </Button>
      )}
    </section>
  );
}
