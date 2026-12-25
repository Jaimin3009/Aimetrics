import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import { TrainingPage } from '../src/pages/TrainingPage';
import {
  initDataService,
  resetDataServiceForTesting,
  makeTrainingConfigHash,
} from '../src/data/appData';
import type { DataService } from '../src/data/appData';
import { TRAINING_MODE_IDS } from '../src/components/training/modeCatalog';

vi.mock('../src/input/pointerLockShell', () => ({
  createPointerLockShell: vi.fn(() => ({
    requestLock: vi.fn(),
    exitLock: vi.fn(),
    dispose: vi.fn(),
    inputMode: 'unadjusted' as const,
    diagnostics: { countsPerSec: 0, eventRateHz: 0 },
  })),
  measureRefreshRate: vi.fn(() => Promise.resolve(240)),
}));

function saveSession(
  service: DataService,
  input: {
    readonly mode: string;
    readonly durationMs: number;
    readonly score: number;
  }
) {
  return service.saveTrainingSession({
    profileId: 1,
    mode: input.mode,
    sensUsed: 0.17,
    hfovDeg: 103,
    inputMode: 'unadjusted',
    refreshHz: 60,
    seed: 1,
    durationMs: input.durationMs,
    pausedMs: 0,
    lowFps: false,
    engineVersion: '0.1.0',
    appVersion: '0.1.0',
    score: input.score,
    accuracy: input.mode === 'gridshot' ? 75 : 90,
    trials: [],
    configHash: makeTrainingConfigHash({
      modeId: input.mode,
      durationMs: input.durationMs,
      sens: 0.17,
    }),
  });
}

describe('TrainingPage mode menu', () => {
  let service: DataService;

  beforeEach(async () => {
    resetDataServiceForTesting();
    localStorage.clear();
    service = initDataService();
    await service.ensureOwnerProfileSeeded();
  });

  it('renders minimal closed cards for all 13 registered modes and expands details on click', async () => {
    render(<TrainingPage />);

    await waitFor(() => expect(screen.getByTestId('mode-card-gridshot')).toBeInTheDocument());

    const cards = TRAINING_MODE_IDS.map(id => screen.getByTestId(`mode-card-${id}`));
    expect(cards).toHaveLength(13);

    // Closed cards show no Start button or scores
    expect(screen.queryByTestId('start-gridshot')).not.toBeInTheDocument();

    // Open Gridshot panel
    fireEvent.click(screen.getByTestId('mode-card-gridshot'));
    await waitFor(() => expect(screen.getByTestId('training-panel-gridshot')).toBeInTheDocument());
    expect(screen.getByTestId('pb-gridshot')).toHaveTextContent('No score yet');
    expect(screen.getByTestId('last-result-gridshot')).toHaveTextContent('No score yet');
    expect(screen.getByText('+100 per hit, −50 per miss, minimum 0')).toBeInTheDocument();
  });

  it('shows real per-mode personal bests keyed by mode and Gridshot duration inside the panel', async () => {
    await saveSession(service, { mode: 'gridshot', durationMs: 60000, score: 250 });

    render(
      <BrowserRouter>
        <TrainingPage />
      </BrowserRouter>
    );

    await waitFor(() => expect(screen.getByTestId('mode-card-gridshot')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('mode-card-gridshot'));
    await waitFor(() => expect(screen.getByTestId('pb-gridshot')).toHaveTextContent('250'));

    fireEvent.click(screen.getByRole('button', { name: '30s' }));
    await waitFor(() =>
      expect(screen.getByTestId('pb-gridshot')).toHaveTextContent('No score yet')
    );

    fireEvent.click(screen.getByRole('button', { name: '60s' }));
    await waitFor(() => expect(screen.getByTestId('pb-gridshot')).toHaveTextContent('250'));
  });

  it('launches selected mode through ArenaSession from its expanded panel', async () => {
    render(
      <BrowserRouter>
        <TrainingPage />
      </BrowserRouter>
    );
    await waitFor(() => expect(screen.getByTestId('mode-card-flick')).toBeInTheDocument());

    fireEvent.click(screen.getByTestId('mode-card-flick'));
    await waitFor(() => expect(screen.getByTestId('start-flick')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('start-flick'));

    await waitFor(() => expect(screen.getByTestId('arena-session')).toBeInTheDocument());
    expect(screen.getByTestId('arena-idle-title')).toHaveTextContent('Flick');
  });

  it('opens a valid deep-linked ?mode=<id> directly and ignores invalid mode IDs', async () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/training?mode=flick']}>
        <TrainingPage />
      </MemoryRouter>
    );
    await waitFor(() => expect(screen.getByTestId('arena-session')).toBeInTheDocument());
    unmount();

    render(
      <MemoryRouter initialEntries={['/training?mode=not-a-real-mode']}>
        <TrainingPage />
      </MemoryRouter>
    );
    await waitFor(() => expect(screen.getByTestId('mode-card-gridshot')).toBeInTheDocument());
    expect(screen.queryByTestId('arena-session')).not.toBeInTheDocument();
  });
});
