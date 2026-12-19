import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '../src/app/App';

describe('@valo-sens-lab/desktop', () => {
  it('renders the app title parts', () => {
    render(<App />);
    expect(screen.getByText('Valo')).toBeInTheDocument();
    expect(screen.getByText('Sens')).toBeInTheDocument();
    expect(screen.getByText('Lab')).toBeInTheDocument();
  });

  it('renders the stage 1 scaffold complete message', () => {
    render(<App />);
    expect(screen.getByText('Stage 1: Offline Core — Scaffold Complete')).toBeInTheDocument();
  });
});
