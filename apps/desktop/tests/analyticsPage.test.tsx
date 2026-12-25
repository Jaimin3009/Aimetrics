import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AnalyticsPage } from '../src/pages/AnalyticsPage';
import {
  getDataService,
  initDataService,
  makeTrainingConfigHash,
  resetDataServiceForTesting,
} from '../src/data/appData';
import { useProfileStore, resetProfileStoreServiceForTesting } from '../src/state/useProfileStore';

async function setupService() {
  resetDataServiceForTesting();
  resetProfileStoreServiceForTesting();
  localStorage.clear();
  const service = initDataService();
  const { profile } = await service.ensureOwnerProfileSeeded();
  useProfileStore.setState({ activeProfile: profile, profiles: [profile], isLoading: false });
  return { service, profile };
}

async function seedSession(
  profileId: number,
  mode: string,
  score: number,
  accuracy: number,
  sens = 0.2
) {
  const service = getDataService();
  await service.saveTrainingSession({
    profileId,
    mode,
    sensUsed: sens,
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
    accuracy,
    trials: [],
    configHash: makeTrainingConfigHash({ modeId: mode, durationMs: 60000, sens }),
  });
}

describe('AnalyticsPage', () => {
  beforeEach(() => {
    resetDataServiceForTesting();
    resetProfileStoreServiceForTesting();
    localStorage.clear();
  });

  it('shows honest Unavailable states when 0 sessions exist', async () => {
    await setupService();
    render(
      <MemoryRouter>
        <AnalyticsPage />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByTestId('analytics-page')).toBeInTheDocument());
    expect(screen.getByTestId('score-trend-badge')).toHaveTextContent('Unavailable');
    expect(screen.getByText('No personal bests yet')).toBeInTheDocument();
  });

  it('enforces "not enough data yet" with fewer than 3 sessions', async () => {
    const { profile } = await setupService();
    await seedSession(profile.id, 'flick', 50, 70);
    await seedSession(profile.id, 'flick', 90, 95);

    render(
      <MemoryRouter>
        <AnalyticsPage />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByTestId('score-trend-badge')).toBeInTheDocument());
    expect(screen.getByTestId('score-trend-badge')).toHaveTextContent('not enough data yet');
  });

  it('renders real charts, improving trend, personal bests, and filters with 3+ sessions', async () => {
    const { service, profile } = await setupService();
    await seedSession(profile.id, 'flick', 50, 70);
    await seedSession(profile.id, 'flick', 65, 78);
    await seedSession(profile.id, 'flick', 80, 88);
    await service.saveSensRunResult({
      profileId: profile.id,
      preset: 'quick',
      candidates: [0.16, 0.18, 0.2],
      blind: true,
      rounds: 3,
      weights: { flick: 20, micro: 20, stability: 25, tracking: 15, firstShot: 15, consistency: 5 },
      order: [[0, 1, 2]],
      labelMap: { A: 0.16, B: 0.18, C: 0.2 },
      status: 'completed',
      blocks: [],
      analysis: {
        composite: {
          analysis: {
            winner: 0.18,
            runnerUp: 0.2,
            gap: 6.4,
            pooledSe: 2.1,
            plateau: [0.18],
            perCandidate: [
              { sens: 0.16, mean: 50, se: 1.5 },
              { sens: 0.18, mean: 68, se: 1.2 },
              { sens: 0.2, mean: 61.6, se: 1.7 },
            ],
          },
          roundScores: [
            { candidateSens: 0.16, stability: 48, flick: 51, micro: 50, tracking: 49 },
            { candidateSens: 0.18, stability: 72, flick: 66, micro: 65, tracking: 64 },
            { candidateSens: 0.2, stability: 60, flick: 62, micro: 63, tracking: 59 },
          ],
        },
        confidence: 'High',
        algorithmVersion: 'v1',
      },
    });

    render(
      <MemoryRouter>
        <AnalyticsPage />
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByTestId('personal-bests-table')).toBeInTheDocument());
    expect(screen.getByTestId('score-trend-badge')).toHaveTextContent('improving');
    expect(screen.getByText(/Latest run: High confidence/)).toBeInTheDocument();

    // Switch bucket toggle & filter mode
    fireEvent.click(screen.getByRole('button', { name: 'By session' }));
    expect(screen.getByText('Session Aim Score')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filter analytics by mode'), {
      target: { value: 'flick' },
    });
    expect(screen.getByTestId('score-trend-badge')).toHaveTextContent('improving');
  });
});
