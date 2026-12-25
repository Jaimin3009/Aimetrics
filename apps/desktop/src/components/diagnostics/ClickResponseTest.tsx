import { useCallback, useEffect, useRef, useState } from 'react';
import { computeReactionMetrics } from '@valo-sens-lab/core';
import { testHandlersRef } from './calibrationTestInjector';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Button } from '../ui/Button';
import { getDataService } from '../../data/appData';
import { useProfileStore } from '../../state/useProfileStore';

const TRIAL_COUNT = 5;
const SIGNAL_DELAY_MS = 900;
const ANTICIPATION_THRESHOLD_MS = 100;

export function ClickResponseTest() {
  const { activeProfile: profile } = useProfileStore();
  const [phase, setPhase] = useState<'idle' | 'waiting' | 'react' | 'result'>('idle');
  const [trialIndex, setTrialIndex] = useState(0);
  const [metrics, setMetrics] = useState<{
    validCount: number;
    anticipationCount: number;
    falseClicks: number;
    meanMs: number | null;
    bestMs: number | null;
    worstMs: number | null;
    sdMs: number | null;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signalTimeRef = useRef(0);
  const trialRef = useRef(0);
  const validTimesRef = useRef<number[]>([]);
  const falseClicksRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimer(), [clearTimer]);

  const saveDiagnostic = useCallback(
    async (payload: {
      validCount: number;
      anticipationCount: number;
      falseClicks: number;
      meanMs: number | null;
      bestMs: number | null;
      worstMs: number | null;
      sdMs: number | null;
    }) => {
      if (!profile) return;
      setSaving(true);
      try {
        const ds = getDataService();
        await ds.saveDiagnostic(profile.id, 'click-response', payload);
      } catch (knownError) {
        setError(knownError instanceof Error ? knownError.message : 'Failed to save diagnostic');
      } finally {
        setSaving(false);
      }
    },
    [profile]
  );

  const finishTest = useCallback(() => {
    clearTimer();
    const outcome = computeReactionMetrics({
      reactionTimesMs: validTimesRef.current,
      falseClicks: falseClicksRef.current,
    });
    const payload = {
      validCount: outcome.validCount,
      anticipationCount: outcome.anticipationCount,
      falseClicks: outcome.falseClicks,
      meanMs: outcome.meanMs,
      bestMs: outcome.bestMs,
      worstMs: outcome.worstMs,
      sdMs: outcome.sdMs,
    };
    setMetrics(payload);
    setPhase('result');
    if (outcome.validCount > 0 || outcome.falseClicks > 0 || outcome.anticipationCount > 0) {
      void saveDiagnostic(payload);
    }
  }, [clearTimer, saveDiagnostic]);

  // Test-only: scripted click-response without the reaction UI.
  useEffect(() => {
    const handler = (reactionTimesMs: readonly number[], falseClicksIn: number) => {
      clearTimer();
      validTimesRef.current = Array.from(reactionTimesMs);
      falseClicksRef.current = falseClicksIn;
      finishTest();
    };
    testHandlersRef.current.onClickResponse = handler;
    return () => {
      delete testHandlersRef.current.onClickResponse;
    };
  }, [clearTimer, finishTest]);

  const scheduleNextTrial = useCallback(() => {
    if (trialRef.current >= TRIAL_COUNT) {
      finishTest();
      return;
    }
    setTrialIndex(trialRef.current);
    setPhase('waiting');
    const delay = SIGNAL_DELAY_MS + trialRef.current * 180;
    timerRef.current = setTimeout(() => {
      signalTimeRef.current = performance.now();
      setPhase('react');
    }, delay);
  }, [finishTest]);

  const handleStart = useCallback(() => {
    if (!profile) {
      setError('No active profile selected.');
      return;
    }
    clearTimer();
    trialRef.current = 0;
    validTimesRef.current = [];
    falseClicksRef.current = 0;
    setTrialIndex(0);
    setMetrics(null);
    setError(null);
    scheduleNextTrial();
  }, [profile, clearTimer, scheduleNextTrial]);

  const handleStop = useCallback(() => {
    finishTest();
  }, [finishTest]);

  const handleTrialAction = useCallback(() => {
    if (phase === 'waiting') {
      falseClicksRef.current += 1;
      trialRef.current += 1;
      clearTimer();
      scheduleNextTrial();
    } else if (phase === 'react') {
      const reactionMs = performance.now() - signalTimeRef.current;
      clearTimer();
      validTimesRef.current = [...validTimesRef.current, reactionMs];
      trialRef.current += 1;
      scheduleNextTrial();
    }
  }, [phase, clearTimer, scheduleNextTrial]);

  const running = phase === 'waiting' || phase === 'react';
  const progressPct = Math.min(100, Math.round((trialIndex / TRIAL_COUNT) * 100));

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Click-Response Check</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 p-4">
          <p className="text-sm text-[var(--color-muted)]">
            {TRIAL_COUNT} quick reaction trials. Wait for the signal, then click as fast as you can.
            Clicks before the signal are false clicks; responses under {ANTICIPATION_THRESHOLD_MS}{' '}
            ms are anticipations, excluded from the mean and counted separately.
          </p>

          {running && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[var(--color-muted)]">
                <span>
                  Trial {Math.min(trialIndex + 1, TRIAL_COUNT)} / {TRIAL_COUNT}
                </span>
                <span>{progressPct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded bg-black/40">
                <div
                  className="h-full bg-[var(--color-accent)] transition-[width] duration-150"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {phase === 'idle' && (
            <Button
              variant="primary"
              onClick={handleStart}
              disabled={!profile || saving}
              data-testid="diag-click-start"
            >
              Start {TRIAL_COUNT} reaction trials
            </Button>
          )}

          {phase === 'waiting' && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleTrialAction}
                data-testid="diag-click-wait"
                className="flex w-full items-center justify-center rounded-lg border-2 border-[var(--color-border)] bg-[var(--color-surface-2)] py-10 text-base font-medium text-[var(--color-muted)]"
              >
                Wait for the signal… (do not click yet)
              </button>
              <Button variant="secondary" onClick={handleStop} data-testid="diag-click-stop">
                Stop & show results
              </Button>
            </div>
          )}

          {phase === 'react' && (
            <div className="space-y-3 text-center">
              <button
                type="button"
                onClick={handleTrialAction}
                className="mx-auto w-full rounded-lg bg-[var(--color-accent)] px-8 py-10 text-xl font-bold text-[var(--color-text)] shadow-lg"
                data-testid="diag-click-signal"
              >
                CLICK NOW
              </button>
              <Button variant="secondary" onClick={handleStop} data-testid="diag-click-stop">
                Stop & show results
              </Button>
            </div>
          )}

          {phase === 'result' && metrics && (
            <div className="space-y-4" data-testid="diag-click-results">
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div>
                  <p className="text-xs text-[var(--color-muted)]">Mean (ms)</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {metrics.meanMs !== null ? metrics.meanMs.toFixed(0) : 'Unavailable'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-muted)]">Best (ms)</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {metrics.bestMs !== null ? metrics.bestMs.toFixed(0) : 'Unavailable'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-muted)]">Worst (ms)</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {metrics.worstMs !== null ? metrics.worstMs.toFixed(0) : 'Unavailable'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-muted)]">SD (ms)</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {metrics.sdMs !== null ? metrics.sdMs.toFixed(0) : 'Unavailable'}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div>
                  <p className="text-xs text-[var(--color-muted)]">Valid</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {metrics.validCount}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-muted)]">Anticipations</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {metrics.anticipationCount}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-muted)]">False clicks</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {metrics.falseClicks}
                  </p>
                </div>
              </div>
              <Button
                variant="primary"
                onClick={handleStart}
                disabled={!profile || saving}
                data-testid="diag-click-restart"
              >
                Run again
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      {error && (
        <div
          role="alert"
          data-testid="diag-click-error"
          className="rounded border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 p-3 text-sm text-[var(--color-danger)]"
        >
          {error}
        </div>
      )}
      {saving && <p className="text-center text-sm text-[var(--color-muted)]">Saving…</p>}
    </section>
  );
}
