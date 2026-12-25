import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'dist/',
        '**/*.d.ts',
        '**/*.config.*',
        '**/tests/**',
        'apps/desktop/tests/e2e/**',
      ],
    },
    projects: [
      {
        test: {
          name: 'core',
          include: ['packages/core/tests/**/*.test.ts'],
        },
      },
      {
        test: {
          name: 'engine',
          include: ['packages/engine/tests/**/*.test.ts'],
        },
      },
      {
        test: {
          name: 'desktop',
          environment: 'jsdom',
          include: ['apps/desktop/tests/**/*.test.{ts,tsx}'],
          setupFiles: ['apps/desktop/tests/setup.ts'],
        },
      },
      {
        test: {
          name: 'metric-registry',
          include: ['packages/metric-registry/tests/**/*.test.ts'],
        },
      },
      {
        test: {
          name: 'riot-adapter',
          include: ['packages/riot-adapter/tests/**/*.test.ts'],
        },
      },
    ],
  },
});
