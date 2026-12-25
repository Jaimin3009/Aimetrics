# Development Guide

## Prerequisites (Windows)

All commands assume Windows PowerShell 5.1+ (use `;` instead of `&&` on PowerShell 5.1). Verified
toolchain versions are documented in [docs/toolchain.md](toolchain.md):

1. **Node.js** `>= 20.0.0` (verified: `v26.15.1`)
2. **pnpm** `12.30.1` (matches `packageManager` in root `package.json`)
3. **Rust stable** (`stable-x86_64-pc-windows-msvc`, verified: `1.100.1`)
4. **Visual Studio C++ Build Tools** (MSVC)
5. **Microsoft Edge WebView2 Runtime** (pre-installed on most Windows 10/11 systems)

If any prerequisite is missing, install it before running `pnpm tauri dev` or `pnpm tauri build`.

## Initial Setup

```powershell
pnpm install --frozen-lockfile
```

To run Playwright E2E tests locally, install the Chromium browser binary once:

```powershell
pnpm exec playwright install chromium
```

No `.env` file is required for Stage 1 (the app is fully offline). See `.env.example` for the
template; never commit real `.env` files or secrets.

## Workspace Scripts

Root scripts defined in `package.json`:

| Command            | What It Runs                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------ |
| `pnpm dev`         | Vite dev server for `@valo-sens-lab/desktop` on `http://localhost:1420` (uses `localStorage` fallback) |
| `pnpm tauri dev`   | Launches the Tauri 2 desktop window with live Vite frontend reload and SQLite                          |
| `pnpm lint`        | `eslint . --ext .ts,.tsx --max-warnings 0` and `prettier --check .`                                    |
| `pnpm format`      | `prettier --write .`                                                                                   |
| `pnpm typecheck`   | `tsc --noEmit` across `@valo-sens-lab/core`, `@valo-sens-lab/engine`, and `@valo-sens-lab/desktop`     |
| `pnpm test`        | `vitest run` across the workspace                                                                      |
| `pnpm test:e2e`    | `playwright test -c apps/desktop/playwright.config.ts`                                                 |
| `pnpm build`       | `tsc --noEmit && vite build` in `apps/desktop` (outputs `apps/desktop/dist`)                           |
| `pnpm tauri build` | Builds the release frontend and Tauri 2 Rust binary / installer bundle                                 |

Rust checks (run inside `apps/desktop/src-tauri`):

```powershell
cd apps/desktop/src-tauri
cargo fmt --check
cargo clippy -- -D warnings
cargo test
```

Package-scoped commands can be run with `--filter`:

```powershell
pnpm --filter @valo-sens-lab/core typecheck
pnpm --filter @valo-sens-lab/engine test
pnpm exec vitest run packages/core/tests/formulas.test.ts
```

## Testing Pyramid

1. **Unit & property tests (`packages/core/tests/`, `packages/engine/tests/`)**:
   - Pure formulas, vector math, PRNG determinism, signal processing, Section 9 metrics with scripted
     trajectories, Williams-design balance, scoring, and confidence rules.
   - `fast-check` is available for property-based tests.
   - Engine state machines fed scripted event streams for all 13 modes plus `labRunner`.
2. **Repository & UI tests (`apps/desktop/tests/`)**:
   - SQLite repository tests using `apps/desktop/tests/helpers/nodeSqliteExecutor.ts` against a
     temporary database (migrations, CRUD, transactions, export/delete).
   - React component and store tests using Vitest + `@testing-library/react` + `jsdom`.
   - `productionBundle.test.ts` verifies that test-only injectors (`__VALO_TEST_INJECTOR__`,
     `__VALO_CALIBRATION_TEST_INJECTOR__`) are absent from `apps/desktop/dist/assets/*.js`.
3. **Rust tests (`apps/desktop/src-tauri/src/migration_test.rs`)**:
   - Validates migration registration, pragmas, 12 tables, FK indexes, `CHECK` constraints, no typed
     `edpi` column, deny-by-default capabilities, and strict CSP (`connect-src 'none'`).
4. **E2E tests (`apps/desktop/tests/e2e/`)**:
   - Playwright Chromium specs covering smoke, navigation, Gridshot, training modes, diagnostics,
     lab planner, and lab Quick run.
   - Automated input uses test-only injectors guarded by `VITE_ENABLE_TEST_INJECTOR === 'true'`.
5. **Human tests (`docs/HUMAN_TESTS.md`)**:
   - Checks that require a real mouse, monitor, and Windows host (pointer lock feel, unadjusted
     movement, swipe calibration, offline verification, release installer). Never checked by agents.

## Code Conventions

- **TypeScript strict mode**; avoid `any` (comment justification if unavoidable).
- **Pure core/engine**: No DOM, no Tauri, no `Date.now()`, no `Math.random()` in `packages/core` or
  `packages/engine`.
- **Units in names** when not obvious (`rDeg`, `tMs`, `cmPer360`, `hfovDeg`). Angles in degrees,
  time in milliseconds, distances in centimeters.
- **No per-frame React re-renders**: Canvas 2D training loop uses refs.
- **Files under ~400 lines** with one clear responsibility per file.
- **Storage access** only via `apps/desktop/src/data/repositories/` and `DataService`. Never edit a
  released SQL migration; add a new numbered file instead.
- **Formatting**: Prettier (`printWidth: 100`, `singleQuote: true`, `trailingComma: 'es5'`,
  `arrowParens: 'avoid'`, `endOfLine: 'lf'`).
- **Commits**: Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
- **Dependencies**: Verify existence (`npm view` / `cargo search`) and record every added dependency
  in [docs/dependencies.md](dependencies.md).

## ADR Workflow

Record architectural decisions that deviate from or extend existing choices in
`docs/adr/NNN-title.md` (see [docs/adr/001-resolved-decisions.md](adr/001-resolved-decisions.md)).
Include:

1. Title, status (`Proposed` / `Accepted` / `Superseded`), and date.
2. Context and constraints.
3. Decision and alternatives considered.
4. Consequences and trade-offs.

## CI Pipeline

`.github/workflows/ci.yml` runs five jobs on `windows-latest` for pushes and pull requests to
`master`:

- `lint-and-typecheck` (`pnpm lint`, `pnpm typecheck`)
- `unit-tests` (`pnpm test`)
- `build` (`pnpm build`)
- `e2e-tests` (`playwright install chromium --with-deps`, `pnpm test:e2e`)
- `rust-checks` (`cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`)

## Release Build Steps

1. Confirm `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, and Rust checks pass.
2. Run `pnpm build` and confirm `apps/desktop/tests/productionBundle.test.ts` passes with no test
   injector symbols in `apps/desktop/dist/assets/*.js`.
3. Run `pnpm tauri build` (with `VITE_ENABLE_TEST_INJECTOR` unset).
4. Note: `apps/desktop/src-tauri/tauri.conf.json` currently sets `bundle.windows.webviewInstallMode`
   to `"skip"`, so the built installer assumes WebView2 is already installed.
5. Verify the release binary/installer offline and complete the Phase 8 checklist in
   [docs/HUMAN_TESTS.md](HUMAN_TESTS.md).
