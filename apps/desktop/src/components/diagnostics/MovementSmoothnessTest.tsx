import { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeMovementSmoothness, VALORANT_PROFILE } from '@valo-sens-lab/core';
import { testHandlersRef } from './calibrationTestInjector';
import { usePointerLockCapture } from './usePointerLockCapture';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Button } from '../ui/Button';
import { getDataService } from '../../data/appData';
import { useProfileStore } from '../../state/useProfileStore';

const SMOOTHNESS_DURATION_MS = 5000;

export function MovementSmoothnessTest() {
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
    jerkRmsDegPerSec3: number;
    normalizedJerk: number;
    meanSpeedDegPerSec: number;
    pitchDriftDeg: number;
    durationMs: number;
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
      jerkRmsDegPerSec3: number;
      normalizedJerk: number;
      meanSpeedDegPerSec: number;
      pitchDriftDeg: number;
      durationMs: number;
    }) => {
      if (!profile) return;
      setSaving(true);
      try {
        const ds = getDataService();
        await ds.saveDiagnostic(profile.id, 'movement-smoothness', payload);
      } catch (knownError) {
        setError(knownError instanceof Error ? knownError.message : 'Failed to save diagnostic');
      } finally {
        setSaving(false);
      }
    },
    [profile]
  );

  // Test-only: scripted smoothness samples without pointer lock.
  useEffect(() => {
    const handler = (
      samples: readonly {
        readonly tMs: number;
        readonly yawDeg: number;
        readonly pitchDeg: number;
      }[]
    ) => {
      clearTimers();
      setPhase('running');
      const analysis = analyzeMovementSmoothness(Array.from(samples));
      setResult({
        jerkRmsDegPerSec3: analysis.jerkRmsDegPerSec3,
        normalizedJerk: analysis.normalizedJerk,
        meanSpeedDegPerSec: analysis.meanSpeedDegPerSec,
        pitchDriftDeg: analysis.pitchDriftDeg,
        durationMs: analysis.durationMs,
        sampleCount: samples.length,
      });
      setPhase('done');
      void saveDiagnostic({
        jerkRmsDegPerSec3: analysis.jerkRmsDegPerSec3,
        normalizedJerk: analysis.normalizedJerk,
        meanSpeedDegPerSec: analysis.meanSpeedDegPerSec,
        pitchDriftDeg: analysis.pitchDriftDeg,
        durationMs: analysis.durationMs,
      });
    };
    testHandlersRef.current.onMovementSmoothness = handler;
    return () => {
      delete testHandlersRef.current.onMovementSmoothness;
    };
  }, [clearTimers, saveDiagnostic]);

  const deltaPerCount = profile
    ? VALORANT_PROFILE.yawDegPerCount * profile.sens * profile.count_scale
    : 0;

  const finalizeTest = useCallback(() => {
    clearTimers();
    const moves = stop();
    yawRef.current = 0;
    pitchRef.current = 0;
    const samples = moves.map(m => {
      yawRef.current += m.dx * deltaPerCount;
      pitchRef.current += m.dy * deltaPerCount;
      return { tMs: m.t, yawDeg: yawRef.current, pitchDeg: pitchRef.current };
    });
    if (samples.length < 2) {
      setResult({
        jerkRmsDegPerSec3: Number.NaN,
        normalizedJerk: Number.NaN,
        meanSpeedDegPerSec: Number.NaN,
        pitchDriftDeg: Number.NaN,
        durationMs: Math.max(0, performance.now() - startMsRef.current),
        sampleCount: samples.length,
      });
      setPhase('done');
      return;
    }
    try {
      const analysis = analyzeMovementSmoothness(samples);
      const payload = {
        jerkRmsDegPerSec3: analysis.jerkRmsDegPerSec3,
        normalizedJerk: analysis.normalizedJerk,
        meanSpeedDegPerSec: analysis.meanSpeedDegPerSec,
        pitchDriftDeg: analysis.pitchDriftDeg,
        durationMs: analysis.durationMs,
      };
      setResult({ ...payload, sampleCount: samples.length });
      setPhase('done');
      void saveDiagnostic(payload);
    } catch (knownError) {
      setError(
        knownError instanceof Error ? knownError.message : 'Unable to analyze movement samples.'
      );
      setPhase('idle');
    }
  }, [clearTimers, stop, deltaPerCount, saveDiagnostic]);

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
      setElapsedMs(Math.min(SMOOTHNESS_DURATION_MS, performance.now() - startMsRef.current));
    }, 100);

    timerRef.current = setTimeout(() => {
      finalizeTest();
    }, SMOOTHNESS_DURATION_MS);
  }, [profile, clearTimers, start, finalizeTest]);

  const handleStop = useCallback(() => {
    finalizeTest();
  }, [finalizeTest]);

  const displayedError = error ?? captureError;
  const pct = Math.min(100, Math.round((elapsedMs / SMOOTHNESS_DURATION_MS) * 100));

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Movement Smoothness (Jerk Index)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 p-4">
          <p className="text-sm text-[var(--color-muted)]">
            Perform one slow, steady horizontal tracking pass for 5 seconds while pointer-locked.
            Reports jerk index and drift. Movement jitter measured by this test; not a medical
            assessment.
          </p>

          {/* Non-blocking inline pointer-lock capture zone (never covers page while idle) */}
          <div
            ref={containerRef}
            data-testid="diag-smoothness-area"
            className="rounded border border-[var(--color-border)] bg-[var(--color-surface-2)] p-4 text-center text-sm text-[var(--color-muted)]"
          >
            {phase === 'running' ? (
              <div className="space-y-2">
                <p className="font-medium text-[var(--color-text)]">
                  Tracking… move the mouse steadily ({(elapsedMs / 1000).toFixed(1)}s / 5.0s)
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
              <span>Ready to capture real mouse movement.</span>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            {phase === 'idle' && (
              <Button
                variant="primary"
                onClick={handleStart}
                disabled={!profile || saving}
                data-testid="diag-smoothness-start"
              >
                Start 5 s smoothness pass
              </Button>
            )}
            {phase === 'running' && (
              <Button variant="secondary" onClick={handleStop} data-testid="diag-smoothness-stop">
                Stop & show results
              </Button>
            )}
            {phase === 'done' && (
              <Button
                variant="primary"
                onClick={handleStart}
                disabled={!profile || saving}
                data-testid="diag-smoothness-restart"
              >
                Run again
              </Button>
            )}
          </div>

          {phase === 'done' && result && (
            <div className="space-y-3" data-testid="diag-smoothness-results">
              {result.sampleCount < 2 && (
                <p className="text-sm text-[var(--color-warn)]">
                  No mouse movement samples captured ({result.sampleCount} samples). Ensure pointer
                  lock is allowed and move the mouse steadily during the test.
                </p>
              )}
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div>
                  <p className="text-xs text-[var(--color-muted)]">Jerk RMS (°/s³)</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {Number.isFinite(result.jerkRmsDegPerSec3)
                      ? result.jerkRmsDegPerSec3.toFixed(2)
                      : 'Unavailable'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-muted)]">Normalized jerk</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {Number.isFinite(result.normalizedJerk)
                      ? result.normalizedJerk.toFixed(2)
                      : 'Unavailable'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-muted)]">Mean speed (°/s)</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {Number.isFinite(result.meanSpeedDegPerSec)
                      ? result.meanSpeedDegPerSec.toFixed(2)
                      : 'Unavailable'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--color-muted)]">Pitch drift (°)</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {Number.isFinite(result.pitchDriftDeg)
                      ? result.pitchDriftDeg.toFixed(2)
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
          data-testid="diag-smoothness-error"
          className="rounded border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 p-3 text-sm text-[var(--color-danger)]"
        >
          {displayedError}
        </div>
      )}
      {saving && <p className="text-center text-sm text-[var(--color-muted)]">Saving…</p>}
    </section>
  );
}
