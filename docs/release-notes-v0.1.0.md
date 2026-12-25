# Release Notes — v0.1.0 (DRAFT)

**Status:** Draft — Stage 1 automated verification complete; **not yet tagged or released**.  
**Package version note:** `package.json`, `apps/desktop/package.json`,
`apps/desktop/src-tauri/Cargo.toml`, and `apps/desktop/src-tauri/tauri.conf.json` currently declare
`0.0.0`. Bump versions to `0.1.0` before cutting a tagged release.

## Automated Verification Summary (2026-12-25)

- **Unit tests (`pnpm test`):** **53/53 files, 822/822 tests passed** (`14.82s`).
- **Core coverage (`vitest run --coverage --project core`):** **18/18 files, 492/492 tests passed**
  — **96.85% Stmts | 86.41% Branch | 99.15% Funcs | 98.15% Lines**.
- **Typecheck (`pnpm typecheck`):** exit 0 (`core`, `engine`, `desktop`).
- **Playwright E2E:** **60/60 passed** (`2.8m`).
- **Builds:** `core`, `engine`, and `pnpm build` exit 0 (`164 modules`, `1.08s`).
- **Production assets (`apps/desktop/dist/assets`):** 17 JS + 2 CSS, **0 `.map` files**,
  `691,016 B` (`674.82 KB`) raw / `205,336 B` (`200.52 KB`) gzip.
- **Rust (`apps/desktop/src-tauri`):** `cargo fmt --check`, `cargo clippy -- -D warnings`, and
  `cargo test` (**2/2 passed**) exit 0.
- **Tauri release executable (`pnpm tauri build --no-bundle`):** exit 0 (`4m 33s`),
  `valo-sens-lab.exe` = **`6,675,456` bytes (`6.37 MB`)**.
- **Lint note:** `eslint packages apps --ext .ts,.tsx --max-warnings 0` and `prettier --check
packages apps docs README.md SECURITY.md` both exited 0 during verification #32. `eslint.config.js`
  and `.prettierignore` were subsequently updated to ignore `.agents/` and `.kilo/` so root
  `pnpm lint` passes cleanly.

## Remaining Before Public Release

- **Windows installer bundle:** `makensis.exe` / WiX tools are not installed locally, so only
  `--no-bundle` (`valo-sens-lab.exe`) was built. Build and test the NSIS/MSI installer in CI or on a
  machine with bundler tools.
- **Version bump:** Update `0.0.0` → `0.1.0` across workspace manifests before tagging.
- **Dependency audits:**
  - `pnpm audit --prod`: **0 known vulnerabilities**.
  - Full `pnpm audit` (devDependencies): 1 high advisory in dev-only transitive `parse5` via
    `@types/jsdom` (`GHSA-wp8c-jm64-5g84`).
  - `cargo-audit` / `cargo-deny` is not installed locally; Rust advisories are unverified.
- **Live runtime benchmarks:** Startup time, idle RAM, p99 frame time, input handler latency, and
  GC pauses remain unverified on target hardware (see
  [docs/performance-report.md](performance-report.md)).
- **Human-only checklist:** Complete [docs/HUMAN_TESTS.md](HUMAN_TESTS.md) (29 unchecked items).

## Implemented Features (Stage 1 Offline Core)

### Pure Core & Aim Engine

- Correct sensitivity formulas (`eDPI = DPI × sens`, `cm/360 = 914.4 / (0.07 × eDPI)`,
  `in/360 = cm/360 / 2.54`).
- Pure, deterministic `@valo-sens-lab/core`: math, projection, `mulberry32` PRNG, stats, signal
  processing, Section 9 metrics, Williams design, scoring/confidence engine, analytics aggregations,
  rule-based coach, and daily plan adaptation (split cleanly into focused modules).
- Pure `@valo-sens-lab/engine`: session state machine, Sensitivity Lab block runner, and 13 aim
  modes (Gridshot, Microshot, Flick, Precision, Tracking, Headshot, Reflex, Crosshair Stability,
  Sixshot, Moving Target, Close-range Flick, Target Switching, and Valorant-style Practice).

### Desktop App Shell & Data

- Tauri 2 + React 19 + TypeScript + Vite + Tailwind CSS v4 + Canvas 2D shell.
- Local SQLite persistence (`valo_sens_lab.db` via `tauri-plugin-sql`, WAL mode, foreign keys ON,
  12 tables, migration `001_initial.sql`) with `localStorage` fallback for browser dev (including
  fixed `exportAll()` / `getStorageStats()` coverage of persisted sessions, trials, results, and
  personal bests).
- Onboarding modal with skip, profile CRUD, Settings (crosshair, target/colorblind-safe colors,
  HFOV approximation `103°`, invert Y, WebAudio synthesized beeps, debug overlay `F3`, storage stats,
  JSON export, clear cached trajectories, delete-all confirmation).
- First-person Canvas 2D renderer with DPR scaling, Pointer Lock shell with
  `unadjustedMovement: true`, adjusted-movement fallback banner, automatic pause on lock loss/blur,
  and stability trajectory canvas plot.

### Calibration & Mouse Diagnostics

- Calibration wizard: profile check, idle noise, swipe distance DPI check with optional
  `countScale` correction, acceleration check, and browser event-rate estimate.
- Diagnostics page: stability hold, click-response, movement smoothness, and history (explicitly
  labeled as measurement tools, not medical assessments).

### Sensitivity Lab (Phase 6 Complete)

- Presets (`quick`, `standard`, `full`), candidate validation (`0.01` steps, 2–10 candidates),
  Williams-design balanced block ordering, shared round seeds, blind mode ON by default, 66-step
  blocks, 20 s enforced rest (skippable after 10 s), and per-step checkpointing/resume.
- Analysis & results UI: `analyzeSensitivityRun` + `labAnalysis.ts`, persistence of runs/blocks/
  analysis in SQLite and `localStorage`, exact Medium/High vs Low headers/messages, driver
  explanation, feasibility/edge-bias/fatigue warnings, SVG charts with `±1 SE` bars and plateau
  band, sortable candidate table, two-setting comparison view with opt-in combined runs, Section
  10.9 Deathmatch validation plan with local diary, and JSON/CSV export.

### Analytics, Rule-Based Coach & Daily Plan (Phase 7 Complete)

- Analytics page: SVG `LineChart` (rolling average), `BarChart`, `Sparkline`, `ScatterErrorChart`
  (`±1 SE`), 5 sensitivity curves, Canvas 2D stability trajectory plot, like-for-like personal bests
  table, and strict `< 3 sessions` trend guard.
- Coach page: deterministic coaching cards separating **Measured Fact** from **Suggestion:** with
  evidence counts, disabled Stage 1 LLM stub (`Disabled in Stage 1 — offline only`), and neutral
  non-guilt daily plan checklist with duration budgets, adaptation, and `/training?mode=<id>` launch
  links wired into `TrainingPage.tsx`.

### Security & Privacy Baseline

- Zero network access in Stage 1 (`connect-src 'none'`, zero `fetch(`/XHR/WebSocket calls in source
  code, no telemetry).
- Deny-by-default Tauri capabilities (`core:default`, `core:window:default`, `sql:default`,
  `sql:allow-execute`).
- Test-only injectors guarded by `VITE_ENABLE_TEST_INJECTOR === 'true'` and verified absent from
  `apps/desktop/dist/assets/*.js`.
- Production source maps disabled (`sourcemap: mode !== 'production'`, 0 `.map` files verified).
- Full details: [docs/security-review.md](security-review.md) and [docs/privacy.md](privacy.md).

## Known Limitations

- Windows-only build/verification target; WebView2 must already be installed
  (`webviewInstallMode.type: "skip"`).
- Uses browser Pointer Lock rather than native Win32 raw input.
- Valorant-style Practice uses generic canvas shapes (simulated practice, not an official mode).
- Valorant Tracker page is a static Stage 2 placeholder with zero network access.
