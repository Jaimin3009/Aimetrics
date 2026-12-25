import { useCallback, useEffect, useRef, useState } from 'react';
import { computeStabilityMetrics, type Angles, VALORANT_PROFILE } from '@valo-sens-lab/core';
import { testHandlersRef } from './calibrationTestInjector';
import { usePointerLockCapture } from './usePointerLockCapture';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Button } from '../ui/Button';
import { getDataService } from '../../data/appData';
import { useProfileStore } from '../../state/useProfileStore';

const STABILITY_DURATION_MS = 5000;
const TARGET_RADIUS_DEG = 1;

export function StabilityHoldTest() {
  const { activeProfile: profile } = useProfileStore();
  const phaseRef = useRef<'idle' | 'running' | 'done'>('idle');
  const unlockStopRef = useRef<(() => void) | null>(null);
  const {
    containerRef,
    start,
    stop,
    error: captureError,
  } = usePointerLockCapture({
    onUnlock: () => {
      if (phaseRef.current === 'running') {
        unlockStopRef.current?.();
      }
    },
  });
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle');
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [result, setResult] = useState<{
    rmsRadialDeg: number;
    jitterRmsDeg: number;
    driftRmsDeg: number;
    angularStepDeg: number;
    stabilityScore: number;
    meanRadialDeg: number;
    sampleCount: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const yawRef = useRef(0);
  const pitchRef = useRef(0);
  const startMsRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const saveDiagnostic = useCallback(
    async (payload: {
      kind: string;
      rmsRadialDeg: number;
      jitterRmsDeg: number;
      driftRmsDeg: number;
      angularStepDeg: number;
      stabilityScore: number;
      meanRadialDeg: number;
    }) => {
      if (!profile) return;
      setSaving(true);
      try {
        const ds = getDataService();
        await ds.saveDiagnostic(profile.id, payload.kind, payload);
      } catch (knownError) {
        setError(knownError instanceof Error ? knownError.message : 'Failed to save diagnostic');
      } finally {
        setSaving(false);
      }
    },
    [profile]
  );

  // Test-only: scripted stability hold without pointer lock.
  useEffect(() => {
    const handler = (
      samples: readonly {
        readonly tMs: number;
        readonly yawDeg: number;
        readonly pitchDeg: number;
      }[],
      sens: number,
      targetRadiusDeg: number
    ) => {
      clearTimers();
      setPhase('running');
      const startMs = performance.now();
      const analysis = computeStabilityMetrics({
        startMs,
        durationMs: STABILITY_DURATION_MS,
        targetCenter: { yawDeg: 0, pitchDeg: 0 },
        targetRadiusDeg,
        sens,
        yawDegPerCount: VALORANT_PROFILE.yawDegPerCount,
        trajectory: Array.from(samples),
      });
      setResult({
        rmsRadialDeg: analysis.rmsRadialDeg,
        jitterRmsDeg: analysis.jitterRmsDeg,
        driftRmsDeg: analysis.driftRmsDeg,
        angularStepDeg: analysis.angularStepDeg,
        stabilityScore: analysis.stabilityScore,
        meanRadialDeg: analysis.meanRadialDeg,
        sampleCount: samples.length,
      });
      setPhase('done');
      void saveDiagnostic({
        kind: 'stability-hold',
        rmsRadialDeg: analysis.rmsRadialDeg,
        jitterRmsDeg: analysis.jitterRmsDeg,
        driftRmsDeg: analysis.driftRmsDeg,
        angularStepDeg: analysis.angularStepDeg,
        stabilityScore: analysis.stabilityScore,
        meanRadialDeg: analysis.meanRadialDeg,
      });
    };
    testHandlersRef.current.onStabilityHold = handler;
    return () => {
      delete testHandlersRef.current.onStabilityHold;
    };
  }, [clearTimers, saveDiagnostic]);

  const finalizeTest = useCallback(() => {
    clearTimers();
    if (!profile) {
      setPhase('idle');
      return;
    }
    const moves = stop();
    const startMs = startMsRef.current;
    yawRef.current = 0;
    pitchRef.current = 0;
    const samples = moves.map(m => {
      yawRef.current += m.dx * VALORANT_PROFILE.yawDegPerCount * profile.sens * profile.count_scale;
      pitchRef.current +=
        m.dy * VALORANT_PROFILE.yawDegPerCount * profile.sens * profile.count_scale;
      return {
        tMs: Math.max(0, m.t - startMs),
        yawDeg: yawRef.current,
        pitchDeg: pitchRef.current,
      };
    });
    if (samples.length < 2) {
      setResult({
        rmsRadialDeg: Number.NaN,
        jitterRmsDeg: Number.NaN,
        driftRmsDeg: Number.NaN,
        angularStepDeg: Number.NaN,
        stabilityScore: Number.NaN,
        meanRadialDeg: Number.NaN,
        sampleCount: samples.length,
      });
      setPhase('done');
      return;
    }
    try {
      const targetCenter: Angles = { yawDeg: 0, pitchDeg: 0 };
      const analysis = computeStabilityMetrics({
        startMs: 0,
        durationMs: Math.max(100, performance.now() - startMs),
        targetCenter,
        targetRadiusDeg: TARGET_RADIUS_DEG,
        sens: profile.sens,
        yawDegPerCount: VALORANT_PROFILE.yawDegPerCount,
        trajectory: samples,
      });
      const payload = {
        kind: 'stability-hold',
        rmsRadialDeg: analysis.rmsRadialDeg,
        jitterRmsDeg: analysis.jitterRmsDeg,
        driftRmsDeg: analysis.driftRmsDeg,
        angularStepDeg: analysis.angularStepDeg,
        stabilityScore: analysis.stabilityScore,
        meanRadialDeg: analysis.meanRadialDeg,
      };
      setResult({ ...payload, sampleCount: samples.length });
      setPhase('done');
      void saveDiagnostic(payload);
    } catch (knownError) {
      setError(
        knownError instanceof Error ? knownError.message : 'Unable to analyze stability samples.'
      );
      setPhase('idle');
    }
  }, [clearTimers, profile, stop, saveDiagnostic]);

  useEffect(() => {
    unlockStopRef.current = finalizeTest;
  }, [finalizeTest]);

  const handleStart = useCallback(async () => {
    if (!profile) {
      setError('No active profile selected.');
      return;
    }
    clearTimers();
    yawRef.current = 0;
    pitchRef.current = 0;
    setResult(null);
    setError(null);
    setElapsedMs(0);
    setPhase('running');
    startMsRef.current = performance.now();

    try {
      await start();
    } catch (knownError) {
      clearTimers();
      setPhase('idle');
      setError(
        knownError instanceof Error ? knownError.message : 'Unable to lock pointer for this test.'
      );
      return;
    }

    intervalRef.current = setInterval(() => {
      setElapsedMs(Math.min(STABILITY_DURATION_MS, performance.now() - startMsRef.current));
    }, 100);

    timerRef.current = setTimeout(() => {
      finalizeTest();
    }, STABILITY_DURATION_MS);
  }, [profile, clearTimers, start, finalizeTest]);

  const displayedError = error ?? captureError;
  const pct = Math.min(100, Math.round((elapsedMs / STABILITY_DURATION_MS) * 100));

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Stability Hold Check</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 p-4">
          <p className="text-sm text-[var(--color-muted)]">
            Hold the crosshair steady on the center for 5 seconds while pointer-locked. Reports RMS
            radial deviation, jitter RMS, drift RMS, and angular step size. Movement jitter measured
            by this test; not a medical assessment.
          </p>

          <div
            ref={containerRef}
            data-testid="diag-stability-area"
            className="rounded border border-[var(--color-border)] bg-[var(--color-surface-2)] p-4 text-center text-sm text-[var(--color-muted)]"
          >
            {phase === 'running' ? (
              <div className="space-y-2">
                <p className="font-medium text-[var(--color-text)]">
                  Holding… keep the crosshair still ({(elapsedMs / 1000).toFixed(1)}s / 5.0s)
                </p>
                <p className="text-xs text-[var(--color-muted)]">
                  Press Esc to unlock and stop early
                </p>
                <div className="h-2 w-full overflow-hidden rounded bg-black/40">
                  <div
                    className="h-full bg-[var(--color-accent)] transition-[width] duration-100"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            ) : (
              <span>Ready to capture real hold stability.</span>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            {phase === 'idle' && (
              <Button
                variant="primary"
                onClick={handleStart}
                disabled={!profile || saving}
                data-testid="diag-stability-start"
              >
                Start 5 s stability hold
              </Button>
            )}
            {phase === 'running' && (
              <Button variant="secondary" onClick={finalizeTest} data-testid="diag-stability-stop">
                Stop & show results
              </Button>
            )}
            {phase === 'done' && (
              <Button
                variant="primary"
                onClick={handleStart}
                disabled={!profile || saving}
                data-testid="diag-stability-restart"
              >
                Run again
              </Button>
            )}
          </div>

          {phase === 'done' && result && (
            <div className="space-y-3" data-testid="diag-stability-results">
              {result.sampleCount < 2 && (
                <p className="text-sm text-[var(--color-warn)]">
                  No movement samples captured ({result.sampleCount} samples). Make sure pointer
                  lock succeeded to measure real jitter and drift.
                </p>
              )}
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div>
                  <p className="text-xs text-[var(--color-muted)]">RMS radial (°)</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {Number.isFinite(result.rmsRadialDeg)
                      ? result.rmsRadialDeg.toFixed(3)
                      : 'Unavailable'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-muted)]">Jitter RMS (°)</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {Number.isFinite(result.jitterRmsDeg)
                      ? result.jitterRmsDeg.toFixed(3)
                      : 'Unavailable'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-muted)]">Drift RMS (°)</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {Number.isFinite(result.driftRmsDeg)
                      ? result.driftRmsDeg.toFixed(3)
                      : 'Unavailable'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-muted)]">Angular step (°)</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {Number.isFinite(result.angularStepDeg)
                      ? result.angularStepDeg.toFixed(3)
                      : 'Unavailable'}
                  </p>
                </div>
                <div className="col-span-full sm:col-span-2">
                  <p className="text-xs text-[var(--color-muted)]">Stability score (0-100)</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {Number.isFinite(result.stabilityScore)
                      ? result.stabilityScore.toFixed(0)
                      : 'Unavailable'}
                  </p>
                </div>
              </div>
              <p className="text-xs text-[var(--color-muted)]">
                Samples recorded: {result.sampleCount}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
      {displayedError && (
        <div
          role="alert"
          data-testid="diag-stability-error"
          className="rounded border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 p-3 text-sm text-[var(--color-danger)]"
        >
          {displayedError}
        </div>
      )}
      {saving && <p className="text-center text-sm text-[var(--color-muted)]">Saving…</p>}
    </section>
  );
}
