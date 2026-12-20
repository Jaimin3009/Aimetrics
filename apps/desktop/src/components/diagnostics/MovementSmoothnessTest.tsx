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
  const { containerRef, start, stop } = usePointerLockCapture();
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [result, setResult] = useState<{
    jerkRmsDegPerSec3: number;
    normalizedJerk: number;
    meanSpeedDegPerSec: number;
    pitchDriftDeg: number;
    durationMs: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const samplesRef = useRef<
    { readonly tMs: number; readonly yawDeg: number; readonly pitchDeg: number }[]
  >([]);
  const yawRef = useRef(0);
  const pitchRef = useRef(0);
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
      setPhase('running');
      const analysis = analyzeMovementSmoothness(Array.from(samples));
      setResult({
        jerkRmsDegPerSec3: analysis.jerkRmsDegPerSec3,
        normalizedJerk: analysis.normalizedJerk,
        meanSpeedDegPerSec: analysis.meanSpeedDegPerSec,
        pitchDriftDeg: analysis.pitchDriftDeg,
        durationMs: analysis.durationMs,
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
  }, [saveDiagnostic]);

  const deltaPerCount = profile
    ? VALORANT_PROFILE.yawDegPerCount * profile.sens * profile.count_scale
    : 0;

  const handleStart = useCallback(async () => {
    if (testHandlersRef.current.onMovementSmoothness) {
      return;
    }
    if (!profile) return;
    samplesRef.current = [];
    yawRef.current = 0;
    pitchRef.current = 0;
    setPhase('running');
    setResult(null);
    setError(null);
    await start();
    timerRef.current = setTimeout(() => {
      const moves = stop();
      const samples = moves.map(m => {
        yawRef.current += m.dx * deltaPerCount;
        pitchRef.current += m.dy * deltaPerCount;
        return { tMs: m.t, yawDeg: yawRef.current, pitchDeg: pitchRef.current };
      });
      samplesRef.current = samples;
      const analysis = analyzeMovementSmoothness(samples);
      setResult({
        jerkRmsDegPerSec3: analysis.jerkRmsDegPerSec3,
        normalizedJerk: analysis.normalizedJerk,
        meanSpeedDegPerSec: analysis.meanSpeedDegPerSec,
        pitchDriftDeg: analysis.pitchDriftDeg,
        durationMs: analysis.durationMs,
      });
      setPhase('done');
      void saveDiagnostic({
        jerkRmsDegPerSec3: analysis.jerkRmsDegPerSec3,
        normalizedJerk: analysis.normalizedJerk,
        meanSpeedDegPerSec: analysis.meanSpeedDegPerSec,
        pitchDriftDeg: analysis.pitchDriftDeg,
        durationMs: analysis.durationMs,
      });
    }, SMOOTHNESS_DURATION_MS);
  }, [start, stop, profile, deltaPerCount, saveDiagnostic]);

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Movement Smoothness (Jerk Index)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4">
          <p className="text-sm text-[var(--color-muted)]">
            Perform one slow, steady horizontal tracking pass for 5 seconds while pointer-locked.
            Reports jerk index and drift. Movement jitter measured by this test; not a medical
            assessment.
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
                onClick={handleStart}
                disabled={!profile || saving}
                data-testid="diag-smoothness-start"
              >
                Start 5 s smoothness pass
              </Button>
            </>
          )}
          {phase === 'running' && (
            <>
              <p className="text-sm font-medium text-[var(--color-text)]">
                Tracking… move the mouse steadily.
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
              <p className="text-sm text-[var(--color-muted)]">Jerk RMS (°/s³)</p>
              <p className="font-mono font-bold text-[var(--color-text)]">
                {result.jerkRmsDegPerSec3.toFixed(2)}
              </p>
              <p className="text-sm text-[var(--color-muted)]">Normalized jerk</p>
              <p className="font-mono font-bold text-[var(--color-text)]">
                {result.normalizedJerk.toFixed(2)}
              </p>
              <p className="text-sm text-[var(--color-muted)]">Mean speed (°/s)</p>
              <p className="font-mono font-bold text-[var(--color-text)]">
                {result.meanSpeedDegPerSec.toFixed(2)}
              </p>
              <p className="text-sm text-[var(--color-muted)]">Pitch drift (°)</p>
              <p className="font-mono font-bold text-[var(--color-text)]">
                {result.pitchDriftDeg.toFixed(2)}
              </p>
            </div>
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
