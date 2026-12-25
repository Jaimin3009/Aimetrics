import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { CoachPage } from '../src/pages/CoachPage';
import { syncMockTracker } from '../src/components/tracker/trackerService';
import {
  getDataService,
  initDataService,
  makeTrainingConfigHash,
  resetDataServiceForTesting,
} from '../src/data/appData';
import { useProfileStore, resetProfileStoreServiceForTesting } from '../src/state/useProfileStore';

function TrainingProbe() {
  const location = useLocation();
  return <div data-testid="training-probe">{location.pathname + location.search}</div>;
}

async function setupService(weaknesses?: string[]) {
  resetDataServiceForTesting();
  resetProfileStoreServiceForTesting();
  localStorage.clear();
  const service = initDataService();
  const { profile } = await service.ensureOwnerProfileSeeded();
  const updated =
    weaknesses !== undefined ? await service.updateProfile(profile.id, { weaknesses }) : profile;
  useProfileStore.setState({ activeProfile: updated, profiles: [updated], isLoading: false });
  return { service, profile: updated };
}

function renderCoach() {
  return render(
    <MemoryRouter initialEntries={['/coach']}>
      <Routes>
        <Route path="/coach" element={<CoachPage />} />
        <Route path="/training" element={<TrainingProbe />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('CoachPage', () => {
  beforeEach(() => {
    resetDataServiceForTesting();
    resetProfileStoreServiceForTesting();
    localStorage.clear();
  });

  it('shows not enough data yet guard, 15-min plan, and disabled Stage 1 LLM stub with 0 sessions', async () => {
    await setupService([]);
    renderCoach();

    await waitFor(() => expect(screen.getByTestId('coach-page')).toBeInTheDocument());
    expect(screen.getByTestId('coach-card-insufficient-data')).toBeInTheDocument();
    expect(screen.getByText('15-Minute Adaptive Plan')).toBeInTheDocument();
    expect(screen.getByTestId('llm-stub-card')).toHaveTextContent(
      'Disabled in Stage 1 — offline only'
    );
    expect(
      screen.getByRole('button', { name: 'Enable LLM Explanations (disabled)' })
    ).toBeDisabled();
    expect(screen.getByTestId('daily-streak-badge')).toHaveTextContent('No active streak yet');
  });

  it('applies +1 min Stability bonus for shaky crosshair weakness and persists block completion', async () => {
    await setupService(['Shaky crosshair']);
    renderCoach();

    await waitFor(() => expect(screen.getByTestId('daily-plan-panel')).toBeInTheDocument());
    expect(screen.getByText('16-Minute Adaptive Plan')).toBeInTheDocument();
    expect(screen.getByText('+1m Stability focus')).toBeInTheDocument();

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(6);
    for (const box of checkboxes) {
      fireEvent.click(box);
    }

    await waitFor(() =>
      expect(screen.getByTestId('daily-streak-badge')).toHaveTextContent('1 day completed.')
    );

    // Change duration budget to 10m
    fireEvent.click(screen.getByRole('button', { name: '10m' }));
    expect(screen.getByText('10-Minute Adaptive Plan')).toBeInTheDocument();
  });

  it('renders trend and Sensitivity Lab cards and launches mode route', async () => {
    const { service, profile } = await setupService([]);
    for (const score of [50, 65, 80]) {
      await service.saveTrainingSession({
        profileId: profile.id,
        mode: 'flick',
        sensUsed: 0.2,
        hfovDeg: 103,
        inputMode: 'unadjusted',
        refreshHz: 144,
        seed: 1,
        durationMs: 60000,
        pausedMs: 0,
        lowFps: false,
        engineVersion: '0.1.0',
        appVersion: '0.1.0',
        score,
        accuracy: score,
        trials: [],
        configHash: makeTrainingConfigHash({ modeId: 'flick', durationMs: 60000, sens: 0.2 }),
      });
    }
    await getDataService().saveSensRunResult({
      profileId: profile.id,
      preset: 'quick',
      candidates: [0.16, 0.18],
      blind: true,
      rounds: 3,
      weights: { flick: 20, micro: 20, stability: 25, tracking: 15, firstShot: 15, consistency: 5 },
      order: [[0, 1]],
      labelMap: { A: 0.16, B: 0.18 },
      status: 'completed',
      blocks: [],
      analysis: {
        composite: {
          analysis: {
            winner: 0.18,
            runnerUp: 0.16,
            gap: 5,
            pooledSe: 1.5,
            plateau: [0.18],
          },
        },
        confidence: 'High',
        algorithmVersion: 'v1',
      },
    });

    renderCoach();
    await waitFor(() => expect(screen.getByTestId('coach-card-flick-trend')).toBeInTheDocument());
    expect(screen.getByTestId('coach-card-sens-lab-outcome')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('launch-plan-flick'));
    expect(screen.getByTestId('training-probe')).toHaveTextContent('/training?mode=flick');
  });

  it('shows tracker-based coaching facts tagged as fictional when mock matches are synced', async () => {
    const { profile } = await setupService([]);
    await syncMockTracker(profile.id);
    renderCoach();

    await waitFor(() => expect(screen.getByTestId('coach-tracker-facts')).toBeInTheDocument());
    expect(screen.getByTestId('coach-tracker-facts')).toHaveTextContent('SAMPLE / FICTIONAL DATA');
    expect(screen.getByTestId('tracker-fact-tracker-recent-form')).toHaveTextContent(
      '[FICTIONAL SAMPLE DATA]'
    );
    expect(screen.getByTestId('tracker-fact-tracker-headshot-availability')).toBeInTheDocument();
  });
});
