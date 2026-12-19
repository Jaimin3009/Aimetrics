import { Suspense, lazy } from 'react';
import type { RouteObject } from 'react-router-dom';
import { LoadingState } from '../components/ui/LoadingState';

const DashboardPage = lazy(() =>
  import('../pages/DashboardPage').then(m => ({ default: m.DashboardPage }))
);
const TrainingPage = lazy(() =>
  import('../pages/TrainingPage').then(m => ({ default: m.TrainingPage }))
);
const SensitivityLabPage = lazy(() =>
  import('../pages/SensitivityLabPage').then(m => ({ default: m.SensitivityLabPage }))
);
const DiagnosticsPage = lazy(() =>
  import('../pages/DiagnosticsPage').then(m => ({ default: m.DiagnosticsPage }))
);
const AnalyticsPage = lazy(() =>
  import('../pages/AnalyticsPage').then(m => ({ default: m.AnalyticsPage }))
);
const CoachPage = lazy(() => import('../pages/CoachPage').then(m => ({ default: m.CoachPage })));
const SettingsPage = lazy(() =>
  import('../pages/SettingsPage').then(m => ({ default: m.SettingsPage }))
);
const TrackerPage = lazy(() =>
  import('../pages/TrackerPage').then(m => ({ default: m.TrackerPage }))
);

const loadingFallback = <LoadingState message="Loading page..." />;

export const routes: RouteObject[] = [
  {
    path: '/',
    element: (
      <Suspense fallback={loadingFallback}>
        <DashboardPage />
      </Suspense>
    ),
  },
  {
    path: '/training',
    element: (
      <Suspense fallback={loadingFallback}>
        <TrainingPage />
      </Suspense>
    ),
  },
  {
    path: '/sensitivity-lab',
    element: (
      <Suspense fallback={loadingFallback}>
        <SensitivityLabPage />
      </Suspense>
    ),
  },
  {
    path: '/diagnostics',
    element: (
      <Suspense fallback={loadingFallback}>
        <DiagnosticsPage />
      </Suspense>
    ),
  },
  {
    path: '/analytics',
    element: (
      <Suspense fallback={loadingFallback}>
        <AnalyticsPage />
      </Suspense>
    ),
  },
  {
    path: '/coach',
    element: (
      <Suspense fallback={loadingFallback}>
        <CoachPage />
      </Suspense>
    ),
  },
  {
    path: '/settings',
    element: (
      <Suspense fallback={loadingFallback}>
        <SettingsPage />
      </Suspense>
    ),
  },
  {
    path: '/tracker',
    element: (
      <Suspense fallback={loadingFallback}>
        <TrackerPage />
      </Suspense>
    ),
  },
];
