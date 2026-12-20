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
  const [validTimes, setValidTimes] = useState<number[]>([]);
  const [falseClicks, setFalseClicks] = useState(0);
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
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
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

  // Test-only: scripted click-response without the reaction UI.
  useEffect(() => {
    const handler = (reactionTimesMs: readonly number[], falseClicksIn: number) => {
      const outcome = computeReactionMetrics({
        reactionTimesMs: Array.from(reactionTimesMs),
        falseClicks: falseClicksIn,
      });
      setValidTimes(Array.from(reactionTimesMs));
      setFalseClicks(falseClicksIn);
      setMetrics({
        validCount: outcome.validCount,
        anticipationCount: outcome.anticipationCount,
        falseClicks: outcome.falseClicks,
        meanMs: outcome.meanMs,
        bestMs: outcome.bestMs,
        worstMs: outcome.worstMs,
        sdMs: outcome.sdMs,
      });
      setPhase('result');
      void saveDiagnostic({
        validCount: outcome.validCount,
        anticipationCount: outcome.anticipationCount,
        falseClicks: outcome.falseClicks,
        meanMs: outcome.meanMs,
        bestMs: outcome.bestMs,
        worstMs: outcome.worstMs,
        sdMs: outcome.sdMs,
      });
    };
    testHandlersRef.current.onClickResponse = handler;
    return () => {
      delete testHandlersRef.current.onClickResponse;
    };
  }, [saveDiagnostic]);

  const nextTrial = useCallback(() => {
    if (trialIndex >= TRIAL_COUNT) {
      const outcome = computeReactionMetrics({ reactionTimesMs: validTimes, falseClicks });
      setMetrics({
        validCount: outcome.validCount,
        anticipationCount: outcome.anticipationCount,
        falseClicks: outcome.falseClicks,
        meanMs: outcome.meanMs,
        bestMs: outcome.bestMs,
        worstMs: outcome.worstMs,
        sdMs: outcome.sdMs,
      });
      setPhase('result');
      void saveDiagnostic({
        validCount: outcome.validCount,
        anticipationCount: outcome.anticipationCount,
        falseClicks: outcome.falseClicks,
        meanMs: outcome.meanMs,
        bestMs: outcome.bestMs,
        worstMs: outcome.worstMs,
        sdMs: outcome.sdMs,
      });
      return;
    }
    setPhase('waiting');
    const delay = SIGNAL_DELAY_MS + trialIndex * 200;
    timerRef.current = setTimeout(() => {
      signalTimeRef.current = performance.now();
      setPhase('react');
    }, delay);
  }, [trialIndex, validTimes, falseClicks, saveDiagnostic]);

  const handleStart = useCallback(() => {
    if (testHandlersRef.current.onClickResponse) return;
    setTrialIndex(0);
    setValidTimes([]);
    setFalseClicks(0);
    setMetrics(null);
    setError(null);
    setPhase('idle');
    void nextTrial();
  }, [nextTrial]);

  const handleClick = useCallback(() => {
    if (testHandlersRef.current.onClickResponse) return;
    if (phase === 'waiting') {
      // Clicked before signal: false click.
      setFalseClicks(prev => prev + 1);
      clearTimer();
      setTrialIndex(prev => prev + 1);
      void nextTrial();
    } else if (phase === 'react') {
      const reactionMs = performance.now() - signalTimeRef.current;
      clearTimer();
      if (reactionMs >= ANTICIPATION_THRESHOLD_MS) {
        setValidTimes(prev => [...prev, reactionMs]);
      }
      setTrialIndex(prev => prev + 1);
      void nextTrial();
    }
  }, [phase, clearTimer, nextTrial]);

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Click-Response Check</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4">
          <p className="text-sm text-[var(--color-muted)]">
            {TRIAL_COUNT} quick reaction trials. Wait for the signal, then click as fast as you can.
            Clicks before the signal are false clicks; responses under {ANTICIPATION_THRESHOLD_MS}{' '}
            ms are anticipations, excluded from the mean and counted separately.
          </p>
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
            <div className="flex items-center justify-center rounded-lg border-2 border-[var(--color-border)] bg-[var(--color-surface-2)] py-10">
              <p className="text-[var(--color-muted)]">Wait for the signal…</p>
            </div>
          )}
          {phase === 'react' && (
            <button
              type="button"
              onClick={handleClick}
              className="mx-auto rounded-full bg-[var(--color-ok)] px-8 py-4 text-lg font-bold text-white shadow-lg"
              data-testid="diag-click-signal"
            >
              CLICK NOW
            </button>
          )}
          {phase === 'result' && metrics && (
            <>
              <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-4">
                <div className="space-y-1">
                  <p className="text-xs text-[var(--color-muted)]">Mean (ms)</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {metrics.meanMs?.toFixed(0) ?? '—'}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-[var(--color-muted)]">Best (ms)</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {metrics.bestMs?.toFixed(0) ?? '—'}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-[var(--color-muted)]">Worst (ms)</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {metrics.worstMs?.toFixed(0) ?? '—'}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-[var(--color-muted)]">SD (ms)</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {metrics.sdMs?.toFixed(0) ?? '—'}
                  </p>
                </div>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
                <div className="space-y-1">
                  <p className="text-xs text-[var(--color-muted)]">Valid</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {metrics.validCount}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-[var(--color-muted)]">Anticipations</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {metrics.anticipationCount}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-[var(--color-muted)]">False clicks</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {metrics.falseClicks}
                  </p>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
      {error && (
        <div className="rounded border border-[var(--color-danger)]/20 bg-[var(--color-danger)]/10 p-3 text-sm text-[var(--color-danger)]">
          {error}
        </div>
      )}
      {saving && <p className="text-center text-sm text-[var(--color-muted)]">Saving…</p>}
    </section>
  );
}
