# REVIEW.md — Phase 3 (Aim Engine Runtime + Gridshot)

**Date:** 2026-12-20  
**Stage:** Stage 1 (Offline Core)  
**Status:** Phase 3 complete (4/4 checklist items verified; 518 unit tests + 37 Playwright E2E tests passing; `packages/engine` at 100% line coverage)

## What was built

- **Canvas 2D Arena Renderer & Minimal HUD** (`apps/desktop/src/render/`, `apps/desktop/src/components/arena/`):
  - Read-only `renderArena` ([arenaRenderer.ts](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/render/arenaRenderer.ts)) projecting 24-point angular discs via `@valo-sens-lab/core` (`focalLengthPx`, `targetBoundaryVectors`, `projectVector`), skipping targets behind camera (`z2 <= 0`), reusing preallocated scratch buffers, supporting normal + colorblind-safe palettes and subtle pitch reference lines.
  - `syncCanvasDpr` scales backing store to `Math.round(css * dpr)` without altering angular projection math.
  - Fixed-center crosshair (`dot`, `cross`, `both`) and edge-anchored [ArenaHud.tsx](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/components/arena/ArenaHud.tsx) with `shouldUpdateHud` (`>= 100 ms`, `<= 10 Hz` React updates).
- **Pointer-Lock Input Shell & Refresh Probe** ([pointerLockShell.ts](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/input/pointerLockShell.ts), [InputStatusOverlays.tsx](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/components/arena/InputStatusOverlays.tsx)):
  - Requests pointer lock on explicit click with `{ unadjustedMovement: true }`, falling back to standard lock (`inputMode = 'adjusted'`) and showing `"OS pointer acceleration may affect measurements."` when unsupported/rejected.
  - Reads `event.getCoalescedEvents()`, emits plain `{ type: 'move' | 'down', t, ... }` events using `event.timeStamp`, enforces the `150 ms` accidental-click guard after resume, pauses immediately on `pointerlockchange` loss / `pointerlockerror` / `window blur` / `visibilitychange`, and measures median `rAF` refresh rate over 120 frames.
- **Pure Aim Engine & Gridshot Mode** (`packages/engine/src/`):
  - Pure [SessionEngine](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/packages/engine/src/sessionEngine.ts) (`idle -> countdown -> running <-> paused -> finished -> results`, plus `aborted` and `restart`) with immediate orientation updates on `move`, exact `hitTest` at shot event orientation, `markRendered` visibility timestamps, `countScale` + `invertY`, pause exclusion from timers/trajectories, and `lowFps` flag (`p95 > 12 ms`).
  - [GRIDSHOT_MODE](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/packages/engine/src/modes/gridshot.ts): 3×3 grid (`12°` spacing), 3 active radius-`L` (`1.40°`) targets, deterministic seeded respawns in free cells, `30s`/`60s`/`90s` durations, `max(0, 100·hits − 50·misses)`.
- **Gridshot Arena UI, Results, Session Persistence & Test Injector** (`apps/desktop/src/components/arena/`, `apps/desktop/src/pages/`):
  - [ArenaSession.tsx](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/components/arena/ArenaSession.tsx) + [useArenaLoop.ts](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/components/arena/useArenaLoop.ts) + [useArenaKeyboard.ts](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/components/arena/useArenaKeyboard.ts) + [ArenaIdleOverlay.tsx](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/components/arena/ArenaIdleOverlay.tsx) + [arenaAudio.ts](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/components/arena/arenaAudio.ts) (all `< 400` lines), [DebugOverlay.tsx](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/components/arena/DebugOverlay.tsx) (`F3`), [ResultsScreen.tsx](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/components/arena/ResultsScreen.tsx), and keyboard shortcuts (`Esc`, `R`, `Space`, `F3`, `F11`).
  - Extended [appData.ts](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/data/appData.ts) / [localStorageDataService.ts](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/data/localStorageDataService.ts) with `saveTrainingSession`, `listRecentSessions`, `getPersonalBest`, wired into [TrainingPage.tsx](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/pages/TrainingPage.tsx) and [DashboardPage.tsx](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/pages/DashboardPage.tsx).
  - Build-time-guarded test-only injector ([arenaTestInjector.ts](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/components/arena/arenaTestInjector.ts), active only when `VITE_ENABLE_TEST_INJECTOR === 'true'`), verified absent from production `apps/desktop/dist/assets/*.js` by [productionBundle.test.ts](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/tests/productionBundle.test.ts).

## How to run it

```powershell
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm build
pnpm test
pnpm test:e2e
pnpm tauri dev
```

## What to try by hand (unchecked in `docs/HUMAN_TESTS.md`)

1. Launch `pnpm tauri dev`, open **Aim Training -> Gridshot**, click **Start Gridshot**, and verify real Pointer Lock feel (`unadjustedMovement: true`, cursor hidden, smooth camera rotation, no OS acceleration curve, or fallback banner if unsupported).
2. Test `Esc` pause (`"Click to resume"` overlay + 150 ms accidental-click guard on resume), `R` restart, `F3` debug overlay (counts/sec, event rate, refresh Hz), `F11` fullscreen, and confirm the completed Gridshot session and personal best persist in SQLite after closing and reopening the app.

## Independent verification results

| Check                                                                      | Result                                                                                                                                  |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm lint` (ESLint + Prettier)                                            | PASS (0 errors, 0 warnings, formatting clean)                                                                                           |
| `pnpm typecheck`                                                           | PASS (`core`, `engine`, `desktop`)                                                                                                      |
| `pnpm --filter @valo-sens-lab/desktop build`                               | PASS (`566ms`; production bundle verified free of `__VALO_TEST_INJECTOR__`)                                                             |
| `pnpm test`                                                                | PASS (`26` files, `518/518` tests: `376` core, `27` engine, `115` desktop incl. `productionBundle.test.ts`)                             |
| `pnpm exec vitest run --coverage --project engine`                         | PASS (`engine/src`: Stmts `100%`, Branch `89.04%`, Funcs `100%`, Lines `100%`)                                                          |
| `pnpm test:e2e`                                                            | PASS (`37/37` Playwright Chromium E2E tests in `34.4s`, incl. Gridshot pause/resume + scripted hits/miss + reload persistence)          |
| Red-flag scan (`packages/engine/src`, `apps/desktop/src/components/arena`) | PASS (0 hits in `packages/engine`; 0 network calls, 0 `41563`, 0 `any`; 1 shell session-seed `Math.random()` in `ArenaSession.tsx:222`) |

## Commits in Phase 3

- `32fbf8a` feat: add Canvas 2D arena renderer with projection, DPR, crosshair, and HUD
- `741d848` feat: add pointer-lock input shell with unadjusted fallback and pause handling
- `3ee9362` feat: add pure session state machine and Gridshot mode in `packages/engine`
- `dda04ca` feat: wire Gridshot arena UI, results screen, session save, F3 debug overlay, and E2E tests
- `5d4dada` fix: split `ArenaSession` under 400 lines and fix `productionBundle` test path

## Issues caught and repaired during Phase 3

1. `productionBundle.test.ts` pointed to `apps/dist/assets` instead of `apps/desktop/dist/assets`, silently skipping the bundle check -> fixed path and added `files.length > 0` assertion in `5d4dada`.
2. `ArenaSession.tsx` grew to `657` lines -> split into `ArenaSession.tsx` (`396`), `useArenaLoop.ts` (`249`), `useArenaKeyboard.ts` (`67`), `ArenaIdleOverlay.tsx` (`49`), and `arenaAudio.ts` (`50`) in `5d4dada`.
3. `handlePause` failed to update `phaseRef.current = 'paused'`, blocking `handleResume` -> caught by adding pause/resume to `gridshot.spec.ts` and fixed in `5d4dada`.
4. `PROGRESS.md` `Next:` line after `dda04ca` incorrectly pointed to Stage 2 -> corrected to Phase 4 in `5d4dada`.

## Known issues & risks

- `GRIDSHOT_MODE` in `packages/engine/src/modes/gridshot.ts` holds mutable target-cell tracking in module scope (safe for single sequential sessions; refactor to per-session state factory in Phase 5).
- `SessionEngine` `ttkMs` uses raw timestamp delta `t - visibleAtMs` rather than active-time delta across pauses (refine in Phase 5 for Flick/Headshot modes).
- Real mouse pointer-lock feel, `unadjustedMovement` behavior in WebView2, and live SQLite persistence across Tauri restarts await human verification in [docs/HUMAN_TESTS.md](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/docs/HUMAN_TESTS.md).

## Decisions made

- [docs/adr/001-resolved-decisions.md](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/docs/adr/001-resolved-decisions.md) (`D1`–`D13`).
- Added workspace dependency `@valo-sens-lab/engine` to `apps/desktop/package.json` and [docs/dependencies.md](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/docs/dependencies.md).

## Next step

Begin **Phase 4 — Calibration and diagnostics**: Wizard (Section 8.1) and Diagnostics page (Section 8.2), `countScale` applied to input and persisted to profile, calibration/diagnostic history saved, unit tests for calibration math, and `docs/HUMAN_TESTS.md` entries.
