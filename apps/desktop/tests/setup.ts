import '@testing-library/jest-dom';
import { vi } from 'vitest';

vi.mock('react-router-dom', () => ({
  ...vi.requireActual('react-router-dom'),
  HashRouter: ({ children }: { children: React.ReactNode }) => children,
}));
