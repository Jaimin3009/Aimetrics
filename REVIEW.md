# REVIEW.md — Phase 2 (App Shell and Data)

**Date:** 2026-12-20  
**Stage:** Stage 1 (Offline Core)  
**Status:** Phase 2 complete (3/3 checklist items verified; 439 unit tests + 36 Playwright E2E tests + 2 Rust tests passing)

## What was built

- **App shell, navigation, design tokens & base components** (`apps/desktop/src/`):
  - Collapsible left sidebar ([Sidebar.tsx](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/components/layout/Sidebar.tsx)) with Stage 1 routes (`Dashboard`, `Aim Training`, `Sensitivity Lab`, `Mouse Diagnostics`, `Analytics`, `Coach`, `Settings`) **plus** `"Valorant Tracker"` marked `"Coming Soon"` ([TrackerPage.tsx](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/pages/TrackerPage.tsx), Stage 2 gated, zero network calls).
  - Lazy-loaded `HashRouter` routing ([routes.tsx](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/app/routes.tsx)) with `Suspense` loading fallback.
  - Section 13.2 dark design tokens (`--bg: #0E0F13`, `--surface: #16181F`, `--surface-2: #1E212B`, `--border: #2A2E3A`, `--text: #E8EAF0`, `--muted: #9AA1B2`, `--accent: #8B5CF6`, `--danger: #EF4444`, `--ok: #22C55E`, `--warn: #F59E0B`), `10px` radius, `prefers-reduced-motion`, and visible focus rings in [index.css](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/styles/index.css).
  - Accessible UI primitives in `apps/desktop/src/components/ui/`: `Button`, `Card`, `Input`, `Select`, `Toggle`, `Badge`, `Modal` (`role="dialog"`, `aria-modal="true"`, Escape-to-close), `EmptyState`, `ErrorState`, `LoadingState`.
- **SQLite persistence, migrations & repository layer**:
  - Added stable Tauri 2 SQLite plugin `tauri-plugin-sql` `2.7.0` (`sqlite` feature) and `@tauri-apps/plugin-sql` `2.7.0`, recorded in [docs/dependencies.md](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/docs/dependencies.md).
  - Deny-by-default capabilities ([capabilities/default.json](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src-tauri/capabilities/default.json)) with `sql:default` and `sql:allow-execute`; Stage 1 `connect-src 'none'` CSP intact.
  - Initial schema migration ([001_initial.sql](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src-tauri/migrations/001_initial.sql)) creating all 12 Stage 1 tables, FK constraints (`PRAGMA foreign_keys = ON;`), WAL mode, CHECK constraints, and FK/composite indexes (no typed `eDPI` column).
  - Registered migrations in [lib.rs](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src-tauri/src/lib.rs) with Rust unit tests in [migration_test.rs](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src-tauri/src/migration_test.rs).
  - Strict `valibot` schemas ([schemas.ts](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/data/schemas.ts)), `SqlExecutor` abstraction ([db.ts](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/data/db.ts)), and typed repositories in `apps/desktop/src/data/repositories/` (`profilesRepo` with idempotent Section 1.1 Owner profile seed, `settingsRepo`, `sessionsRepo` with `Float32Array` trajectory blob encoding, `calibrationsRepo`, `sensRunsRepo`, `personalBestsRepo`, `trainingPlansRepo`, `diagnosticsRepo`, and `maintenanceRepo` for validated `exportAll`, `deleteAll`, `clearCachedTrajectories`, and real `getStorageStats`).
  - Dual runtime [appData.ts](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/data/appData.ts) + [localStorageDataService.ts](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/data/localStorageDataService.ts) (SQLite in Tauri desktop runtime; `localStorage` fallback during Vite/Playwright browser sessions).
- **Onboarding, Dashboard, Profile CRUD & Settings**:
  - First-launch onboarding wizard ([OnboardingModal.tsx](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/components/OnboardingModal.tsx)) with Section 13.2 hero copy, `"START MY AIM ANALYSIS"`, `"VIEW HOW IT WORKS"`, `"Skip"`, editable preloaded Owner profile, and optional calibration intro.
  - [DashboardPage.tsx](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/pages/DashboardPage.tsx) & [ProfileEditorModal.tsx](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/components/ProfileEditorModal.tsx) with live computed `eDPI`, `cm/360`, and `in/360` via `@valo-sens-lab/core`, multi-profile create/switch/edit/delete, and honest empty states for sessions, trends, Sensitivity Lab, personal bests, calibration, and Stage 2 tracker.
  - [SettingsPage.tsx](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/apps/desktop/src/pages/SettingsPage.tsx) with crosshair style/size/color, target color & colorblind-safe toggle, HFOV (`103°` with approximation note), invert Y, synthesized WebAudio test beep, debug overlay toggle, real storage stats, JSON export download, trajectory cache clear, and confirmation-gated Delete All Data.

## How to run it

```powershell
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
pnpm tauri dev
```

## What to try by hand (unchecked in `docs/HUMAN_TESTS.md`)

1. Run `pnpm tauri dev`, inspect the first-launch onboarding wizard (`"YOUR PERFECT SENSITIVITY IS WAITING."`), test `"Skip"` and profile editing, then restart the Tauri app and confirm profile + settings data persists in SQLite.
2. Verify `"Valorant Tracker"` sidebar item shows `"Coming Soon"` with zero outbound network requests.
3. Try Settings `"Export All Data (JSON)"` and `"Delete All Data"` in the real Tauri WebView2 window.

## Independent verification results

| Check                                                            | Result                                                                                                        |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `pnpm lint` (ESLint + Prettier)                                  | PASS (0 errors, 0 warnings, formatting clean)                                                                 |
| `pnpm typecheck`                                                 | PASS (`core`, `engine`, `desktop`)                                                                            |
| `pnpm test`                                                      | PASS (`19` files, `439` tests passed: `376` core, `2` engine, `61` desktop incl. `16` temp-SQLite repo tests) |
| `pnpm --filter @valo-sens-lab/desktop build`                     | PASS (`696ms`, route-split lazy chunks)                                                                       |
| `pnpm test:e2e`                                                  | PASS (`36/36` Playwright Chromium E2E tests in `31.9s`)                                                       |
| `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test` | PASS (`2/2` Rust tests passed: `migration_registration_is_valid`, `capability_config_sanity`)                 |
| Red-flag scan (`apps/desktop/src/`)                              | PASS (`0` hits for `41563`, `fetch(`, `XMLHttpRequest`, `WebSocket`, remote URLs, `TODO`/`FIXME`, `any`)      |

## Commits in Phase 2

- `d87b98a` feat: implement Phase 2 Item 1 - Layout, sidebar, routes, design tokens, base components, settings page
- `9cdcdc7` fix: wire dashboard nav buttons and update PROGRESS.md for Phase 2.1
- `b0d8217` feat: add tauri-plugin-sql, initial SQLite migration, and Rust tests
- `ae08454` docs: append Phase 2 Task 2a report to PROGRESS.md
- `f10ba5a` feat: add SQLite repositories, valibot schemas, owner profile seed, and repo tests
- `26f265d` feat: add onboarding wizard, profile CRUD UI, dashboard empty states, and storage actions
- `1be7917` fix: fix onboarding skip/reload persistence and all E2E tests

## Issues caught and repaired during Phase 2

1. `d87b98a` left 3 Dashboard header buttons without `onClick` handlers and did not update `PROGRESS.md` -> wired and logged in `9cdcdc7`.
2. Upstream `nvidia/nvidia/nemotron-3-ultra-550b-a55b` returned HTTP 400 DEGRADED -> human approved switching OpenCode to `nvidia/nvidia/nemotron-3.5-super-vl-120b-a12b`.
3. `26f265d` failed 5/36 Playwright E2E tests (`OnboardingModal` skip calling `setOnboardingCompleted(false)`, `addInitScript` clearing `localStorage` on every reload, stale button text, `54.31 cm` vs `54.43 cm` math in E2E assertion, delete-all onboarding reopen reactivity) and had 2 files over 400 lines -> repaired and split in `1be7917` (`36/36` E2E green).

## Known issues & risks

- `apps/desktop/src/styles/index.css` (`638` lines), `apps/desktop/src/pages/DashboardPage.tsx` (`477` lines), and `apps/desktop/src/pages/SettingsPage.tsx` (`571` lines) exceed the ~400-line guideline; acceptable for now, consider splitting sub-sections if they grow in Phases 3–7.
- Live Tauri SQLite runtime (`pnpm tauri dev`) persistence has not been manually launched/verified by a human yet (`docs/HUMAN_TESTS.md` Phase 2 checkboxes remain unchecked; automated SQLite tests ran via `node:sqlite`, and Playwright E2E tests exercised the `localStorage` browser adapter).

## Decisions made

- [docs/adr/001-resolved-decisions.md](file:///C:/Users/jaimin/Downloads/Valo%20sense%20lab/docs/adr/001-resolved-decisions.md) (`D1`–`D13`).
- Pinned `tauri-plugin-sql` `2.7.0` / `@tauri-apps/plugin-sql` `2.7.0` (avoiding `3.0.0-alpha.*`).
- Added `"Valorant Tracker"` sidebar navigation item marked `"Coming Soon"` with zero network calls per user instruction.

## Next step

Begin **Phase 3 — Aim engine runtime + Gridshot**, starting with Task 3.1: **Canvas renderer with projection, DPR handling, crosshair, and HUD**.
