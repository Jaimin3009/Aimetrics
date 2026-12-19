# REVIEW.md — Phase 1 (Pure Core Library)

**Date:** 2026-12-19  
**Stage:** Stage 1 (Offline Core)  
**Status:** Phase 1 complete (5/5 checklist items verified; `packages/core` coverage 98.37% lines / 97.38% statements ≥ 85%)

## What was built

Pure TypeScript core library in `packages/core` (zero DOM, zero Tauri, zero `Date.now()`, zero `Math.random()`, every file under 400 lines):

- **Game profile & sensitivity formulas** ([packages/core/src/games/valorant.ts](packages/core/src/games/valorant.ts), [packages/core/src/formulas.ts](packages/core/src/formulas.ts)):
  - `GameProfile` interface and `VALORANT_PROFILE` (`yawDegPerCount = 0.07`, `defaultHfovDeg = 103`, `minSens = 0.01`, `maxSens = 10`).
  - `eDPI = DPI × sens`, `cm/360 = 914.4 / (0.07 × eDPI)`, `in/360 = cm/360 / 2.54`, round-trip conversions, `degreesPerCount`, and input validation (rejecting non-finite / `<= 0` inputs).
  - Verified against all 8 Section 8.4 vectors (`0.14`–`0.21` at `800` DPI within `±0.001`).
- **3D angle math, camera projection, hit test & seeded PRNG** ([packages/core/src/math.ts](packages/core/src/math.ts), [packages/core/src/prng.ts](packages/core/src/prng.ts)):
  - `anglesToUnitVec`, `angularDistanceDeg`, `hitTest`, `focalLengthPx`, `projectVector`, `projectAngles`, `targetBoundaryVectors` (24-point tangent-basis circle).
  - Deterministic `mulberry32` / `createRng` (`next`, `range`, `int`, non-mutating Fisher-Yates `shuffle`).
- **Statistics & robust normalization** ([packages/core/src/stats.ts](packages/core/src/stats.ts)):
  - `mean`, `variance`, `sd`, `se`, `median`, `mad`, `cv`, `spearman` (average ranks on ties), `quantile`, `robustZScore` (MAD with SD fallback), `robustNormalize` (`50 ± 15z` clipped to `[0, 100]`).
- **Signal processing** ([packages/core/src/signal.ts](packages/core/src/signal.ts)):
  - 5-sample central-difference angular `computeSpeed`, `findOnset` (`≥ 10°/s` for `≥ 15 ms`), `findPrimarySubmovement`, `countCorrectionPeaks` (`≥ 12°/s`), `resampleUniform` (with yaw unwrap), first-order RC `lowPassFirstOrder` / `highPassFirstOrder`, and exact overlapping-window Pearson `crossCorrelationLagMs` (`±300 ms`).
- **Section 9 metrics & documentation** ([packages/core/src/metrics/](packages/core/src/metrics/), [docs/metrics.md](docs/metrics.md)):
  - Flick (`flick.ts`): `eAlongDeg`, overshoot/undershoot/on-target classification, correction count, TTA, TTK, normalized final error, first-shot accuracy, path efficiency.
  - Stability (`stability.ts`): 250 Hz resampling, mean/RMS radial deviation, `σx`/`σy`, bias, path length/s, 6 Hz HPF jitter RMS, 2 Hz LPF drift RMS, unintentional corrections (`≥ max(0.03°, 2 counts)` and `< 15°/s`), `angularStepDeg`, 70/30 `stabilityScore`.
  - Tracking (`tracking.ts`): time-on-target %, MAE, RMSE, lag (ms), lost-target events (`> 150 ms`), mean reacquisition time, per-second consistency CV.
  - Reaction (`reaction.ts`): valid RT stats (`mean`, `best`, `worst`, `sd`) excluding anticipations (`< 100 ms` default, configurable), `falseClicks`.
  - Consistency (`consistency.ts`): block TTK/error CV and cross-round SD.
- **Sensitivity Lab protocol & confidence scoring** ([packages/core/src/protocol.ts](packages/core/src/protocol.ts), [packages/core/src/scoring.ts](packages/core/src/scoring.ts)):
  - `williamsDesign(n)` (even `n` rows, odd `2n` design + reverse) verified balanced for `N = 2..8`; `generateBlockSchedule` with seeded blind labels; `fatigueCheck` (`|Spearman ρ| > 0.7`).
  - `ALGORITHM_VERSION = 'v1'`, `DEFAULT_WEIGHTS` (sum `100`), `PAD_WIDTH_CM`, `feasibilityCheck` (`turn180 > 0.6 × padWidth`), `edgeBiasWarning`, `scoreModule`, `analyzeSensitivityRun` (winner, runner-up, 1-SE plateau, paired round win counts, pooled SE, High/Medium/Low confidence tiers).

## How to run it

```powershell
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm exec vitest run --coverage --project core
pnpm tauri dev
```

## What to try by hand (unchecked in `docs/HUMAN_TESTS.md`)

- No human-only tests exist for Phase 1 (pure core library; all verified via unit tests and scripted trajectories).
- Phase 0 human checks (clean clone `pnpm tauri dev` launch and zero outbound network verification) remain unchecked in [docs/HUMAN_TESTS.md](docs/HUMAN_TESTS.md).

## Independent verification results

| Check                                            | Result                                                                                        |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `pnpm lint` (ESLint + Prettier)                  | PASS (0 errors, 0 warnings, formatting clean)                                                 |
| `pnpm typecheck`                                 | PASS (`core`, `engine`, `desktop`)                                                            |
| `pnpm test`                                      | PASS (`15` test files, `380` tests passed: `376` core, `2` engine, `2` desktop)               |
| `pnpm exec vitest run --coverage --project core` | PASS (`13` files, `376` tests; Stmts `97.38%`, Branch `88.97%`, Funcs `100%`, Lines `98.37%`) |
| Red-flag scan (`packages/core/src`, `tests`)     | PASS (`0` hits for `41563`, `Math.random`, `Date.now`, `fetch(`, `TODO`, `FIXME`)             |

## Commits in Phase 1

- `7288c5b` feat: implement sensitivity formulas and Valorant profile with Section 8.4 vectors
- `669c830` feat: add core angle math, projection, hit test, and seeded PRNG
- `82a7f49` feat: add core statistics and robust normalization helpers
- `488c782` feat: add core signal processing helpers
- `4f4ae63` feat: add flick and stability metrics with scripted trajectory tests
- `ed5a41c` feat: add tracking, reaction, consistency metrics, fix lag correlation, and add docs/metrics.md
- `9b5b928` feat: add Williams design protocol, scoring, and confidence engine

## Issues caught and repaired during Phase 1

1. Phase 1 Task 1 had a dummy `expect(true).toBe(true)` assertion and duplicate `Open issues` line -> replaced with real assertions and cleaned in `7288c5b`.
2. Phase 1 Task 4b initially had a math bug in `crossCorrelationLagMs` (dividing shrinking overlap covariance by global `stdX * stdY * count`), off-target boundary (`>= 150 ms` vs `> 150 ms`), unclosed reacquisition average, and `cv()` returning `NaN` when `sd === 0` -> fixed in `ed5a41c`.
3. Phase 1 Task 5 restored the non-default `anticipationThresholdMs: 150` test in `reaction.test.ts` and replaced hardcoded `1` in `sampleCounts` with `rounds` in `9b5b928`.

## Known issues & risks

- `packages/core/src/metrics/index.ts` is a barrel re-export showing `0%` in v8 coverage (overall `packages/core` still `98.37%` lines / `97.38%` statements).
- `apps/desktop` still contains the Phase 0 placeholder UI until Phase 2 builds the app shell, SQLite data layer, onboarding, and settings.
- Human GUI checks from Phase 0 remain unexecuted.

## Decisions made

- [docs/adr/001-resolved-decisions.md](docs/adr/001-resolved-decisions.md) (`D1`–`D13`).
- Formula reference documented in [docs/metrics.md](docs/metrics.md).

## Next step

Begin **Phase 2 — App shell and data**, starting with Task 2.1: **Layout, sidebar (including a "Valorant Tracker" item marked "Coming Soon" with no network calls), routes, design tokens, base components, and settings page**.
