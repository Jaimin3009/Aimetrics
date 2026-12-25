import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TrackerPage } from '../src/pages/TrackerPage';

describe('TrackerPage (Coming Soon)', () => {
  it('shows the Coming Soon heading and offline note', () => {
    render(
      <MemoryRouter>
        <TrackerPage />
      </MemoryRouter>
    );
    expect(screen.getByTestId('tracker-page')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Coming Soon' })).toBeInTheDocument();
    expect(screen.getByText(/Match Tracker is coming soon/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Aim Trainer' })).toHaveAttribute(
      'href',
      '/training'
    );
  });
});
