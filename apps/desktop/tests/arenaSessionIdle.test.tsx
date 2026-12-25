import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { ArenaSession } from '../src/components/arena/ArenaSession';
import { initDataService, resetDataServiceForTesting } from '../src/data/appData';
import { useProfileStore } from '../src/state/useProfileStore';

// Flush the mocked measureRefreshRate promise (and its setState) inside act.
async function flushMockedRefreshRate(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
  });
}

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

import { createPointerLockShell } from '../src/input/pointerLockShell';
const mockCreatePointerLockShell = vi.mocked(createPointerLockShell);

describe('ArenaSession idle panel (mode wiring)', () => {
  let service: ReturnType<typeof initDataService>;

  beforeEach(async () => {
    resetDataServiceForTesting();
    localStorage.clear();
    service = initDataService();
    await service.ensureOwnerProfileSeeded();
    useProfileStore.getState().setDataService(service);
    await useProfileStore.getState().load();
  });

  afterEach(() => {
    resetDataServiceForTesting();
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("renders the idle panel with the selected mode's real metadata", async () => {
    const { unmount } = render(
      <BrowserRouter>
        <ArenaSession modeId="flick" durationMs={60000} />
      </BrowserRouter>
    );
    await flushMockedRefreshRate();
    expect(screen.getByTestId('arena-idle-title')).toHaveTextContent('Flick');
    expect(screen.getByTestId('arena-idle')).toBeInTheDocument();
    expect(screen.getByTestId('btn-start-flick')).toBeInTheDocument();
    expect(screen.getByTestId('arena-idle-title')).toHaveTextContent('Intermediate');
    expect(screen.getByTestId('arena-idle-title')).toHaveTextContent(/40 trials/);
    unmount();
  });

  it('renders gridshot with its duration and Start Gridshot button', async () => {
    const { unmount } = render(
      <BrowserRouter>
        <ArenaSession modeId="gridshot" durationMs={30000} />
      </BrowserRouter>
    );
    await flushMockedRefreshRate();
    expect(screen.getByTestId('arena-idle-title')).toHaveTextContent('Gridshot');
    expect(screen.getByTestId('btn-start-gridshot')).toBeInTheDocument();
    expect(screen.getByTestId('arena-idle-title')).toHaveTextContent('Beginner');
    expect(screen.getByTestId('arena-idle-title')).toHaveTextContent(/30s/);
    unmount();
  });

  it('renders valorant practice as expert / 5 min', async () => {
    const { unmount } = render(
      <BrowserRouter>
        <ArenaSession modeId="valorant-practice" />
      </BrowserRouter>
    );
    await flushMockedRefreshRate();
    expect(screen.getByTestId('btn-start-valorant-practice')).toBeInTheDocument();
    expect(screen.getByText(/5 min/)).toBeInTheDocument();
    unmount();
  });

  it('valorant-practice shows difficulty selector defaulting to Medium', async () => {
    const { unmount } = render(
      <BrowserRouter>
        <ArenaSession modeId="valorant-practice" />
      </BrowserRouter>
    );
    await flushMockedRefreshRate();
    expect(screen.getByTestId('difficulty-medium')).toBeInTheDocument();
    expect(screen.getByTestId('difficulty-medium')).toHaveClass(/bg-\[var\(--crimson\)\]/);
    expect(screen.getByTestId('difficulty-easy')).toBeInTheDocument();
    expect(screen.getByTestId('difficulty-hard')).toBeInTheDocument();
    expect(screen.getByTestId('difficulty-expert')).toBeInTheDocument();
    unmount();
  });

  it('valorant-practice difficulty selection changes the selected chip', async () => {
    const { unmount } = render(
      <BrowserRouter>
        <ArenaSession modeId="valorant-practice" />
      </BrowserRouter>
    );
    await flushMockedRefreshRate();
    fireEvent.click(screen.getByTestId('difficulty-easy'));
    expect(screen.getByTestId('difficulty-easy')).toHaveClass(/bg-\[var\(--crimson\)\]/);
    expect(screen.getByTestId('difficulty-medium')).not.toHaveClass(/bg-\[var\(--crimson\)\]/);
    unmount();
  });

  it('requests pointer lock and opens the countdown when Start is clicked', async () => {
    const { unmount } = render(
      <BrowserRouter>
        <ArenaSession modeId="flick" durationMs={60000} />
      </BrowserRouter>
    );

    fireEvent.click(screen.getByTestId('btn-start-flick'));
    expect(mockCreatePointerLockShell).toHaveBeenCalledTimes(1);
    const shell = mockCreatePointerLockShell.mock.results[0]!.value;
    expect(shell.requestLock).toHaveBeenCalledTimes(1);

    await waitFor(() => expect(screen.getByTestId('countdown-overlay')).toBeInTheDocument());
    unmount();
  });

  it('remounts the engine when the mode changes', () => {
    const { rerender } = render(
      <BrowserRouter>
        <ArenaSession key="gridshot" modeId="gridshot" durationMs={60000} />
      </BrowserRouter>
    );
    expect(screen.getByTestId('btn-start-gridshot')).toBeInTheDocument();

    act(() => {
      rerender(
        <BrowserRouter>
          <ArenaSession key="flick" modeId="flick" durationMs={60000} />
        </BrowserRouter>
      );
    });
    expect(screen.queryByTestId('btn-start-gridshot')).not.toBeInTheDocument();
    expect(screen.getByTestId('btn-start-flick')).toBeInTheDocument();
  });
});
