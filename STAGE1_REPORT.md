# STAGE 1 REPORT — Valo Sens Lab

**Date:** 2026-12-25  
**Scope:** Stage 1 (Offline Core — Phases 0–8)

## Status

**STOPPED — waiting for human instruction `START STAGE 2`.**

Stage 2 (Valorant Tracker with mock data, backend, website) and Stage 3 (real Riot integration) have
not been started.

## What Works (Verified with Real Command Output)

All Stage 1 automated checks reported by `@verifier` (#32):

| Check                                  | Command                                                                                                            | Result                                                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Source ESLint (strict)                 | `pnpm exec eslint packages apps --ext .ts,.tsx --max-warnings 0`                                                   | **EXIT 0** (0 errors, 0 warnings)                                                                         |
| Prettier (source + docs)               | `pnpm exec prettier --check packages apps docs README.md SECURITY.md`                                              | **EXIT 0** (`All matched files use Prettier code style!`)                                                 |
| Root `pnpm lint`                       | `pnpm lint`                                                                                                        | Fixed after #32: `.agents/` & `.kilo/` ignored in `eslint.config.js` / `.prettierignore` (verified below) |
| Typecheck                              | `pnpm typecheck`                                                                                                   | **EXIT 0** (`core`, `engine`, `desktop`)                                                                  |
| Unit tests                             | `pnpm test`                                                                                                        | **EXIT 0** — **53/53 files, 822/822 passed** (`14.82s`)                                                   |
| Core coverage                          | `vitest run --coverage --project core`                                                                             | **EXIT 0** — 18/18 files, 492/492 passed (**96.85% Stmts, 86.41% Branch, 99.15% Funcs, 98.15% Lines**)    |
| Package & app builds                   | `core build`, `engine build`, `pnpm build`                                                                         | **EXIT 0** (`engine`: 13/13 files, 143/143 tests; `pnpm build`: 164 modules, `1.08s`)                     |
| Playwright E2E                         | `pnpm exec playwright test --config apps/desktop/playwright.config.ts --reporter=line --workers=2 --timeout=90000` | **EXIT 0** — **60/60 passed** (`2.8m`)                                                                    |
| Rust checks (`apps/desktop/src-tauri`) | `cargo fmt --check; cargo clippy -- -D warnings; cargo test`                                                       | **EXIT 0** — **2/2 passed** (`migration_registration_is_valid`, `capability_config_sanity`)               |
| Tauri release binary (`--no-bundle`)   | `pnpm tauri build --no-bundle`                                                                                     | **EXIT 0** (`4m 33s`)                                                                                     |
| Production npm audit                   | `pnpm audit --prod`                                                                                                | **EXIT 0** — 0 known vulnerabilities                                                                      |
| Production bundle audit                | Scan of `apps/desktop/dist/assets`                                                                                 | 0 injectors, 0 forbidden `cm/360` constant, 0 `.map` files, 1 Vite modulepreload same-origin `fetch(`     |

### Functional Summary by Phase

- **Phase 0–1 (Scaffold & Pure Core):** Formulas (`914.4 / (0.07 × eDPI)`), vector math, seeded
  `mulberry32` PRNG, stats, signal processing, Section 9 metrics, Williams design, scoring, and
  confidence rules (`96.85%` statement / `98.15%` line coverage).
- **Phase 2 (App Shell & Data):** Tauri 2 + React 19 + SQLite (`001_initial.sql`, 12 tables, WAL,
  FKs ON) + `localStorage` fallback (including fixed `exportAll()`/`getStorageStats()` for sessions,
  trials, results, and personal bests), onboarding, profile CRUD, Settings, export/delete controls.
- **Phase 3 (Engine Runtime & Gridshot):** DPR-aware Canvas 2D renderer, Pointer Lock shell with
  `unadjustedMovement: true` and fallback banner, debug overlay (`F3`), automatic pause on lock loss.
- **Phase 4 (Calibration & Diagnostics):** Guided calibration wizard (`countScale` opt-in), stability
  hold, click-response, movement smoothness, and history.
- **Phase 5 (13 Training Modes):** Gridshot, Microshot, Flick, Precision, Tracking, Headshot, Reflex,
  Crosshair Stability (trajectory plot), Sixshot, Moving Target, Close-range Flick, Target Switching,
  and Valorant-style Practice (generic shapes, no Riot assets).
- **Phase 6 (Sensitivity Lab):** Planner, Williams-design balanced block runner, blind mode, 20 s
  enforced rest (skip after 10 s), checkpointing/resume, `analyzeSensitivityRun`, persistence, results
  view, SVG `±1 SE` charts, sortable table, two-setting comparison view, Deathmatch validation plan
  with diary, and JSON/CSV export.
- **Phase 7 (Analytics, Coach & Daily Plan):** Pure core aggregations, coaching rules (`< 3` session
  trend guard), and daily plan adaptation; SVG/Canvas analytics charts; like-for-like PBs; coaching
  cards; neutral non-guilt daily plan UI with `/training?mode=<id>` launch links; disabled Stage 1
  LLM stub.
- **Phase 8 (Hardening & Docs):** Production sourcemaps disabled (`0 .map` files), updated
  `README.md`, `SECURITY.md`, `docs/dependencies.md`, `docs/HUMAN_TESTS.md`, and new
  `docs/architecture.md`, `docs/development.md`, `docs/sensitivity-protocol.md`, `docs/privacy.md`,
  `docs/security-review.md`, `docs/performance-report.md`, and `docs/release-notes-v0.1.0.md`.

## Measured Sizes

Full breakdown in [docs/performance-report.md](docs/performance-report.md):

- **Frontend JS (`apps/desktop/dist/assets`, 17 files):** `645,402 B` (`630.28 KB`), gzip
  `195,941 B` (`191.35 KB`).
- **Frontend CSS (`apps/desktop/dist/assets`, 2 files):** `45,614 B` (`44.54 KB`), gzip `9,395 B`
  (`9.17 KB`).
- **Frontend Total (17 JS + 2 CSS, 0 `.map`):** `691,016 B` (`674.82 KB`), gzip `205,336 B`
  (`200.52 KB`).
- **Release executable (`apps/desktop/src-tauri/target/release/valo-sens-lab.exe`):**
  **`6,675,456` bytes (`6.37 MB`)**.
- **NSIS/MSI installer:** Not built locally (bundler tools absent).

## Untested / Human-Only Checks

29 items remain unchecked in [docs/HUMAN_TESTS.md](docs/HUMAN_TESTS.md), including:

- Clean-clone GUI launch and live zero-outbound-network inspection (`Resource Monitor`, Wireshark,
  or `netstat -b`).
- Real-mouse pointer lock feel, `unadjustedMovement` behavior, and physical swipe calibration.
- Full human Quick run, cross-restart resume, results review, export/delete round-trip.
- Performance budgets on target mid-range Windows hardware (cold startup ≤ 1.5 s, idle RAM ≤ 150 MB,
  p99 frame time ≤ 8.3 ms, input handler ≤ 0.2 ms, GC pauses, clean process exit).
- Built Windows installer install/run/uninstall verification.

## Known Limitations

- **No local Windows installer build:** `makensis.exe`, `candle.exe`, `light.exe`, and `wix.exe` are
  not installed locally and `%LOCALAPPDATA%\tauri` is absent; only `valo-sens-lab.exe` (`--no-bundle`)
  was produced.
- **Root `pnpm lint` config (resolved post-#32):** `eslint.config.js` and `.prettierignore` were
  updated to ignore `.agents/` and `.kilo/` so root `pnpm lint` passes without modifying skill scripts.
- **Package versions:** `package.json`, `apps/desktop/package.json`, `Cargo.toml`, and
  `tauri.conf.json` remain at `0.0.0` (bump to `0.1.0` before tagging).
- **WebView2 prerequisite:** `bundle.windows.webviewInstallMode.type` is `"skip"` (offline-first).
- **Browser Pointer Lock:** Uses WebView2 Pointer Lock rather than native Win32 raw input.
- **HFOV approximation:** `103°` default is an approximation, not official Riot data.
- **Valorant Tracker:** Static Stage 2 placeholder making zero network calls.
- **No `scripts/measure-size.ps1` / `scripts/measure-startup.ps1` yet.**

## Open Risks

1. **Dev-only npm advisory:** `pnpm audit` reports 1 high severity issue in transitive `parse5`
   (`>=7.0.0 <8.1.1`, patched `>=8.1.1`, path `apps__desktop>@types/jsdom>parse5`,
   `GHSA-wp8c-jm64-5g84`). Not shipped in production (`pnpm audit --prod`: 0 vulnerabilities), but
   should be upgraded/overridden.
2. **Rust crate advisories unverified:** `cargo-audit` / `cargo-deny` are not installed locally to
   audit the 441 crates in `apps/desktop/src-tauri/Cargo.lock`.
3. **Unmeasured runtime budgets:** Frame pacing, input latency, RAM, and startup time have not yet
   been profiled on target hardware.
4. **Live `sql:allow-execute` surface:** Accepted for Stage 1 offline use; mitigated by `script-src
'self'`, parameterized queries, Valibot validation, and zero HTML-injection/eval APIs.
5. **Legal review pending:** `docs/privacy.md` (and any future Terms of Service) has not undergone
   legal review.

---

**STOPPED — waiting for human instruction `START STAGE 2`.**
