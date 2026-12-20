import { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeSwipeDistance, type SwipeDistanceAnalysis } from '@valo-sens-lab/core';
import { testHandlersRef } from '../calibrationTestInjector';
import { usePointerLockCapture } from '../usePointerLockCapture';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/Card';
import { Button } from '../../ui/Button';

const REP_DISTANCES_CM = [10, 10, 10, 20, 20, 20];
const REP_COUNT = REP_DISTANCES_CM.length;

export interface SwipeDistanceStepProps {
  readonly enteredDpi: number;
  readonly onComplete: (analysis: SwipeDistanceAnalysis, confirmed: boolean) => void;
}

export function SwipeDistanceStep({ enteredDpi, onComplete }: SwipeDistanceStepProps) {
  const { containerRef, start, stop } = usePointerLockCapture();
  const [phase, setPhase] = useState<'idle' | 'capturing' | 'done'>('idle');
  const [repIndex, setRepIndex] = useState(0);
  const [reps, setReps] = useState<{ readonly distanceCm: number; readonly counts: number }[]>([]);
  const [capturedCounts, setCapturedCounts] = useState(0);
  const [analysis, setAnalysis] = useState<SwipeDistanceAnalysis | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimer(), [clearTimer]);

  // Test-only: scripted swipe reps without pointer lock.
  useEffect(() => {
    const handler = (
      repsIn: readonly { readonly distanceCm: number; readonly counts: number }[]
    ) => {
      setReps(Array.from(repsIn));
      setPhase('done');
      const result = analyzeSwipeDistance(enteredDpi, Array.from(repsIn));
      setAnalysis(result);
    };
    testHandlersRef.current.onSwipeReps = handler;
    return () => {
      delete testHandlersRef.current.onSwipeReps;
    };
  }, [enteredDpi]);

  const currentDistance = REP_DISTANCES_CM[repIndex] ?? 10;

  const handleStartRep = useCallback(async () => {
    if (testHandlersRef.current.onSwipeReps) {
      // Test mode: injector supplies reps via injectSwipeReps externally.
      return;
    }
    setCapturedCounts(0);
    setPhase('capturing');
    await start();
  }, [start]);

  const handleCompleteRep = useCallback(() => {
    if (testHandlersRef.current.onSwipeReps) {
      return;
    }
    const moves = stop();
    const counts = moves.reduce((sum, m) => sum + Math.abs(m.dx), 0);
    setReps(prev => [...prev, { distanceCm: currentDistance, counts }]);
    setCapturedCounts(0);
    if (repIndex + 1 >= REP_COUNT) {
      setPhase('done');
      const result = analyzeSwipeDistance(enteredDpi, [
        ...reps,
        { distanceCm: currentDistance, counts },
      ]);
      setAnalysis(result);
    } else {
      setPhase('idle');
      setRepIndex(prev => prev + 1);
    }
  }, [stop, currentDistance, repIndex, reps, enteredDpi]);

  // Spacebar / click support: start or complete the current rep.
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

  const remaining = REP_COUNT - reps.length;
  const allDone = phase === 'done' && !!analysis;

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>3 / 6 — Swipe Distance Test</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4">
          <p className="text-sm text-[var(--color-muted)]">
            Swipe exactly {currentDistance} cm horizontally (ruler/mousepad marks), then complete
            the rep.
            {reps.length}/{REP_COUNT} reps complete ({remaining} remaining). Entered DPI:{' '}
            {enteredDpi}.
          </p>
          {phase === 'idle' && repIndex < REP_COUNT && (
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
              <p className="text-sm font-medium text-[var(--color-text)]">
                Swiping {currentDistance} cm… move the mouse now.
              </p>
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
              data-testid="wizard-swipe-complete-rep"
            >
              Complete Rep ({currentDistance} cm)
            </Button>
          )}
          {phase === 'idle' && repIndex < REP_COUNT && !testHandlersRef.current.onSwipeReps && (
            <Button variant="primary" onClick={handleStartRep} data-testid="wizard-swipe-start-rep">
              Start Rep ({currentDistance} cm)
            </Button>
          )}
          {phase === 'idle' && repIndex < REP_COUNT && testHandlersRef.current.onSwipeReps && (
            <p className="text-sm text-[var(--color-muted)]">
              Test mode: use injectSwipeReps to complete all reps.
            </p>
          )}
        </CardContent>
      </Card>

      {allDone && analysis && (
        <Card>
          <CardContent className="space-y-3 p-4">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">
              Swipe distance results
            </h3>
            <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-xs text-[var(--color-muted)]">Mean measured DPI</p>
                <p className="font-mono font-bold text-[var(--color-text)]">
                  {analysis.meanMeasuredDpi.toFixed(0)}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-[var(--color-muted)]">Deviation from entered DPI</p>
                <p className="font-mono font-bold text-[var(--color-text)]">
                  {analysis.deviationPct.toFixed(1)}%
                </p>
              </div>
            </div>
            {analysis.needsScaleAdjustment &&
              analysis.suggestedCountScale &&
              analysis.suggestedCountScale !== 1 && (
                <div className="rounded border border-[var(--color-warn)] bg-[var(--color-warn)]/10 p-3">
                  <p className="text-sm font-medium text-[var(--color-warn)]">
                    Deviation &gt; 5%: measured DPI differs from entered DPI. Suggested count_scale
                    ={analysis.suggestedCountScale.toFixed(3)} (enteredDPI / measuredDPI).
                  </p>
                  <label className="mt-2 flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={() => setConfirmed(!confirmed)}
                      data-testid="wizard-swipe-confirm-scale"
                    />
                    <span className="text-sm text-[var(--color-text)]">
                      Yes, apply this count_scale to my profile (explicit opt-in)
                    </span>
                  </label>
                </div>
              )}
          </CardContent>
        </Card>
      )}

      {allDone && (
        <Button
          variant="primary"
          onClick={() => onComplete(analysis, confirmed)}
          data-testid="wizard-swipe-complete"
        >
          {analysis.needsScaleAdjustment && analysis.suggestedCountScale !== 1 && !confirmed
            ? 'Count scale not confirmed — complete anyway'
            : 'Next: Acceleration Check'}
        </Button>
      )}
    </section>
  );
}
