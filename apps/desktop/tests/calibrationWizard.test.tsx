import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { cmPer360, inPer360 } from '@valo-sens-lab/core';
import { createSessionEngine, GRIDSHOT_MODE, type SessionConfig } from '@valo-sens-lab/engine';
import { resetDataServiceForTesting, initDataService, getDataService } from '../src/data/appData';
import {
  setProfileStoreService,
  resetProfileStoreServiceForTesting,
} from '../src/state/useProfileStore';
import { useProfileStore } from '../src/state/useProfileStore';
import { CalibrationWizard } from '../src/components/diagnostics/CalibrationWizard';
import { testHandlersRef } from '../src/components/diagnostics/calibrationTestInjector';

function countsForDpi(dpi: number, distanceCm: number): number {
  return dpi * (distanceCm / 2.54);
}

async function seedProfile(dpi = 800, sens = 0.17, countScale = 1.0) {
  resetDataServiceForTesting();
  resetProfileStoreServiceForTesting();
  localStorage.clear();
  const service = initDataService();
  await service.ensureOwnerProfileSeeded();
  const owner = (await service.listProfiles())[0]!;
  await service.updateProfile(owner.id, { dpi, sens, count_scale: countScale });
  setProfileStoreService(service);
  await useProfileStore.getState().load();
  return useProfileStore.getState().activeProfile!;
}

function activeProfileCountScale(): number {
  const p = useProfileStore.getState().activeProfile;
  return p ? p.count_scale : -1;
}

async function clickRole(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
}

async function clickTestId(testId: string) {
  await act(async () => {
    fireEvent.click(screen.getByTestId(testId));
  });
}

async function injectIdly() {
  await act(async () => {
    testHandlersRef.current.onIdleNoise([], 3000);
  });
}

async function injectSwipe(reps: { readonly distanceCm: number; readonly counts: number }[]) {
  await act(async () => {
    testHandlersRef.current.onSwipeReps(reps);
  });
}

async function injectAccel(slow: number[], fast: number[]) {
  await act(async () => {
    testHandlersRef.current.onAcceleration(slow, fast);
  });
}

async function injectEvents(timestamps: number[]) {
  await act(async () => {
    testHandlersRef.current.onEventRate(timestamps);
  });
}

function exact800Reps() {
  return [
    { distanceCm: 10, counts: countsForDpi(800, 10) },
    { distanceCm: 10, counts: countsForDpi(800, 10) },
    { distanceCm: 10, counts: countsForDpi(800, 10) },
    { distanceCm: 20, counts: countsForDpi(800, 20) },
    { distanceCm: 20, counts: countsForDpi(800, 20) },
    { distanceCm: 20, counts: countsForDpi(800, 20) },
  ];
}

function highDpiReps(measuredDpi: number) {
  return [
    { distanceCm: 10, counts: countsForDpi(measuredDpi, 10) },
    { distanceCm: 10, counts: countsForDpi(measuredDpi, 10) },
    { distanceCm: 10, counts: countsForDpi(measuredDpi, 10) },
    { distanceCm: 20, counts: countsForDpi(measuredDpi, 20) },
    { distanceCm: 20, counts: countsForDpi(measuredDpi, 20) },
    { distanceCm: 20, counts: countsForDpi(measuredDpi, 20) },
  ];
}

describe('Calibration Wizard (count_scale opt-in)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows profile check values computed from @valo-sens-lab/core', async () => {
    await seedProfile(800, 0.17, 1.0);
    render(<CalibrationWizard onClose={vi.fn()} />);

    expect(screen.getByText('1 / 6 — Profile Check')).toBeInTheDocument();
    expect(screen.getByText('800')).toBeInTheDocument(); // DPI
    expect(screen.getByText('0.17')).toBeInTheDocument(); // sens
    expect(screen.getByText('1.00')).toBeInTheDocument(); // count_scale
    expect(screen.getByText('136')).toBeInTheDocument(); // eDPI
    expect(screen.getByText(`${cmPer360(800, 0.17).toFixed(2)} cm`)).toBeInTheDocument();
    expect(screen.getByText(`${inPer360(800, 0.17).toFixed(2)} in`)).toBeInTheDocument();
    await clickRole('Next: Idle Noise Test');
  });

  it('completes all 6 steps without modifying count_scale when not confirmed', async () => {
    await seedProfile(800, 0.17, 1.0);
    render(<CalibrationWizard onClose={vi.fn()} />);

    await clickRole('Next: Idle Noise Test');

    // Step 2 idle noise: inject zero counts -> done
    await clickTestId('wizard-idle-start');
    await injectIdly();
    await clickTestId('wizard-idle-complete');

    // Step 3 swipe distance: exact 800 DPI -> no adjustment, no start button in test mode
    await injectSwipe(exact800Reps());
    await clickTestId('wizard-swipe-complete');

    // count_scale must NOT have changed (no confirmation)
    expect(activeProfileCountScale()).toBe(1.0);

    // Step 4 acceleration: not flagged
    await injectAccel([100, 100, 100], [100, 100, 100]);
    await clickTestId('wizard-accel-complete');

    // Step 5 event rate
    await clickTestId('wizard-eventrate-start');
    await injectEvents([0, 8, 16, 24, 32]);
    await clickTestId('wizard-eventrate-complete');

    // Step 6 summary: count_scale not applied, save
    expect(screen.getByText('6 / 6 — Summary & Save')).toBeInTheDocument();
    expect(activeProfileCountScale()).toBe(1.0);

    await clickTestId('wizard-save-finish');

    // Calibration persisted
    const ds = getDataService();
    const cals = await ds.listCalibrations(useProfileStore.getState().activeProfile!.id);
    expect(cals.length).toBe(1);
    expect(cals[0].kind).toBe('wizard');

    // count_scale still NOT changed after save (no confirmation)
    expect(activeProfileCountScale()).toBe(1.0);
  });

  it('applies count_scale only after explicit opt-in confirmation', async () => {
    await seedProfile(800, 0.17, 1.0);
    render(<CalibrationWizard onClose={vi.fn()} />);

    await clickRole('Next: Idle Noise Test');
    await clickTestId('wizard-idle-start');
    await injectIdly();
    await clickTestId('wizard-idle-complete');

    // Swipe: measured DPI 10% high (880) -> suggestedCountScale = 800/880, needs confirmation
    const suggested = 800 / 880;
    await injectSwipe(highDpiReps(880));
    await clickTestId('wizard-swipe-complete');

    // Not confirmed yet: count_scale unchanged
    expect(activeProfileCountScale()).toBe(1.0);

    // Step 4: acceleration check (not flagged)
    await injectAccel([100, 100, 100], [100, 100, 100]);
    await clickTestId('wizard-accel-complete');

    // Step 5: event rate
    await clickTestId('wizard-eventrate-start');
    await injectEvents([0, 8, 16, 24, 32]);
    await clickTestId('wizard-eventrate-complete');

    // Step 6: summary — confirm via checkbox
    await clickTestId('wizard-summary-confirm-scale');
    expect(screen.getByText('6 / 6 — Summary & Save')).toBeInTheDocument();

    await clickTestId('wizard-save-finish');

    // count_scale now updated to suggested value
    expect(activeProfileCountScale()).toBeCloseTo(suggested, 6);

    const ds = getDataService();
    const cals = await ds.listCalibrations(useProfileStore.getState().activeProfile!.id);
    expect(cals.length).toBe(1);
    const result = cals[0].result as {
      readonly appliedCountScale?: number;
      readonly countScaleConfirmed?: boolean;
    };
    expect(result.appliedCountScale).toBeCloseTo(suggested, 6);
    expect(result.countScaleConfirmed).toBe(true);
  });

  it('wizard can be skipped (no persistence, no profile modification)', async () => {
    await seedProfile(800, 0.17, 1.0);
    render(<CalibrationWizard onClose={vi.fn()} />);

    await clickTestId('wizard-skip');

    expect(activeProfileCountScale()).toBe(1.0);
    const ds = getDataService();
    const cals = await ds.listCalibrations(useProfileStore.getState().activeProfile!.id);
    expect(cals.length).toBe(0);
  });
});

describe('SessionEngine countScale proportionality', () => {
  it('countScale 0.5 produces half the angular rotation of countScale 1.0', () => {
    const baseConfig: SessionConfig = {
      modeId: 'gridshot',
      seed: 1,
      sens: 1.0,
      countScale: 1.0,
      hfovDeg: 103,
      invertY: false,
      durationMs: 5000,
      refreshHz: 60,
      countdownMs: 0,
      inputMode: 'unadjusted',
    };

    const eng1 = createSessionEngine(baseConfig, GRIDSHOT_MODE);
    eng1.start(0);
    eng1.tick(0);
    eng1.handleInput({ type: 'move', t: 0, dx: 100, dy: 0 });
    const rotation1 = eng1.getState(0).yawDeg;

    const eng2 = createSessionEngine({ ...baseConfig, countScale: 0.5 }, GRIDSHOT_MODE);
    eng2.start(0);
    eng2.tick(0);
    eng2.handleInput({ type: 'move', t: 0, dx: 100, dy: 0 });
    const rotation2 = eng2.getState(0).yawDeg;

    expect(rotation1).toBeCloseTo(0.07 * 100, 6); // 7 deg
    expect(rotation2).toBeCloseTo(rotation1 / 2, 6);
  });
});
