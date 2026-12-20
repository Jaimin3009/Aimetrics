import { edpi, cmPer360, inPer360 } from '@valo-sens-lab/core';
import type { Profile } from '../../../data/schemas';
import type { SwipeDistanceAnalysis } from '@valo-sens-lab/core';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/Card';
import { Button } from '../../ui/Button';

export interface WizardResults {
  readonly idleNoise: { totalCounts: number; countsPerSec: number; hasNoise: boolean } | null;
  readonly swipe: SwipeDistanceAnalysis | null;
  readonly acceleration: {
    slowMean: number;
    fastMean: number;
    diffPct: number;
    flagged: boolean;
    warning: string | null;
  } | null;
  readonly eventRate: {
    medianIntervalMs: number;
    estimatedEventRateHz: number;
    sampleCount: number;
    note: string;
  } | null;
}

export interface SummaryStepProps {
  readonly profile: Profile;
  readonly results: WizardResults;
  readonly countScaleConfirmed: boolean;
  readonly setCountScaleConfirmed: (confirmed: boolean) => void;
  readonly onFinish: () => void;
}

export function SummaryStep({
  profile,
  results,
  countScaleConfirmed,
  setCountScaleConfirmed,
  onFinish,
}: SummaryStepProps) {
  const computedEdpi = edpi(profile.dpi, profile.sens);
  const computedCm360 = cmPer360(profile.dpi, profile.sens);
  const computedIn360 = inPer360(profile.dpi, profile.sens);

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>6 / 6 — Summary & Save</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4">
          <h3 className="text-sm font-semibold text-[var(--color-text)]">Profile check</h3>
          <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
            <div className="space-y-1">
              <p className="text-xs text-[var(--color-muted)]">DPI</p>
              <p className="font-mono font-bold text-[var(--color-text)]">{profile.dpi}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-[var(--color-muted)]">Sensitivity</p>
              <p className="font-mono font-bold text-[var(--color-text)]">{profile.sens}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-[var(--color-muted)]">Current count_scale</p>
              <p className="font-mono font-bold text-[var(--color-text)]">
                {profile.count_scale.toFixed(2)}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-[var(--color-muted)]">eDPI</p>
              <p className="font-mono font-bold text-[var(--color-text)]">
                {computedEdpi.toFixed(0)}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-[var(--color-muted)]">cm/360</p>
              <p className="font-mono font-bold text-[var(--color-text)]">
                {computedCm360.toFixed(2)} cm
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-[var(--color-muted)]">in/360</p>
              <p className="font-mono font-bold text-[var(--color-text)]">
                {computedIn360.toFixed(2)} in
              </p>
            </div>
          </div>

          {results.idleNoise && (
            <>
              <h3 className="mt-4 text-sm font-semibold text-[var(--color-text)]">
                Idle noise (3 s)
              </h3>
              <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
                <div className="space-y-1">
                  <p className="text-xs text-[var(--color-muted)]">Total counts</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {results.idleNoise.totalCounts}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-[var(--color-muted)]">Counts/sec</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {results.idleNoise.countsPerSec.toFixed(2)}
                  </p>
                </div>
              </div>
            </>
          )}

          {results.swipe && (
            <>
              <h3 className="mt-4 text-sm font-semibold text-[var(--color-text)]">
                Swipe distance
              </h3>
              <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
                <div className="space-y-1">
                  <p className="text-xs text-[var(--color-muted)]">Mean measured DPI</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {results.swipe.meanMeasuredDpi.toFixed(0)}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-[var(--color-muted)]">Deviation</p>
                  <p className="font-mono font-bold text-[var(--color-text)]">
                    {results.swipe.deviationPct.toFixed(1)}%
                  </p>
                </div>
              </div>
            </>
          )}

          {results.acceleration && (
            <>
              <h3 className="mt-4 text-sm font-semibold text-[var(--color-text)]">
                Acceleration check
              </h3>
              <p className="text-sm text-[var(--color-muted)]">
                Difference: {results.acceleration.diffPct.toFixed(1)}% —{' '}
                {results.acceleration.flagged
                  ? 'possible acceleration/smoothing'
                  : 'no significant acceleration'}
                .
              </p>
            </>
          )}

          {results.eventRate && (
            <>
              <h3 className="mt-4 text-sm font-semibold text-[var(--color-text)]">
                Event-rate estimate
              </h3>
              <p className="text-sm text-[var(--color-muted)]">
                {results.eventRate.estimatedEventRateHz} Hz (median interval{' '}
                {results.eventRate.medianIntervalMs} ms).{' '}
                <span className="text-[var(--color-muted)] italic">{results.eventRate.note}</span>
              </p>
            </>
          )}

          {results.swipe &&
            results.swipe.needsScaleAdjustment &&
            results.swipe.suggestedCountScale &&
            results.swipe.suggestedCountScale !== 1 && (
              <div className="mt-3 rounded border border-[var(--color-warn)] bg-[var(--color-warn)]/10 p-3">
                <p className="text-sm font-medium text-[var(--color-warn)]">
                  Deviation &gt; 5%. Suggested count_scale ={' '}
                  {results.swipe.suggestedCountScale.toFixed(3)}
                  (enteredDPI / measuredDPI).
                </p>
                <label className="mt-2 flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={countScaleConfirmed}
                    onChange={() => setCountScaleConfirmed(!countScaleConfirmed)}
                    data-testid="wizard-summary-confirm-scale"
                  />
                  <span className="text-sm text-[var(--color-text)]">
                    Yes, apply this count_scale to my profile (explicit opt-in)
                  </span>
                </label>
                <p className="mt-1 text-xs text-[var(--color-muted)]">
                  Your profile.count_scale will NOT be changed unless you confirm above.
                </p>
              </div>
            )}
        </CardContent>
      </Card>

      <div className="flex flex-col justify-end gap-3 sm:flex-row">
        <Button variant="secondary" onClick={onFinish} data-testid="wizard-save-finish">
          Save & Finish
        </Button>
      </div>
    </section>
  );
}
