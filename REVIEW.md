# Phase 5 review — Training modes

All 13 training modes passed the menu, completion and persistence checks in Chromium. The renderer is in `5cfeeea` and the all-mode browser tests are in `2926983`.

## What to try

Run `pnpm tauri dev` and open Training. Try a Reflex round to compare diamond decoys with regular targets. In simulated practice, compare Medium with Expert and check the paired head and body zones near cover. In Crosshair Stability, finish six holds and use the numbered controls on the results screen. The blue ring marks the start and the white dot marks the end.

Check real mouse capture, pause, replay and monitor scaling using [the human checklist](docs/HUMAN_TESTS.md#phase-5--all-training-modes). Those checks remain open.

## Evidence and limits

- Lint, typecheck, engine build, desktop production build and Rust Clippy passed. Vitest passed 690 tests across 41 files. The separate engine build ran 130 tests, counted within the engine coverage of that suite. Rust passed 2 tests.
- Chromium passed 51 tests, including 13 that start a mode from the menu, use test-only input, finish and verify the saved result and personal best after reload. The stability case also changes holds, reads Canvas pixels and checks Play Again.
- All 19 design tokens were present in built CSS. Neither test injector symbol appeared in production JavaScript.
- jsdom lacks a native Canvas implementation. The plot tests use a recording context for coordinates and Chromium for rendering. Browser persistence does not establish native SQLite behavior.
- The plot uses recorded angular offsets and deviation colors. Practice targets use original shapes and separate engine hit zones. See [project decisions](docs/adr/001-resolved-decisions.md).

## Handoff

Phase 6 starts with the Sensitivity Lab run planner. OpenCode remains stopped after the earlier safety incident. The user approved direct Codex work on the renderer.

---

# Phase 4 Review — Mouse Calibration & Diagnostics

**Milestone:** Phase 4 — Calibration Wizard, Mouse Diagnostics, and `count_scale` Persistence  
**Status:** PASS (verified independently by supervisor)  
**Commits reviewed:**

- `9a307fe` — Phase 4 Task 4a: pure calibration/diagnostics math (`packages/core/src/calibration.ts`) + `DataService` calibration/diagnostic persistence (`appData.ts`, `localStorageDataService.ts`)
- `7e5622d` — Phase 4 Task 4b: guided 6-step Calibration Wizard, Diagnostics page, opt-in `count_scale` confirmation & persistence, Dashboard calibration status, unit & Playwright E2E tests

---

## 1. What Was Built

1. **Pure Calibration & Diagnostics Math (`packages/core/src/calibration.ts`):**
   - Pure formulas for horizontal swipe pixel-count measurement, expected count comparison, `count_scale` calculation, mouse acceleration check warning (`ACCELERATION_WARNING`), movement smoothness / jitter scoring, click response latency analysis, and stability hold metrics.
   - Unit tested in `calibration.test.ts` (`26` tests) with `97.93%` line coverage and `100%` function coverage on `calibration.ts`.

2. **Persistence & Data Service (`appData.ts`, `localStorageDataService.ts`):**
   - Calibration run and diagnostic run save/list endpoints through the `DataService` abstraction (`6` new `appData` tests).

3. **Guided 6-Step Calibration Wizard (`apps/desktop/src/components/diagnostics/CalibrationWizard.tsx` + 6 step components):**
   - Step-by-step ruler swipe calibration, acceleration warning check, actual-vs-expected `count_scale` computation, explicit opt-in confirmation before persisting `count_scale` to the active profile, and Dashboard calibration status surfacing.
   - Guarded dev/test hook (`__VALO_CALIBRATION_TEST_INJECTOR__`) excluded from production bundles (verified by `apps/desktop/tests/productionBundle.test.ts`).

4. **Diagnostics Page (`apps/desktop/src/pages/DiagnosticsPage.tsx`):**
   - Integrates `MovementSmoothnessTest.tsx`, `ClickResponseTest.tsx`, `StabilityHoldTest.tsx`, and `CalibrationHistory.tsx`, displaying the required disclaimer: `"movement jitter measured by this test; not a medical assessment."`.
   - All `14` component files under `apps/desktop/src/components/diagnostics/` remain modular and `<= 257` lines each.

5. **Unit & End-to-End Tests (`calibrationWizard.test.tsx`, `diagnostics.spec.ts`):**
   - Component tests covering wizard progression and opt-in `count_scale` updates.
   - Playwright E2E flow covering the 6-step Calibration Wizard, persisting opt-in `countScale` (`0.91`) across page reload, and verifying Dashboard calibration status.

---

## 2. How to Run It

```powershell
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm --filter @valo-sens-lab/desktop build
pnpm test:e2e
pnpm tauri dev
```

For Phase 4 human-only desktop/hardware verification items (physical mouse/ruler swipe check, Windows "Enhance pointer precision" toggle warning, real physical Tauri build verification), see unchecked items in [`docs/HUMAN_TESTS.md`](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/docs/HUMAN_TESTS.md).

---

## 3. Independent Verification Summary

| Check                                        | Scope                                         | Result                                                                              |
| -------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------- |
| `pnpm lint`                                  | Whole workspace (ESLint + Prettier)           | **EXIT 0** (0 warnings)                                                             |
| `pnpm typecheck`                             | `core`, `engine`, `desktop`                   | **EXIT 0**                                                                          |
| `pnpm --filter @valo-sens-lab/desktop build` | Desktop Vite production bundle                | **EXIT 0** (`1.60s`)                                                                |
| `pnpm test`                                  | `29` test files (`core`, `engine`, `desktop`) | **EXIT 0** (`560/560` passed)                                                       |
| `productionBundle.test.ts`                   | `apps/desktop/dist/assets/*.js` scan          | **PASS** (`__VALO_TEST_INJECTOR__` and `__VALO_CALIBRATION_TEST_INJECTOR__` absent) |
| `pnpm test:e2e` (standalone)                 | Chromium Playwright E2E suite                 | **EXIT 0** (`38/38` passed in `40.3s`)                                              |
| `packages/core` coverage (4a)                | `vitest run --coverage --project core`        | **PASS** (`97.07%` stmts / `88.43%` branches / `100%` funcs / `98.33%` lines)       |
| File size & red-flag scan                    | Diagnostics components + core math            | **0 violations** (`<= 257` lines across 14 diagnostics files)                       |
| `docs/HUMAN_TESTS.md`                        | Phase 4 human-only checklist                  | **Verified intact & unchecked**                                                     |

---

## 4. Issues Resolved & Known Risks

- **Resolved in Phase 4b:** Uncommitted half-finished wizard/diagnostics state was cleaned up, finished, wired with production bundle exclusion checks (`__VALO_CALIBRATION_TEST_INJECTOR__`), and verified end-to-end.
- **Known operational constraint:** Running `pnpm test:e2e` simultaneously with heavy `vite build` / `vitest` runs can hit Playwright CPU contention timeouts; always run `pnpm test:e2e` standalone.
- **Handoff at Phase 4 completion (historical):**
  1. Refactor `GRIDSHOT_MODE` module-level state in `packages/engine/src/modes/gridshot.ts` to per-session state before adding all Phase 5 training modes.
  2. Update `SessionEngine` `ttkMs` calculation in `packages/engine/src/sessionEngine.ts` to track active elapsed time (excluding paused intervals).
  3. Extend `arenaRenderer.ts` / engine target types for Reflex decoys, Headshot distance/peek targets, Crosshair Stability trajectory plots, and original generic humanoid silhouettes for Valorant-style practice.

---

## 5. Recheck on 2026-12-24

Phase 4.4b shipped in local commit `7e5622d`. On the current working tree, 36/36 calibration and diagnostics tests passed. Chromium passed 1/1 wizard tests in 27.5s, including opt-in countScale persistence across reload and dashboard status. Physical mouse checks remain open. The full-suite and build counts above are historical.

Phase 5 has since started. Engine refactoring and Batch A modes are committed through `6b9b03b`. Batch B remains unfinished and workspace typechecking fails in the engine. After the OpenCode smoke test is restored, resume Phase 5.2 with the existing edits, then verify renderer, trajectory plot and menu integration.
