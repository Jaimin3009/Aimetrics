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
  const { containerRef, start, stop } = usePointerLockCapture();
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [result, setResult] = useState<{
    rmsRadialDeg: number;
    jitterRmsDeg: number;
    driftRmsDeg: number;
    angularStepDeg: number;
    stabilityScore: number;
    meanRadialDeg: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const samplesRef = useRef<
    { readonly tMs: number; readonly yawDeg: number; readonly pitchDeg: number }[]
  >([]);
  const yawRef = useRef(0);
  const pitchRef = useRef(0);
  const startMsRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  useEffect(() => () => clearTimer(), [clearTimer]);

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
  }, [saveDiagnostic]);

  const handleStart = useCallback(async () => {
    if (testHandlersRef.current.onStabilityHold) return;
    if (!profile) return;
    samplesRef.current = [];
    yawRef.current = 0;
    pitchRef.current = 0;
    startMsRef.current = performance.now();
    setPhase('running');
    setResult(null);
    setError(null);
    await start();
    timerRef.current = setTimeout(() => {
      const moves = stop();
      const startMs = startMsRef.current;
      const samples = moves.map(m => {
        yawRef.current +=
          m.dx * VALORANT_PROFILE.yawDegPerCount * profile.sens * profile.count_scale;
        pitchRef.current +=
          m.dy * VALORANT_PROFILE.yawDegPerCount * profile.sens * profile.count_scale;
        return { tMs: m.t - startMs, yawDeg: yawRef.current, pitchDeg: pitchRef.current };
      });
      samplesRef.current = samples;
      const targetCenter: Angles = { yawDeg: 0, pitchDeg: 0 };
      const analysis = computeStabilityMetrics({
        startMs,
        durationMs: STABILITY_DURATION_MS,
        targetCenter,
        targetRadiusDeg: TARGET_RADIUS_DEG,
        sens: profile.sens,
        yawDegPerCount: VALORANT_PROFILE.yawDegPerCount,
        trajectory: samples,
      });
      setResult({
        rmsRadialDeg: analysis.rmsRadialDeg,
        jitterRmsDeg: analysis.jitterRmsDeg,
        driftRmsDeg: analysis.driftRmsDeg,
        angularStepDeg: analysis.angularStepDeg,
        stabilityScore: analysis.stabilityScore,
        meanRadialDeg: analysis.meanRadialDeg,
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
    }, STABILITY_DURATION_MS);
  }, [start, stop, profile, saveDiagnostic]);

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Stability Hold Check</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4">
          <p className="text-sm text-[var(--color-muted)]">
            Hold the crosshair steady on the center for 5 seconds while pointer-locked. Reports RMS
            radial deviation, jitter RMS, drift RMS, and angular step size. Movement jitter measured
            by this test; not a medical assessment.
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
                data-testid="diag-stability-start"
              >
                Start 5 s stability hold
              </Button>
            </>
          )}
          {phase === 'running' && (
            <>
              <p className="text-sm font-medium text-[var(--color-text)]">
                Holding… keep the crosshair still.
              </p>
              <div
                ref={containerRef}
                className="pointer-events-none fixed inset-0 z-50 bg-black/30 backdrop-blur-sm"
                aria-hidden="true"
              />
            </>
          )}
          {phase === 'done' && result && (
            <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-4">
              <div className="space-y-1">
                <p className="text-xs text-[var(--color-muted)]">RMS radial (°)</p>
                <p className="font-mono font-bold text-[var(--color-text)]">
                  {result.rmsRadialDeg.toFixed(3)}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-[var(--color-muted)]">Jitter RMS (°)</p>
                <p className="font-mono font-bold text-[var(--color-text)]">
                  {result.jitterRmsDeg.toFixed(3)}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-[var(--color-muted)]">Drift RMS (°)</p>
                <p className="font-mono font-bold text-[var(--color-text)]">
                  {result.driftRmsDeg.toFixed(3)}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-[var(--color-muted)]">Angular step (°)</p>
                <p className="font-mono font-bold text-[var(--color-text)]">
                  {result.angularStepDeg.toFixed(3)}
                </p>
              </div>
              <div className="col-span-full space-y-1 sm:col-span-2">
                <p className="text-xs text-[var(--color-muted)]">Stability score (0-100)</p>
                <p className="font-mono font-bold text-[var(--color-text)]">
                  {result.stabilityScore.toFixed(0)}
                </p>
              </div>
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
