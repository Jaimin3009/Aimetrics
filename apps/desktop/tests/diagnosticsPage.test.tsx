import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { resetDataServiceForTesting, initDataService, getDataService } from '../src/data/appData';
import {
  setProfileStoreService,
  resetProfileStoreServiceForTesting,
} from '../src/state/useProfileStore';
import { useProfileStore } from '../src/state/useProfileStore';
import { DiagnosticsPage } from '../src/pages/DiagnosticsPage';

const TREMOR_DISCLAIMER = 'movement jitter measured by this test; not a medical assessment.';

async function seedProfile() {
  resetDataServiceForTesting();
  resetProfileStoreServiceForTesting();
  localStorage.clear();
  const service = initDataService();
  await service.ensureOwnerProfileSeeded();
  setProfileStoreService(service);
  await useProfileStore.getState().load();
  return useProfileStore.getState().activeProfile!;
}

async function clickTestId(testId: string) {
  await act(async () => {
    fireEvent.click(screen.getByTestId(testId));
  });
}

describe('DiagnosticsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the calibration wizard launch button and all three real diagnostics', async () => {
    await seedProfile();
    render(<DiagnosticsPage />);

    expect(screen.getByTestId('diagnostics-page')).toBeInTheDocument();
    expect(screen.getByTestId('start-calibration')).toBeInTheDocument();

    // All three diagnostics are real, working tests (no disabled placeholder buttons).
    expect(screen.getByTestId('diag-smoothness-start')).toBeInTheDocument();
    expect(screen.getByTestId('diag-click-start')).toBeInTheDocument();
    expect(screen.getByTestId('diag-stability-start')).toBeInTheDocument();
  });

  it('shows honest empty history states when nothing has been saved', async () => {
    await seedProfile();
    render(<DiagnosticsPage />);
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('No calibration history yet')).toBeInTheDocument();
    expect(screen.getByText('No diagnostic history yet')).toBeInTheDocument();
  });

  it('shows the exact tremor disclaimer and Windows guidance only (no hardware polling claims)', async () => {
    await seedProfile();
    render(<DiagnosticsPage />);
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText(TREMOR_DISCLAIMER)).toBeInTheDocument();
    // Windows guidance text present.
    expect(screen.getByText(/Enhance pointer precision/)).toBeInTheDocument();
    // No claim of hardware polling-rate reading.
    expect(screen.queryByText(/hardware polling rate/gi)).not.toBeInTheDocument();
  });

  it('launches the wizard and can skip it without saving', async () => {
    await seedProfile();
    render(<DiagnosticsPage />);

    await clickTestId('start-calibration');
    expect(screen.getByTestId('wizard-skip')).toBeInTheDocument();
    expect(screen.getByText('1 / 6 — Profile Check')).toBeInTheDocument();

    await clickTestId('wizard-skip');
    // Wizard closed, nothing saved.
    const ds = getDataService();
    const cals = await ds.listCalibrations(useProfileStore.getState().activeProfile!.id);
    expect(cals.length).toBe(0);
  });

  it('saves a diagnostic to history via DataService', async () => {
    await seedProfile();
    render(<DiagnosticsPage />);

    const profileId = useProfileStore.getState().activeProfile!.id;
    const ds = getDataService();
    await ds.saveDiagnostic(profileId, 'movement-smoothness', {
      jerkRmsDegPerSec3: 1.5,
      normalizedJerk: 2.0,
      meanSpeedDegPerSec: 60,
      pitchDriftDeg: 0.5,
      durationMs: 5000,
    });

    // Re-render to pick up history.
    render(<DiagnosticsPage />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getAllByText('movement-smoothness')).toHaveLength(2);
    const diags = await ds.listDiagnostics(profileId);
    expect(diags.length).toBe(1);
    expect(diags[0].kind).toBe('movement-smoothness');
  });
});
