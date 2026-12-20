import { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeEventRate } from '@valo-sens-lab/core';
import { testHandlersRef } from '../calibrationTestInjector';
import { usePointerLockCapture } from '../usePointerLockCapture';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/Card';
import { Button } from '../../ui/Button';

const EVENT_RATE_DURATION_MS = 5000;

export interface EventRateStepProps {
  readonly onComplete: (result: {
    medianIntervalMs: number;
    estimatedEventRateHz: number;
    sampleCount: number;
    note: string;
  }) => void;
}

export function EventRateStep({ onComplete }: EventRateStepProps) {
  const { containerRef, start, stop } = usePointerLockCapture();
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [result, setResult] = useState<{
    medianIntervalMs: number;
    estimatedEventRateHz: number;
    sampleCount: number;
    note: string;
  } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimer(), [clearTimer]);

  // Test-only: scripted event-rate timestamps without pointer lock.
  useEffect(() => {
    const handler = (timestampsMs: readonly number[]) => {
      setPhase('running');
      const outcome = analyzeEventRate(Array.from(timestampsMs));
      setResult({
        medianIntervalMs: outcome.medianIntervalMs,
        estimatedEventRateHz: outcome.estimatedEventRateHz,
        sampleCount: outcome.sampleCount,
        note: outcome.note,
      });
      setPhase('done');
    };
    testHandlersRef.current.onEventRate = handler;
    return () => {
      delete testHandlersRef.current.onEventRate;
    };
  }, []);

  const handleStart = useCallback(async () => {
    if (testHandlersRef.current.onEventRate) {
      return;
    }
    setPhase('running');
    await start();
    timerRef.current = setTimeout(() => {
      const moves = stop();
      const timestamps = moves.map(m => m.t);
      const outcome = analyzeEventRate(timestamps);
      setResult({
        medianIntervalMs: outcome.medianIntervalMs,
        estimatedEventRateHz: outcome.estimatedEventRateHz,
        sampleCount: outcome.sampleCount,
        note: outcome.note,
      });
      setPhase('done');
    }, EVENT_RATE_DURATION_MS);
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
          <CardTitle>5 / 6 — Event-Rate Estimate (5 s)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4">
          <p className="text-sm text-[var(--color-muted)]">
            Move the mouse for 5 seconds. The browser estimates the event rate from coalesced
            pointer events. This is a browser estimate, not a hardware polling-rate reading.
          </p>
          {phase === 'idle' && (
            <div
              ref={containerRef}
              className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm"
              aria-hidden="true"
            >
              <span className="text-[var(--color-text)]">Click Start to lock pointer</span>
            </div>
          )}
          {phase === 'idle' && (
            <Button variant="primary" onClick={handleStart} data-testid="wizard-eventrate-start">
              Start (move mouse for 5 s)
            </Button>
          )}
          {phase === 'running' && (
            <>
              <p className="text-sm font-medium text-[var(--color-text)]">
                Recording events… move the mouse.
              </p>
              <div
                ref={containerRef}
                className="pointer-events-none fixed inset-0 z-50 bg-black/30 backdrop-blur-sm"
                aria-hidden="true"
              />
            </>
          )}
          {phase === 'idle' && testHandlersRef.current.onEventRate && (
            <p className="text-sm text-[var(--color-muted)]">
              Test mode: use injectEventRate to complete.
            </p>
          )}
        </CardContent>
      </Card>

      {phase === 'done' && result && (
        <Card>
          <CardContent className="space-y-3 p-4">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">Event-rate results</h3>
            <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
              <div className="space-y-1">
                <p className="text-xs text-[var(--color-muted)]">Median interval</p>
                <p className="font-mono font-bold text-[var(--color-text)]">
                  {result.medianIntervalMs} ms
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-[var(--color-muted)]">Estimated event rate</p>
                <p className="font-mono font-bold text-[var(--color-text)]">
                  {result.estimatedEventRateHz} Hz
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-[var(--color-muted)]">Samples</p>
                <p className="font-mono font-bold text-[var(--color-text)]">{result.sampleCount}</p>
              </div>
            </div>
            <p className="text-xs text-[var(--color-muted)] italic">{result.note}</p>
          </CardContent>
        </Card>
      )}

      {phase === 'done' && (
        <Button variant="primary" onClick={handleComplete} data-testid="wizard-eventrate-complete">
          Next: Summary & Save
        </Button>
      )}
    </section>
  );
}
