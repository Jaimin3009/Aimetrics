import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { TrackerPage } from '../src/pages/TrackerPage';
import { useProfileStore } from '../src/state/useProfileStore';

describe('TrackerPage (Stage 2 Mock UI)', () => {
  beforeEach(() => {
    localStorage.clear();
    useProfileStore.setState({
      activeProfile: {
        id: 1,
        name: 'Owner',
        game: 'VALORANT',
        dpi: 800,
        sens: 0.17,
        count_scale: 1,
        mousepad: 'Extra Large',
        aim_style: null,
        agent: 'Phoenix',
        playstyle: null,
        weaknesses: [],
        hfov_deg: 103,
        is_active: true,
        created_at: '2026-12-25T00:00:00Z',
        updated_at: '2026-12-25T00:00:00Z',
      },
    });
  });

  it('shows persistent fictional data banner and metric definitions from registry', () => {
    render(<TrackerPage />);
    expect(screen.getByTestId('mock-data-banner')).toHaveTextContent('SAMPLE / FICTIONAL DATA');
    expect(screen.getByText('Metric Registry Definitions')).toBeInTheDocument();
    expect(screen.getAllByText('K/D Ratio').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Headshot %').length).toBeGreaterThanOrEqual(2);
  });

  it('syncs fictional matches manually, displays Unavailable for missing HS%, and flags small samples as Not conclusive', async () => {
    render(<TrackerPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Sync Sample Data' }));

    await waitFor(() => {
      expect(screen.getByText('SampleAgent#MOCK')).toBeInTheDocument();
      expect(screen.getAllByText(/Up to date/).length).toBeGreaterThanOrEqual(1);
    });

    // Switch to Match History and inspect mock-match-003 (which omits HS fields).
    fireEvent.click(screen.getByRole('button', { name: 'Match History' }));
    const inspectButtons = screen.getAllByRole('button', { name: 'Inspect' });
    expect(inspectButtons.length).toBeGreaterThan(0);

    // Find row with mock-match-003 or inspect each until HS% Unavailable modal appears.
    let sawUnavailableHs = false;
    for (const btn of inspectButtons) {
      fireEvent.click(btn);
      const modal = screen.getByTestId('match-details-modal');
      if (modal.textContent?.includes('mock-match-003')) {
        expect(modal).toHaveTextContent('Unavailable');
        sawUnavailableHs = true;
        break;
      }
      fireEvent.keyDown(document, { key: 'Escape' });
    }
    expect(sawUnavailableHs).toBe(true);

    // Switch to Analytics and confirm small sample sizes are labeled Not conclusive.
    fireEvent.click(screen.getByRole('button', { name: 'Analytics' }));
    expect(screen.getAllByText('Not conclusive').length).toBeGreaterThan(0);

    // Switch to Rank & Status and confirm honest gating.
    fireEvent.click(screen.getByRole('button', { name: 'Rank & Status' }));
    expect(screen.getByText('Not authorized — requires approved Riot access')).toBeInTheDocument();

    // Switch to Public Profile and confirm private by default + instant toggle.
    fireEvent.click(screen.getByRole('button', { name: 'Public Profile' }));
    expect(screen.getByText('Private')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Enable preview publish' }));
    expect(screen.getByText('Preview: Published (Mock)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Unpublish instantly' }));
    expect(screen.getByText('Private')).toBeInTheDocument();
  });
});
