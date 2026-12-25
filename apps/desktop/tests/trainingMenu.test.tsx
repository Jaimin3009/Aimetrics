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

  it('renders one launchable card per registered mode with Unavailable when no results exist', async () => {
    render(<TrainingPage />);

    await waitFor(() => expect(screen.getByTestId('start-gridshot')).toBeInTheDocument());

    const startButtons = TRAINING_MODE_IDS.map(id => screen.getByTestId(`start-${id}`));
    expect(startButtons).toHaveLength(13);

    // Names of all 13 modes appear on the page.
    for (const name of [
      'Gridshot',
      'Microshot',
      'Flick',
      'Precision',
      'Tracking',
      'Headshot',
      'Reflex',
      'Crosshair Stability',
      'Sixshot',
      'Moving Target',
      'Close-range Flick',
      'Target Switching',
      'Valorant-style Practice',
    ]) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }

    // No personal best / last result yet -> honest 'Unavailable'.
    expect(screen.getByTestId('pb-flick')).toHaveTextContent('Unavailable');
    expect(screen.getByTestId('last-result-flick')).toHaveTextContent('Unavailable');
    expect(screen.getByTestId('pb-valorant-practice')).toHaveTextContent('Unavailable');

    // valorant-practice defaults to Medium difficulty, not Expert
    // (defaultOptions medium must match the displayed difficulty).
    expect(screen.queryByText('Expert')).not.toBeInTheDocument();
  });

  it('shows real per-mode personal bests and last results, keyed by mode and config', async () => {
    const profile = await service.getActiveProfile();
    expect(profile).not.toBeNull();

    await saveSession(service, { mode: 'gridshot', durationMs: 60000, score: 250 });
    await saveSession(service, { mode: 'flick', durationMs: createFlickDurationMs(), score: 300 });

    render(
      <BrowserRouter>
        <TrainingPage />
      </BrowserRouter>
    );

    await waitFor(() => expect(screen.getByTestId('start-gridshot')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByTestId('pb-gridshot')).toHaveTextContent('250'));
    expect(screen.getByTestId('last-result-gridshot')).not.toHaveTextContent('Unavailable');

    expect(screen.getByTestId('pb-flick')).toHaveTextContent('300');

    // A different gridshot duration is a different config -> still Unavailable there.
    fireEvent.click(screen.getByRole('button', { name: '30s' }));
    await waitFor(() => expect(screen.getByTestId('pb-gridshot')).toHaveTextContent('Unavailable'));

    // Back to 60s -> the real personal best reappears.
    fireEvent.click(screen.getByRole('button', { name: '60s' }));
    await waitFor(() => expect(screen.getByTestId('pb-gridshot')).toHaveTextContent('250'));
  });

  it('launches the selected mode through ArenaSession', async () => {
    // Flick from the menu.
    render(
      <BrowserRouter>
        <TrainingPage />
      </BrowserRouter>
    );
    await waitFor(() => expect(screen.getByTestId('start-flick')).toBeInTheDocument());

    fireEvent.click(screen.getByTestId('start-flick'));
    await waitFor(() => expect(screen.getByTestId('arena-session')).toBeInTheDocument());
    expect(screen.getByTestId('btn-start-flick')).toBeInTheDocument();
    expect(screen.getByTestId('arena-idle-title')).toHaveTextContent('Flick');

    // A fresh menu renders the next mode and launches it the same way.
    render(
      <BrowserRouter>
        <TrainingPage />
      </BrowserRouter>
    );
    await waitFor(() => expect(screen.getByTestId('start-valorant-practice')).toBeInTheDocument());

    fireEvent.click(screen.getByTestId('start-valorant-practice'));
    await waitFor(() =>
      expect(screen.getByTestId('btn-start-valorant-practice')).toBeInTheDocument()
    );
  });

  it('opens a valid deep-linked ?mode=<id> directly and ignores invalid mode IDs', async () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/training?mode=flick']}>
        <TrainingPage />
      </MemoryRouter>
    );
    await waitFor(() => expect(screen.getByTestId('arena-session')).toBeInTheDocument());
    expect(screen.getByTestId('btn-start-flick')).toBeInTheDocument();
    expect(screen.getByTestId('arena-idle-title')).toHaveTextContent('Flick');
    unmount();

    const { unmount: unmountState } = render(
      <MemoryRouter initialEntries={[{ pathname: '/training', state: { modeId: 'tracking' } }]}>
        <TrainingPage />
      </MemoryRouter>
    );
    await waitFor(() => expect(screen.getByTestId('btn-start-tracking')).toBeInTheDocument());
    unmountState();

    render(
      <MemoryRouter initialEntries={['/training?mode=not-a-real-mode']}>
        <TrainingPage />
      </MemoryRouter>
    );
    await waitFor(() => expect(screen.getByTestId('start-gridshot')).toBeInTheDocument());
    expect(screen.queryByTestId('arena-session')).not.toBeInTheDocument();
  });
});

function createFlickDurationMs(): number {
  return 60000;
}
