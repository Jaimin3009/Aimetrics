import { useCallback, useEffect, useState } from 'react';
import { edpi } from '@valo-sens-lab/core';
import { useProfileStore } from '../../state/useProfileStore';
import { getDataService } from '../../data/appData';
import {
  attachCalibrationTestInjector,
  detachCalibrationTestInjector,
} from './calibrationTestInjector';
import { ProfileCheckStep } from './steps/ProfileCheckStep';
import { IdleNoiseStep } from './steps/IdleNoiseStep';
import { SwipeDistanceStep } from './steps/SwipeDistanceStep';
import { AccelerationStep } from './steps/AccelerationStep';
import { EventRateStep } from './steps/EventRateStep';
import { SummaryStep, type WizardResults } from './steps/SummaryStep';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';

const STEP_COUNT = 6;

export interface CalibrationWizardProps {
  readonly onClose: () => void;
  readonly onSkip?: () => void;
}

export function CalibrationWizard({ onClose, onSkip }: CalibrationWizardProps) {
  const { activeProfile, updateProfile } = useProfileStore();
  const [step, setStep] = useState(0);
  const [results, setResults] = useState<WizardResults>({
    idleNoise: null,
    swipe: null,
    acceleration: null,
    eventRate: null,
  });
  const [countScaleConfirmed, setCountScaleConfirmed] = useState(false);
  const [suggestedCountScale, setSuggestedCountScale] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Attach the test-only injector while mounted (dev/test only, env-guarded).
  useEffect(() => {
    attachCalibrationTestInjector(
      () => setCountScaleConfirmed(true),
      () => {
        setSaved(true);
        setError(null);
      }
    );
    return () => {
      detachCalibrationTestInjector();
    };
  }, []);

  const currentProfile = activeProfile;

  const handleSkip = useCallback(() => {
    setSaved(true);
    onSkip?.();
  }, [onSkip]);

  const handleSave = useCallback(async () => {
    if (!currentProfile) return;
    setSaving(true);
    setError(null);
    try {
      // Only update profile.count_scale if the user explicitly confirmed,
      // and do it BEFORE saving so the stored calibration reflects the
      // applied count_scale.
      if (countScaleConfirmed && suggestedCountScale && suggestedCountScale > 0) {
        await updateProfile(currentProfile.id, { count_scale: suggestedCountScale });
      }

      const updatedProfile = useProfileStore.getState().activeProfile ?? currentProfile;

      const ds = getDataService();
      await ds.saveCalibration(currentProfile.id, 'wizard', {
        dpi: updatedProfile.dpi,
        sens: updatedProfile.sens,
        count_scale: updatedProfile.count_scale,
        eDPI: edpi(updatedProfile.dpi, updatedProfile.sens),
        idleNoise: results.idleNoise,
        swipe: results.swipe,
        acceleration: results.acceleration,
        eventRate: results.eventRate,
        countScaleConfirmed,
        suggestedCountScale,
        appliedCountScale: countScaleConfirmed ? (suggestedCountScale ?? null) : null,
      });

      setSaved(true);
    } catch (knownError) {
      setError(knownError instanceof Error ? knownError.message : 'Failed to save calibration');
      setSaving(false);
    }
  }, [currentProfile, results, countScaleConfirmed, suggestedCountScale, updateProfile]);

  if (!currentProfile) {
    return (
      <Card>
        <CardContent className="p-4">
          <EmptyState
            title="No active profile"
            description="Select or create a profile before running the calibration wizard."
          />
        </CardContent>
      </Card>
    );
  }

  const isDone = saved;

  if (isDone) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Calibration complete</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4">
          <p className="text-sm text-[var(--color-ok)]">Results saved to calibration history.</p>
          {countScaleConfirmed && suggestedCountScale && (
            <p className="text-sm text-[var(--color-text)]">
              Profile count_scale updated to {suggestedCountScale.toFixed(3)}.
            </p>
          )}
          <button type="button" onClick={onClose} className="btn btn-primary">
            Close
          </button>
        </CardContent>
      </Card>
    );
  }

  const stepTitle = [
    'Profile Check',
    'Idle Noise Test',
    'Swipe Distance Test',
    'Acceleration Check',
    'Event-Rate Estimate',
    'Summary & Save',
  ][step];

  return (
    <Card className="max-w-2xl">
      <CardHeader className="flex items-center justify-between gap-2">
        <div>
          <CardTitle>{stepTitle}</CardTitle>
          <p className="text-xs text-[var(--color-muted)]">
            Step {step + 1} of {STEP_COUNT}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSkip}
            className="btn btn-ghost text-xs"
            data-testid="wizard-skip"
          >
            Skip wizard
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost text-xs"
            aria-label="Close calibration wizard"
          >
            ✕
          </button>
        </div>
      </CardHeader>
      <CardContent className="p-6">
        {step === 0 && <ProfileCheckStep profile={currentProfile} onNext={() => setStep(1)} />}
        {step === 1 && (
          <IdleNoiseStep
            onComplete={res => {
              setResults(prev => ({ ...prev, idleNoise: res }));
              setStep(2);
            }}
          />
        )}
        {step === 2 && (
          <SwipeDistanceStep
            enteredDpi={currentProfile.dpi}
            onComplete={(analysis, confirmed) => {
              setResults(prev => ({ ...prev, swipe: analysis }));
              if (
                analysis.needsScaleAdjustment &&
                analysis.suggestedCountScale &&
                analysis.suggestedCountScale !== 1
              ) {
                setSuggestedCountScale(analysis.suggestedCountScale);
                setCountScaleConfirmed(!!confirmed);
              }
              setStep(3);
            }}
          />
        )}
        {step === 3 && (
          <AccelerationStep
            onComplete={res => {
              setResults(prev => ({ ...prev, acceleration: res }));
              setStep(4);
            }}
          />
        )}
        {step === 4 && (
          <EventRateStep
            onComplete={res => {
              setResults(prev => ({ ...prev, eventRate: res }));
              setStep(5);
            }}
          />
        )}
        {step === 5 && (
          <SummaryStep
            profile={currentProfile}
            results={results}
            countScaleConfirmed={countScaleConfirmed}
            setCountScaleConfirmed={setCountScaleConfirmed}
            onFinish={handleSave}
          />
        )}
      </CardContent>
      {error && (
        <div className="rounded border border-[var(--color-danger)]/20 bg-[var(--color-danger)]/10 p-3 text-sm text-[var(--color-danger)]">
          {error}
        </div>
      )}
      {saving && <p className="text-center text-sm text-[var(--color-muted)]">Saving…</p>}
    </Card>
  );
}
