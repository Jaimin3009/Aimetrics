// Test-only hook for the Calibration Wizard.
//
// Strictly guarded by import.meta.env.VITE_ENABLE_TEST_INJECTOR === 'true'.
// It is never attached in production bundles because Vite replaces
// import.meta.env.VITE_ENABLE_TEST_INJECTOR with `undefined` unless the flag
// is explicitly passed, making the attach block constant-false and dead-code
// eliminated. The symbol __VALO_CALIBRATION_TEST_INJECTOR__ is therefore
// absent from dist/assets/*.js (verified by productionBundle.test.ts).
//
// Allows automated E2E / unit tests to script pointer counts through wizard
// steps without OS pointer lock. Attached to window only when the flag is
// explicitly enabled.

export interface CalibrationTestHandlers {
  onIdleNoise?: (
    moves: readonly { readonly dx: number; readonly dy: number }[],
    durationMs: number
  ) => void;
  onSwipeReps?: (reps: readonly { readonly distanceCm: number; readonly counts: number }[]) => void;
  onAcceleration?: (slowCounts: readonly number[], fastCounts: readonly number[]) => void;
  onEventRate?: (timestampsMs: readonly number[]) => void;
  onMovementSmoothness?: (
    samples: readonly { readonly tMs: number; readonly yawDeg: number; readonly pitchDeg: number }[]
  ) => void;
  onStabilityHold?: (
    samples: readonly {
      readonly tMs: number;
      readonly yawDeg: number;
      readonly pitchDeg: number;
    }[],
    sens: number,
    targetRadiusDeg: number
  ) => void;
  onClickResponse?: (reactionTimesMs: readonly number[], falseClicks: number) => void;
}

export interface CalibrationTestInjectorAPI {
  readonly injectIdleNoise: (
    moves: readonly { readonly dx: number; readonly dy: number }[],
    durationMs: number
  ) => void;
  readonly injectSwipeReps: (
    reps: readonly { readonly distanceCm: number; readonly counts: number }[]
  ) => void;
  readonly injectAcceleration: (
    slowCounts: readonly number[],
    fastCounts: readonly number[]
  ) => void;
  readonly injectEventRate: (timestampsMs: readonly number[]) => void;
  readonly injectMovementSmoothness: (
    samples: readonly { readonly tMs: number; readonly yawDeg: number; readonly pitchDeg: number }[]
  ) => void;
  readonly injectStabilityHold: (
    samples: readonly {
      readonly tMs: number;
      readonly yawDeg: number;
      readonly pitchDeg: number;
    }[],
    sens: number,
    targetRadiusDeg: number
  ) => void;
  readonly injectClickResponse: (reactionTimesMs: readonly number[], falseClicks: number) => void;
  readonly confirmCountScale: () => void;
  readonly skipWizard: () => void;
}

export const testHandlersRef: { current: CalibrationTestHandlers } = { current: {} };

export function buildCalibrationTestInjector(
  confirmCountScale: () => void,
  skipWizard: () => void
): CalibrationTestInjectorAPI {
  return {
    injectIdleNoise: (moves, durationMs) => {
      testHandlersRef.current.onIdleNoise?.(moves, durationMs);
    },
    injectSwipeReps: reps => {
      testHandlersRef.current.onSwipeReps?.(reps);
    },
    injectAcceleration: (slowCounts, fastCounts) => {
      testHandlersRef.current.onAcceleration?.(slowCounts, fastCounts);
    },
    injectEventRate: timestampsMs => {
      testHandlersRef.current.onEventRate?.(timestampsMs);
    },
    injectMovementSmoothness: samples => {
      testHandlersRef.current.onMovementSmoothness?.(samples);
    },
    injectStabilityHold: (samples, sens, targetRadiusDeg) => {
      testHandlersRef.current.onStabilityHold?.(samples, sens, targetRadiusDeg);
    },
    injectClickResponse: (reactionTimesMs, falseClicks) => {
      testHandlersRef.current.onClickResponse?.(reactionTimesMs, falseClicks);
    },
    confirmCountScale,
    skipWizard,
  };
}

declare global {
  interface Window {
    __VALO_CALIBRATION_TEST_INJECTOR__?: CalibrationTestInjectorAPI;
  }
}

export function attachCalibrationTestInjector(
  confirmCountScale: () => void,
  skipWizard: () => void
): void {
  // Guard is a compile-time constant in production builds (Vite replaces
  // import.meta.env.VITE_ENABLE_TEST_INJECTOR with undefined unless set).
  if (import.meta.env.VITE_ENABLE_TEST_INJECTOR === 'true') {
    window.__VALO_CALIBRATION_TEST_INJECTOR__ = buildCalibrationTestInjector(
      confirmCountScale,
      skipWizard
    );
  }
}

export function detachCalibrationTestInjector(): void {
  if (import.meta.env.VITE_ENABLE_TEST_INJECTOR === 'true') {
    delete window.__VALO_CALIBRATION_TEST_INJECTOR__;
  }
}
