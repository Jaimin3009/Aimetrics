import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Layout } from '../src/components/layout/Layout';
import { Sidebar } from '../src/components/layout/Sidebar';

function renderWithRouter(ui: React.ReactElement) {
  return render(<MemoryRouter initialEntries={['/']}>{ui}</MemoryRouter>);
}

describe('@valo-sens-lab/desktop - Layout', () => {
  it('renders sidebar with navigation items', () => {
    renderWithRouter(
      <Layout>
        <div data-testid="main-content">Main Content</div>
      </Layout>
    );
    expect(screen.getByTestId('sidebar')).toBeInTheDocument();
    expect(screen.getByTestId('nav-dashboard')).toBeInTheDocument();
    expect(screen.getByTestId('nav-training')).toBeInTheDocument();
    expect(screen.getByTestId('nav-sensitivity-lab')).toBeInTheDocument();
    expect(screen.getByTestId('nav-diagnostics')).toBeInTheDocument();
    expect(screen.getByTestId('nav-analytics')).toBeInTheDocument();
    expect(screen.getByTestId('nav-coach')).toBeInTheDocument();
    expect(screen.getByTestId('nav-settings')).toBeInTheDocument();
    expect(screen.getByTestId('nav-tracker')).toBeInTheDocument();
  });

  it('renders Coming Soon badge on Tracker nav item', () => {
    renderWithRouter(<Sidebar />);
    expect(screen.getByText('Soon')).toBeInTheDocument();
  });
});
