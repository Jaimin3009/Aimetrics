import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Layout } from '../src/components/layout/Layout';

function renderWithRouter(ui: React.ReactElement) {
  return render(<MemoryRouter initialEntries={['/']}>{ui}</MemoryRouter>);
}

describe('@valo-sens-lab/desktop - Layout', () => {
  it('renders single circle-reveal menu trigger and navigation items', () => {
    renderWithRouter(<Layout />);
    expect(screen.getByTestId('app-layout')).toBeInTheDocument();
    expect(screen.getByTestId('menu-trigger')).toBeInTheDocument();
    expect(screen.queryByTestId('sidebar')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('menu-trigger'));
    expect(screen.getByTestId('menu-link-dashboard')).toBeInTheDocument();
    expect(screen.getByTestId('menu-link-tracker')).toBeInTheDocument();
    expect(screen.getByTestId('menu-link-training')).toBeInTheDocument();
    expect(screen.getByTestId('menu-link-sensitivity-lab')).toBeInTheDocument();
    expect(screen.getByTestId('menu-link-diagnostics')).toBeInTheDocument();
    expect(screen.getByTestId('menu-link-settings')).toBeInTheDocument();
  });
});
