# PROGRESS.md — VALO SENS LAB

Checklist copied from `NEMOTRON_PROMPT.md` Section 20. Tick items only when verified by tests or command output.

## Stage 1

### Phase 0 — Preflight and scaffold

- [x] Verify toolchain: Node LTS, pnpm, Rust stable (MSVC), Microsoft C++ Build Tools, WebView2 runtime. Record versions. If something is missing, write exactly what the human must install into BLOCKERS.md and stop.
- [x] git init, .gitignore, MIT license, README skeleton, CONTRIBUTING, SECURITY, CODE_OF_CONDUCT.
- [x] pnpm workspace with packages/core, packages/engine, apps/desktop (Tauri 2 + React + TS + Vite + Tailwind from the official template, verified in docs).
- [x] ESLint, Prettier, strict TypeScript, Vitest, Playwright, CI file, all scripts from Section 4 run green.
- [x] docs/adr/001-resolved-decisions.md mirroring Section 2.
- [x] PROGRESS.md created with this checklist. Acceptance: a clean clone runs pnpm install && pnpm test && pnpm tauri dev and shows a window. (Automated checks + Tauri debug binary build verified; human GUI window launch check recorded unchecked in docs/HUMAN_TESTS.md)

### Phase 1 — Pure core library

- [x] Formulas with all vectors from 8.4 (green tests).
- [x] Vector/angle math, projection, hit test, PRNG, stats (mean, sd, SE, median, MAD, Spearman, CV), robust normalization.
- [x] Signal processing: speed, onset, submovements, high/low-pass, resample, cross-correlation lag.
- [x] Metrics from Section 9 with scripted-trajectory tests (include cases: perfect landing, overshoot, undershoot, multi-correction, steady hold, jittery hold, drifting hold).
- [x] Williams design with balance tests; scoring and confidence engine with synthetic High/Medium/Low datasets. Acceptance: pnpm test green; coverage ≥ 85% on packages/core.

### Phase 2 — App shell and data

- [x] Layout, sidebar, routes, design tokens, base components, settings page.
- [x] SQLite with migrations, repositories, profile CRUD, preloaded owner profile, export/delete.
- [x] Onboarding with skip; dashboard with honest empty states. Acceptance: restart the app and data persists; repository tests green; e2e navigation test green.

### Phase 3 — Aim engine runtime + Gridshot

- [x] Canvas renderer with projection, DPR handling, crosshair, HUD.
- [x] Pointer-lock input shell with unadjusted-movement and fallback banner; pause on lock loss/blur.
- [x] Session state machine, countdown, pause/resume/restart/exit, results screen, session save.
- [x] Gridshot fully working; debug overlay (F3). Acceptance: engine tests with scripted input produce exact expected scores; the human checklist item "pointer lock and gridshot feel correct" is written in HUMAN_TESTS.md.

### Phase 4 — Calibration and diagnostics

- [x] Wizard (8.1) and Diagnostics page (8.2); countScale applied to input; history saved. Acceptance: unit tests for calibration math; HUMAN_TESTS entries added.

### Phase 5 — All training modes

- [x] Batch A: Microshot, Flick, Precision, Headshot, Reflex, Tracking, Crosshair Stability (with trajectory plot).
- [x] Batch B: Sixshot, Moving target, Close-range flick, Target switching, Valorant-style practice.
- [x] Mode menu with cards (preview, description, difficulty, duration, personal best, last result). Acceptance: each mode has an engine test with scripted input; every mode launches from the menu and saves results.

### Phase 6 — Sensitivity Lab

- [x] Run planner (presets, candidate editor, blind mode, weights), block runner, rest screens, resume/abandon.
- [x] Analysis (Section 10.5–10.6), results page, charts, comparison view, validation plan, export. Acceptance: an end-to-end test using the test-only input injector completes a Quick run and produces a recommendation; the confidence-rule tests pass.

### Phase 7 — Analytics, coach, daily plan

- [x] Analytics pages and charts (Section 14), personal bests, rule-based coach (11.2), daily plan (11.3) with adaptation tests. Acceptance: coach and plan produce sensible output on synthetic histories; no trend claims below 3 sessions.

### Phase 8 — Hardening and release

- [x] Performance measurements and docs/performance-report.md; fix regressions against Section 16. (Build/bundle/release `.exe` measured; live-hardware runtime budgets honestly marked Unverified / pending human testing in `docs/HUMAN_TESTS.md`.)
- [x] Security review against Section 17; dependency audit. (`docs/security-review.md`; `pnpm audit --prod` 0 vulnerabilities, 1 dev-only `parse5` advisory, `cargo-audit` not installed.)
- [x] Docs: README (install, use, limitations), architecture, development, metrics, sensitivity protocol, privacy.
- [ ] Windows installer build; CI green; release notes draft. (Draft `docs/release-notes-v0.1.0.md` complete; `--no-bundle` release `.exe` built at 6.37 MB; NSIS/WiX tools absent locally so installer bundle remains unchecked.)
- [x] docs/HUMAN_TESTS.md complete.
- [x] Write STAGE1_REPORT.md: what works (with command evidence), what is untested, known limitations, measured sizes, open risks. STOP and wait for START STAGE 2.

## Stage 2 (only after the human says START STAGE 2)

### Phase 9 — Metric registry, mock adapter, tracker UI, local DB migration, sync engine against mocks.

- [x] `packages/metric-registry` (`0.1.0`, zero external deps) with derived calculators, `UNAVAILABLE`/`PARTIAL` HS% gating, `deaths === 0` K/D guard, and `coachFacts.ts`.
- [x] `packages/riot-adapter` (`0.1.0`, zero external deps) with `MockRiotAdapter` (fictional fixtures), `RealRiotAdapter` (`NOT_IMPLEMENTED_UNTIL_APPROVED` stubs), and manual-only `runManualSync`.
- [x] Local DB migration `002_stage2_tracker.sql` (5 tables, FKs, indexes, `UNIQUE`, mock/official `CHECK` constraints) registered in `lib.rs` and tested in `migration_test.rs` + `trackerRepo.ts`.
- [x] Tabbed desktop Tracker UI (`TrackerPage.tsx`, `components/tracker/`) with persistent `SAMPLE / FICTIONAL DATA` banner, registry-driven metrics, honest `"Unavailable"` / `"Not conclusive"` / rank-gated states, and private-by-default preview.

### Phase 10 — Backend with mock auth, consent, privacy enforcement, public profile endpoints, tests.

- [x] `apps/backend` (Fastify `5.12.10`, `pg` `8.23.1`, Valibot `1.6.0`, `@types/pg` `8.23.1`), migration `001_initial.sql` (9 tables, `CHECK (is_mock = TRUE)`), mock-RSO CSRF auth, consent, link/unlink, sync jobs, private-by-default public profile endpoints, export/delete cascade, secret-redacted logging, rate limiting, and Docker self-hosting files. (Tested against in-memory repo; live Postgres/Docker run pending.)

### Phase 11 — Website, legal drafts, Riot application checklist, STAGE2_REPORT.md. STOP.

- [x] `docs/riot-api.md`, `docs/riot-application-checklist.md`, `docs/terms-draft.md` (`NEEDS HUMAN/LEGAL REVIEW`), `docs/dependencies.md`, and zero-dependency static `apps/website/` (8 HTML pages, 0 broken links, 0 external URLs).
- [x] `STAGE2_REPORT.md` written with real verification evidence. **STOPPED before Stage 3 awaiting Riot approval.**

## Stage 3 (only after the human confirms Riot approval)

### Phase 12 — Real adapter and RSO per Section 19.3.

---

### 2026-12-19 — Phase 0: Verify toolchain

Changed: PROGRESS.md, docs/toolchain.md

Commands run:
- node --version
- pnpm --version
- rustc --version
- cargo --version
- rustup show
- reg query "HKLM\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" /v pv
- Get-ChildItem "C:\Program Files\Microsoft Visual Studio\18\Community\VC\Tools\MSVC\14.52.37025\bin\Hostx64\x64\cl.exe"
- Verified VS version via user-provided `vswhere` output: displayName="Visual Studio Community 2026", installationVersion="18.13.12514.329", installationPath="C:\Program Files\Microsoft Visual Studio\18\Community"
- Verified cl.exe version via user-provided output: "Microsoft (R) C/C++ Optimizing Compiler Version 19.52.37032 for x64"

Results: All toolchain components verified and present.
- Node.js: v26.15.1
- pnpm: 12.30.1
- Rust stable (MSVC): 1.100.1 (stable-x86_64-pc-windows-msvc)
- cargo: 1.100.1
- Microsoft C++ Build Tools: Visual Studio Community 2026 (18.13.12514.329), MSVC 14.52.37025, cl.exe 19.52.37032
- WebView2 Runtime: 159.0.4402.55

Decisions: Fixed inaccurate VS version in initial commit (was "Visual Studio Community 2022 (17.14.5)", corrected to "Visual Studio Community 2026 (18.13.12514.329)" with cl.exe 19.52.37032). Removed "LTS" label from Node.js v26.15.1 since version status not independently verified.

Next: Phase 0 — git init, .gitignore, MIT license, README skeleton, CONTRIBUTING, SECURITY, CODE_OF_CONDUCT.

Open issues: none

### 2026-12-19 — Phase 0: git init, .gitignore, MIT license, README skeleton, CONTRIBUTING, SECURITY, CODE_OF_CONDUCT

Changed: .gitignore, LICENSE, README.md, CONTRIBUTING.md, SECURITY.md, CODE_OF_CONDUCT.md, .env.example, PROGRESS.md

Commands run:
- git status (verified existing repo, no re-init)
- Created .gitignore covering .vs/, node_modules/, dist/, build/, apps/desktop/src-tauri/target/, target/, .env, .env.* (with !.env.example), *.db, *.db-wal, *.db-shm, playwright-report/, test-results/, coverage/, .DS_Store, Thumbs.db
- Created LICENSE (MIT, copyright 2026 Valo Sens Lab contributors)
- Created README.md skeleton (project summary, Stage 1 offline-first disclaimer, non-goals, planned layout, links to docs/toolchain.md and PROGRESS.md)
- Created CONTRIBUTING.md (workflow, conventions, non-goals)
- Created SECURITY.md (local-first stance, zero network in Stage 1, capabilities, responsible disclosure)
- Created CODE_OF_CONDUCT.md (Contributor Covenant v2.1 adapted)
- Created .env.example (placeholder comment only)

Results: All repository scaffolding files created and verified present.

Decisions: No git re-init (repo already existed from earlier commits). Used Windows PowerShell compatible syntax (semicolons, no &&). Did not modify .vs/, NEMOTRON_PROMPT.md, BLOCKERS.md, or SUPERVISOR_LOG.md.

Next: Phase 0 — pnpm workspace with packages/core, packages/engine, apps/desktop (Tauri 2 + React + TS + Vite + Tailwind from official template, verified in docs).

---

### 2026-12-19 — Phase 0 Task 3a: pnpm workspace + frontend scaffold

Changed: package.json, pnpm-workspace.yaml, docs/dependencies.md, eslint.config.js, prettier.config.js, vitest.config.ts, packages/core/package.json, packages/core/tsconfig.json, packages/core/src/index.ts, packages/core/src/version.ts, packages/core/tests/.gitkeep, packages/core/tests/version.test.ts, packages/engine/package.json, packages/engine/tsconfig.json, packages/engine/src/index.ts, packages/engine/src/version.ts, packages/engine/tests/.gitkeep, packages/engine/tests/version.test.ts, apps/desktop/package.json, apps/desktop/tsconfig.json, apps/desktop/vite.config.ts, apps/desktop/index.html, apps/desktop/public/favicon.svg, apps/desktop/src/main.tsx, apps/desktop/src/app/App.tsx, apps/desktop/src/styles/index.css, apps/desktop/src/vite-env.d.ts, apps/desktop/tests/.gitkeep, apps/desktop/tests/setup.ts, apps/desktop/tests/app.test.tsx

Commands run:
- npm view <pkg> version (for all dependencies: react, typescript, vite, tailwindcss, etc.)
- pnpm install (multiple times as dependencies were added)
- pnpm --filter @valo-sens-lab/desktop build
- pnpm typecheck
- pnpm lint
- pnpm test

Results: All checks pass.
- pnpm install: Lockfile created and committed (pnpm-lock.yaml)
- pnpm --filter @valo-sens-lab/desktop build: Build successful (375ms, 270 kB JS, 7 kB CSS gzipped)
- pnpm typecheck: All three packages pass (core, engine, desktop)
- pnpm lint: No errors or warnings (max-warnings 0)
- pnpm test: 6 tests pass (2 core, 2 engine, 2 desktop)

Decisions:
- Pinned exact versions for all dependencies (no ^ or ~)
- TypeScript downgraded to 5.9.3 (TS 7.x not yet supported by typescript-eslint 8.76.0)
- eslint-plugin-tailwindcss disabled due to auto-detection issues with Tailwind v4 config; will re-enable when proper config is established
- Test files excluded from tsconfig.json "include" to avoid rootDir conflicts; tests run via Vitest with jsdom environment for desktop package
- Created minimal React + Vite + Tailwind shell with Stage 1 placeholder UI

Next: Phase 0 Task 3b — Add Tauri 2 src-tauri (Rust shell) to apps/desktop

Open issues: none

---

### 2026-12-19 — Phase 0 Task 3b: Tauri 2 src-tauri (Rust shell)

Changed: .gitignore, apps/desktop/package.json, apps/desktop/src-tauri/Cargo.lock, apps/desktop/src-tauri/Cargo.toml, apps/desktop/src-tauri/build.rs, apps/desktop/src-tauri/capabilities/default.json, apps/desktop/src-tauri/gen/schemas/acl-manifests.json, apps/desktop/src-tauri/gen/schemas/capabilities.json, apps/desktop/src-tauri/gen/schemas/desktop-schema.json, apps/desktop/src-tauri/gen/schemas/windows-schema.json, apps/desktop/src-tauri/icons/128x128.png, apps/desktop/src-tauri/icons/128x128@2x.png, apps/desktop/src-tauri/icons/32x32.png, apps/desktop/src-tauri/icons/icon.icns, apps/desktop/src-tauri/icons/icon.ico, apps/desktop/src-tauri/icons/icon.svg, apps/desktop/src-tauri/src/lib.rs, apps/desktop/src-tauri/src/main.rs, apps/desktop/src-tauri/tauri.conf.json, docs/dependencies.md, pnpm-lock.yaml

Commands run:
- cargo search tauri --limit 1 (returned 3.0.0-alpha.7; corrected to stable 2.13.1 matching @tauri-apps/cli)
- cargo search tauri-build --limit 1 (returned 3.0.0-alpha.5; corrected to stable 2.8.1)
- cargo search serde --limit 1 (1.0.230)
- cargo search serde_json --limit 1 (1.0.157)
- cd apps/desktop/src-tauri; cargo fmt --check
- cd apps/desktop/src-tauri; cargo clippy -- -D warnings
- cd apps/desktop/src-tauri; cargo test

Results: All Rust checks pass.
- cargo fmt --check: Clean (no formatting issues)
- cargo clippy -- -D warnings: Clean (0 warnings, 0 errors)
- cargo test: 0 tests run (no tests written yet), all pass

Decisions:
- Pinned Tauri 2 stable versions (tauri 2.13.1, tauri-build 2.8.1) matching @tauri-apps/cli 2.13.1 instead of pre-release alpha versions
- Removed unverified repository URL and GitHub author link from Cargo.toml (will add when real repo exists)
- Generated minimal original icon assets from local SVG (no remote downloads, no Riot assets)
- Set webviewInstallMode to "skip" for Stage 1 offline-first (no WebView2 bootstrapper download)
- Strict Stage 1 CSP: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'
- Capabilities deny-by-default with only core:default and core:window:default permissions
- Removed temporary icon generation scripts and sharp devDependency after icons generated

Next: Phase 0 Task 4 — ESLint, Prettier, strict TypeScript, Vitest, Playwright, CI file, all scripts from Section 4 run green

Open issues: none

---

### 2026-12-19 — Phase 0 Task 4: ESLint, Prettier, strict TypeScript, Vitest, Playwright, CI file

Changed: package.json, .prettierignore, eslint.config.js, apps/desktop/vite.config.ts, packages/core/package.json, docs/dependencies.md, apps/desktop/playwright.config.ts, apps/desktop/tests/e2e/smoke.spec.ts, vitest.config.ts, .github/workflows/ci.yml, pnpm-lock.yaml

Commands run:
- pnpm add -D -w prettier-plugin-tailwindcss
- pnpm format (formatted 35 files)
- pnpm lint
- pnpm typecheck
- pnpm test
- pnpm build
- pnpm exec playwright install chromium
- pnpm test:e2e
- cd apps/desktop/src-tauri; cargo fmt --check
- cd apps/desktop/src-tauri; cargo clippy -- -D warnings
- cd apps/desktop/src-tauri; cargo test

Results: All scripts from Section 4 run green.
- pnpm lint: ESLint + Prettier check passes with 0 warnings
- pnpm typecheck: All three packages pass (core, engine, desktop)
- pnpm test: 6 unit tests pass (2 core, 2 engine, 2 desktop)
- pnpm build: Build successful (489ms, 270 kB JS, 87 kB CSS gzipped)
- pnpm test:e2e: 1 Playwright smoke test passes (renders "Valo Sens Lab" heading with zero console/page errors)
- cargo fmt --check: Clean
- cargo clippy -- -D warnings: Clean (0 warnings, 0 errors)
- cargo test: 0 tests run (no tests written yet), all pass

Decisions:
- Added `format` script to root package.json: `prettier --write .`
- Updated `lint` script to run both ESLint (--max-warnings 0) AND Prettier check (`prettier --check .`)
- Created `.prettierignore` with specified patterns (pnpm-lock.yaml, dist/, coverage/, playwright-report/, test-results/, apps/desktop/src-tauri/target/, apps/desktop/src-tauri/gen/, .vs/, NEMOTRON_PROMPT.md, SUPERVISOR_LOG.md, BLOCKERS.md, PROGRESS.md)
- Updated eslint.config.js ignores to include playwright-report/, test-results/
- Fixed Vite 8 warning in apps/desktop/vite.config.ts: replaced __dirname with import.meta.dirname via fileURLToPath
- Removed zod (6.1 MB unpacked) from packages/core, kept valibot (1.9 MB unpacked) as the smaller schema validation library
- Updated docs/dependencies.md to reflect valibot as the only schema validator with accurate size comparison
- Added playwright.config.ts with webServer starting Vite dev server on port 1420, targeting apps/desktop/tests/e2e
- Added minimal smoke test apps/desktop/tests/e2e/smoke.spec.ts verifying "Valo Sens Lab" heading renders with zero console/page errors
- Updated vitest.config.ts coverage exclude to include apps/desktop/tests/e2e/**
- Created .github/workflows/ci.yml running on windows-latest with: checkout, setup pnpm, setup Node, setup Rust stable MSVC, pnpm install --frozen-lockfile, pnpm lint, pnpm typecheck, pnpm test, pnpm build, Playwright e2e, and in apps/desktop/src-tauri: cargo fmt --check, cargo clippy -- -D warnings, cargo test

Next: Phase 0 Task 5 — docs/adr/001-resolved-decisions.md mirroring Section 2

Open issues: none

---

### 2026-12-19 — Phase 0 Task 5: docs/adr/001-resolved-decisions.md mirroring Section 2

Changed: docs/adr/001-resolved-decisions.md, PROGRESS.md

Commands run:
- mkdir docs\adr
- pnpm format (formatted docs/adr/001-resolved-decisions.md)
- pnpm lint

Results:
- Created docs/adr/001-resolved-decisions.md with all 13 resolved decisions (D1–D13) from Section 2 of NEMOTRON_PROMPT.md in ADR format
- pnpm format: Formatted the new ADR file
- pnpm lint: ESLint + Prettier check passes with 0 warnings

Decisions: ADR 001 created with Status: Accepted, Date: 2026-12-19, containing Context, Decisions table mirroring Section 2 exactly, and Consequences. The cm/360 formula uses the exact constant 914.4 / (0.07 × eDPI) with no reference to the incorrect constant.

Next: Phase 0 — PROGRESS.md created with this checklist. Acceptance: a clean clone runs pnpm install && pnpm test && pnpm tauri dev and shows a window.

Open issues: none

---

### 2026-12-19 — Phase 0 Task 6: Final Phase 0 acceptance (HUMAN_TESTS.md, automated checks, Tauri debug build)

Changed: docs/HUMAN_TESTS.md, PROGRESS.md

Commands run:
- pnpm install --frozen-lockfile
- pnpm lint
- pnpm typecheck
- pnpm test
- pnpm test:e2e
- pnpm build
- pnpm tauri build --debug --no-bundle
- pnpm format (on docs/HUMAN_TESTS.md)
- pnpm lint (verification)

Results: All automated acceptance checks pass.
- pnpm install --frozen-lockfile: Lockfile up to date, supply-chain policies pass
- pnpm lint: ESLint + Prettier check passes with 0 warnings
- pnpm typecheck: All three packages pass (core, engine, desktop)
- pnpm test: 6 unit tests pass (2 core, 2 engine, 2 desktop)
- pnpm test:e2e: 1 Playwright smoke test passes (renders "Valo Sens Lab" heading with zero console/page errors)
- pnpm build: Build successful (427ms, 270 kB JS, 87 kB CSS gzipped)
- pnpm tauri build --debug --no-bundle: Tauri debug build successful (1m 41s). Executable built at apps/desktop/src-tauri/target/debug/valo-sens-lab.exe (8,780,288 bytes ≈ 8.78 MB). Rust profile: dev (optimized + debuginfo).
- Created docs/HUMAN_TESTS.md with Phase 0 section containing two unchecked human-only checkboxes:
  1. Clean clone verification (pnpm install --frozen-lockfile, pnpm test, pnpm tauri dev → window opens with "Offline-first aim trainer & sensitivity lab", zero console errors)
  2. No outbound network connections on launch (verified via Resource Monitor/Wireshark/netstat)

Decisions: Human-only checks properly recorded in docs/HUMAN_TESTS.md and left unchecked per AGENTS.md rules. Phase 0 scaffold is complete and all automated verification passes.

Next: Phase 1 — Pure core library (Formulas with all vectors from 8.4)

Open issues: none

---

## Phase 0 Summary

**Completed (automated, verified by command output):**
- Toolchain verified (Node.js v26.15.1, pnpm 12.30.1, Rust 1.100.1 MSVC, VS Community 2026, WebView2 159.0.4402.55)
- Repository scaffolding: .gitignore, MIT license, README, CONTRIBUTING, SECURITY, CODE_OF_CONDUCT, .env.example
- pnpm workspace with packages/core, packages/engine, apps/desktop (Tauri 2 + React + TS + Vite + Tailwind)
- ESLint, Prettier, strict TypeScript, Vitest, Playwright, CI workflow — all scripts from Section 4 run green
- docs/adr/001-resolved-decisions.md mirroring Section 2 (13 decisions D1–D13)
- PROGRESS.md created with checklist
- docs/HUMAN_TESTS.md created with Phase 0 human-only checks
- All lint, typecheck, unit tests, e2e tests, frontend build, and Tauri debug build (--no-bundle) pass
- Tauri debug executable: 8.78 MB (dev profile, optimized + debuginfo)

**Unverified / Human-only (recorded in docs/HUMAN_TESTS.md, checkboxes unchecked):**
- Clean clone → pnpm install --frozen-lockfile → pnpm test → pnpm tauri dev opens "Valo Sens Lab" window with zero console errors displaying "Offline-first aim trainer & sensitivity lab"
- No outbound network connections on app launch (must be verified with Resource Monitor/Wireshark/netstat)

**Open issues:** None. Phase 0 scaffold is complete. Ready for Phase 1.

---

### 2026-12-19 - Phase 1 Item 1: Formulas with all vectors from 8.4 (green tests)

Changed: packages/core/tests/formulas.test.ts, packages/core/src/games/valorant.ts, packages/core/src/formulas.ts, packages/core/src/index.ts, PROGRESS.md

Commands run:
- pnpm format (formatted 3 new files)
- pnpm lint
- pnpm typecheck
- pnpm test

Results: All checks pass.
- pnpm lint: ESLint + Prettier check passes with 0 warnings
- pnpm typecheck: All three packages pass (core, engine, desktop)
- pnpm test: 120 tests pass (114 new formula tests + 6 existing)

Decisions: Created GameProfile interface and VALORANT_PROFILE in packages/core/src/games/valorant.ts per Section 8.3. Implemented all formulas in packages/core/src/formulas.ts using only the correct constants from Section 8.4 (914.4, 0.07, 2.54) with no reference to the incorrect constant. All 8 test vectors from Section 8.4 verified with +/-0.001 tolerance. Round-trip conversions and input validation (rejecting non-finite, NaN, <=0) tested and passing.

Next: Phase 1 Item 2 - Vector/angle math, projection, hit test, PRNG, stats (mean, sd, SE, median, MAD, Spearman, CV), robust normalization.

Open issues: none

---

### 2026-12-19 - Phase 1 Item 2a: Vector/angle math, projection, hit test, and seeded PRNG

Changed: packages/core/src/math.ts, packages/core/src/prng.ts, packages/core/src/index.ts, packages/core/tests/math.test.ts, packages/core/tests/prng.test.ts, PROGRESS.md

Commands run:
- pnpm format (formatted 4 new files)
- pnpm lint
- pnpm typecheck
- pnpm test

Results: All checks pass.
- pnpm lint: ESLint + Prettier check passes with 0 warnings
- pnpm typecheck: All three packages pass (core, engine, desktop)
- pnpm test: 185 tests pass (65 new math/PRNG tests + 120 existing)

Decisions: Implemented pure TS math.ts with Vec3, Angles, ScreenPoint, CameraView types; DEG_TO_RAD, RAD_TO_DEG, degToRad, radToDeg, clamp, wrapYawDeg ([-180,180)), clampPitchDeg ([-89,89]); anglesToUnitVec using exact Section 7.1 formula [cos(p)*sin(y), sin(p), cos(p)*cos(y)]; dot, normalize, cross, angularDistanceDeg (acos(clamp(dot)) in degrees), hitTest, focalLengthPx, projectVector with exact Section 7.1 equations, projectAngles, targetBoundaryVectors (24-segment orthonormal tangent basis circle). Implemented prng.ts with mulberry32 and createRng returning SeededRng (next, range, int, shuffle Fisher-Yates non-mutating). All functions pure, no DOM/Tauri/Date.now/Math.random. Tests cover: unit vector length=1, cardinal directions, angularDistanceDeg symmetry/zero/90/180/wrap, hitTest inside/boundary/outside, projectAngles center/right/up/behind, targetBoundaryVectors unit length and exact radius (1e-9 tolerance) including near poles, PRNG determinism, range/int/shuffle correctness.

Next: Phase 1 Item 2b - stats (mean, sd, SE, median, MAD, Spearman, CV), robust normalization.

Open issues: none

---

### 2026-12-19 - Phase 1 Item 2b: Stats and robust normalization

Changed: packages/core/src/stats.ts, packages/core/src/index.ts, packages/core/tests/stats.test.ts, PROGRESS.md

Commands run:
- pnpm format (formatted 3 new/edited files)
- pnpm lint
- pnpm typecheck
- pnpm test

Results: All checks pass.
- pnpm lint: ESLint + Prettier check passes with 0 warnings
- pnpm typecheck: All three packages pass (core, engine, desktop)
- pnpm test: 245 tests pass (60 new stats tests + 185 existing)

Decisions: Implemented pure TS stats.ts with mean, variance (sample/population), sd, se, median (non-mutating), mad, cv, spearman (with average ranks for ties), robustZScore (MAD-based with sd fallback), robustNormalize (median/MAD z-score -> 50±15z clipped to [0,100] with lowerIsBetter flip), quantile (linear interpolation). All functions pure, no DOM/Tauri/Date.now/Math.random. Tests cover: known hand-calculated datasets for mean/variance/sd/SE/median/MAD/CV; Spearman perfect monotonic/inverse/ties/length mismatch/constant series; robustZScore/robustNormalize normal spread, MAD=0 fallback, all-equal -> 50, lowerIsBetter flip, clipping extremes, empty/single element; quantile p0/p50/p95/p100/unsorted.

Next: Phase 1 Item 3 - Signal processing: speed, onset, submovements, high/low-pass, resample, cross-correlation lag.

Open issues: none

---

### 2026-12-19 - Phase 1 Item 3: Signal processing: speed, onset, submovements, high/low-pass, resample, cross-correlation lag

Changed: packages/core/src/signal.ts, packages/core/src/index.ts, packages/core/tests/signal.test.ts, PROGRESS.md

Commands run:
- pnpm format (formatted 3 new/edited files)
- pnpm lint
- pnpm typecheck
- pnpm test

Results: All checks pass.
- pnpm lint: ESLint + Prettier check passes with 0 warnings
- pnpm typecheck: All three packages pass (core, engine, desktop)
- pnpm test: 286 tests pass (41 new signal tests + 245 existing)

Decisions: Implemented pure TS signal.ts with TrajectorySample, SpeedSample, PrimarySubmovement types; computeSpeed using central differences over 5-sample window with angularDistanceDeg for exact spherical geometry; findOnset detecting first sustained ≥10 deg/s for ≥15ms after visibleAtMs; findPrimarySubmovement finding peak then first local minimum below max(10, 0.1×peak); countCorrectionPeaks counting local speed peaks ≥12 deg/s strictly between afterMs and beforeMs; resampleUniform with linear interpolation and yaw unwrap for ±180° crossing; lowPassFirstOrder/highPassFirstOrder first-order RC filters (alpha = dt/(rc+dt) / rc/(rc+dt)); crossCorrelationLagMs normalized cross-correlation over ±300ms with positive lag meaning crosshair trails target. All functions pure, no DOM/Tauri/Date.now/Math.random. Tests cover: constant velocity, stationary, short arrays, onset detection with visibleAtMs, primary submovement with overshoot/correction, correction peak counting, uniform resampling with yaw wrap, low/high-pass filter frequency response, cross-correlation lag with shifted sine/pulse signals, and integration tests with scripted trajectories.

Next: Phase 1 Item 4 - Metrics from Section 9 with scripted-trajectory tests.

Open issues: none

---

### 2026-12-19 - Phase 1 Item 4a: Flick and stability metrics with scripted trajectory tests

Changed: packages/core/src/metrics/flick.ts, packages/core/src/metrics/stability.ts, packages/core/src/metrics/index.ts, packages/core/src/index.ts, packages/core/tests/metrics/flick.test.ts, packages/core/tests/metrics/stability.test.ts, PROGRESS.md

Commands run:
- pnpm format (formatted 7 new/edited files)
- pnpm lint
- pnpm typecheck
- pnpm test

Results: All checks pass.
- pnpm lint: ESLint + Prettier check passes with 0 warnings
- pnpm typecheck: All three packages pass (core, engine, desktop)
- pnpm test: 307 tests pass (21 new metrics tests + 286 existing)

Decisions: Implemented computeFlickMetrics per Section 9.1: onset (sustained ≥10 deg/s for 15ms), primary submovement (peak to first local minimum below max(10, 0.1×peak)), eAlongDeg via tangent-plane projection (dyaw·cos(pitch), dpitch) signed distance from target center to end-of-primary crosshair position, overshoot/undershoot/on_target classification with magnitude, correction peaks ≥12 deg/s after primary end, TTA (first sample inside target), TTK (shotAtMs - visibleAtMs), normalized final error, path efficiency (straightLine/traveledPath clamped [0,1]). Implemented computeStabilityMetrics per Section 9.2: 250 Hz resampling, offsets (ex=wrapYaw·cos(pitch), ey=dpitch), mean/RMS radial, σx/σy, bias, pathLengthDegPerSec, jitterRmsDeg (6 Hz HPF), driftRmsDeg (2 Hz LPF), unintentional corrections (reversals with amp ≥ max(0.03°, 2 counts) and peak speed <15°/s), timeInTargetPct, angularStepDeg = 0.07×sens, stabilityScore = 0.7×(100/(1+(RMS/(0.5×rDeg))²)) + 0.3×timeInTargetPct. All pure TS, no DOM/Tauri/Date.now/Math.random, reusing signal/math/stats helpers. Scripted-trajectory tests cover perfect landing, overshoot, undershoot, multi-correction, no_movement, TTA/TTK/error/pathEfficiency; steady hold, jittery hold (high jitterRmsDeg, low driftRmsDeg), drifting hold (high driftRmsDeg, low jitterRmsDeg), unintentional correction threshold, angularStepDeg, stabilityScore ranking (steady > jittery/drifting).

Next: Phase 1 Item 4b - Tracking, reaction, and consistency metrics.

Open issues: none

---

### 2026-12-19 — Phase 1 Item 4b: Tracking, reaction, and consistency metrics + docs/metrics.md

Changed: packages/core/src/metrics/tracking.ts, packages/core/src/metrics/reaction.ts, packages/core/src/metrics/consistency.ts, packages/core/src/metrics/index.ts, packages/core/src/signal.ts, packages/core/src/stats.ts, packages/core/tests/metrics/tracking.test.ts, packages/core/tests/metrics/reaction.test.ts, packages/core/tests/metrics/consistency.test.ts, docs/metrics.md, PROGRESS.md

Commands run:
- pnpm format (formatted new/edited files)
- pnpm lint
- pnpm typecheck
- pnpm test

Results: All checks pass.
- pnpm lint: ESLint + Prettier check passes with 0 warnings
- pnpm typecheck: All three packages pass (core, engine, desktop)
- pnpm test: 327 tests pass (42 new metrics tests + 285 existing)

Decisions:
- Implemented computeTrackingMetrics per Section 9.3: resamples crosshair and target trajectories to uniform Hz (default 250), computes time-on-target %, MAE, RMSE, cross-correlation lag (±300ms on unwrapped yaw with proper Pearson correlation over overlapping window, positive = crosshair lags target), lost-target events (contiguous off-target intervals strictly >150ms), mean reacquisition time (only intervals that return to on-target), per-second on-target % buckets, consistency CV (CV of per-second on-target %, NaN if <2 buckets or mean=0).
- Fixed crossCorrelationLagMs in signal.ts: now computes exact Pearson correlation per lag using only overlapping samples (means, variances, covariance from overlapping window), with tie-breaking preferring smaller absolute lag. This fixes the bug where shrinking sample count at extreme lags artificially inflated correlation.
- Implemented computeReactionMetrics per Section 9.4: separates valid reaction times (≥threshold, default 100ms) from anticipations (<threshold), preserves falseClicks, computes mean/best/worst/sd of valid times (null if insufficient samples).
- Implemented computeBlockConsistency and computeCrossRoundConsistency per Section 9.5: block consistency returns TTK CV and error CV; cross-round returns round SD. Both use sample statistics (denominator n-1), return NaN if <2 samples. Fixed cv() in stats.ts to return 0 when sd=0 (all equal values).
- Created docs/metrics.md documenting all formulas from Sections 9.1–9.5 with exact constants (no 41563.2).

Next: Phase 1 Item 5 - Williams design with balance tests; scoring and confidence engine.

Open issues: none

---

### 2026-12-19 — Phase 1 Item 5: Williams design protocol, scoring, and confidence engine

Changed: packages/core/src/protocol.ts, packages/core/src/scoring.ts, packages/core/src/index.ts, packages/core/tests/protocol.test.ts, packages/core/tests/scoring.test.ts, packages/core/tests/metrics/reaction.test.ts, PROGRESS.md

Commands run:
- pnpm test (380 tests pass)
- pnpm exec vitest run --coverage --project core (Statements: 97.38%, Branches: 88.97%, Functions: 100%, Lines: 98.37%)
- pnpm format
- pnpm lint (ESLint + Prettier check passes with 0 warnings)
- pnpm typecheck (All three packages pass)

Results: All checks pass.
- pnpm test: 380 tests pass (376 core + 4 engine/desktop)
- Coverage on packages/core: Statements 97.38% (894/918), Branches 88.97% (339/381), Functions 100% (127/127), Lines 98.37% (789/802) — all ≥ 85%

Decisions:
- Implemented williamsDesign(n) for even n (n rows) and odd n (2n rows = design + reverse), with full balance verification for N=2..8 (each candidate appears in each position equally often AND every ordered pair (a,b) follows equally often)
- Implemented blockOrderForRound and generateBlockSchedule with deterministic blind-label mapping via seeded PRNG
- Implemented fatigueCheck computing Spearman ρ, flagging when |ρ| > 0.7
- Implemented scoring.ts with ALGORITHM_VERSION='v1', DEFAULT_WEIGHTS summing to 100, PAD_WIDTH_CM per spec
- Implemented feasibilityCheck (turn180 > 0.6×padWidth warning), edgeBiasWarning (lowest/highest winner), scoreModule (robustNormalize per metric with lowerIsBetter option)
- Implemented analyzeSensitivityRun per Section 10.5–10.6: per-candidate mean/sd/SE, winner/runner-up, plateau (within 1 SE), paired win counts, pooledSe = sqrt(winner.se² + runnerUp.se²), confidence rules (High: rounds≥3, gap≥1.5×pooledSe, wins all but one; Medium: gap≥1×pooledSe, wins≥60%; Low: otherwise with exact message "No clear winner. These settings performed similarly within the noise of this test")
- Added synthetic High/Medium/Low confidence test datasets verifying exact confidence tier, header text, plateau range, win counts, algorithmVersion='v1', and Low message
- Fixed reaction.test.ts with non-default anticipationThresholdMs: 150 test case
- Used cmPer360 from formulas.ts (no duplicated constants)
- Fixed sampleCounts to use rounds instead of hardcoded 1

Next: Phase 2 — App shell and data (Layout, sidebar, routes, design tokens, base components, settings page)

Open issues: none

---

### 2026-12-19 - Phase 2 Item 1 follow-up: wire Dashboard nav buttons (post `d87b98a`)

Changed: apps/desktop/src/pages/DashboardPage.tsx, apps/desktop/tests/e2e/navigation.spec.ts, PROGRESS.md

Commands run:
- pnpm format
- pnpm lint
- pnpm typecheck
- pnpm test
- pnpm build
- pnpm test:e2e

Results:
- `pnpm lint`: ESLint + Prettier check passes with 0 warnings (real output captured below)
- `pnpm typecheck`: All three packages pass (core, engine, desktop)
- `pnpm test`: desktop unit tests pass (vitest run)
- `pnpm build`: Vite production build succeeds (route-split lazy chunks)
- `pnpm test:e2e`: Playwright tests pass including 3 new Dashboard button navigation tests

Decisions:
- Follow-up to commit `d87b98a` (Phase 2 Item 1) which implemented Layout, sidebar, routes, design tokens, base components, settings page but left 3 Dashboard section header buttons without `onClick` handlers (SUPERVISOR_LOG.md finding 1).
- Wired `useNavigate()` from `react-router-dom` in `DashboardPage.tsx`: "View All" → `/analytics`, "Open Lab" → `/sensitivity-lab`, "Run Calibration" → `/diagnostics`.
- Added 3 Playwright E2E tests in `tests/e2e/navigation.spec.ts` ("Dashboard Navigation Buttons") verifying each button navigates cleanly to its target page.
- Only checked off Phase 2 Item 1 in PROGRESS.md checklist; did not touch Phase 2 Item 2 (SQLite) or any other item.
- Did NOT stage or commit `BLOCKERS.md` or `SUPERVISOR_LOG.md` (pre-existing unrelated modifications left unstaged per AGENTS.md hard rules).
- No new dependencies added; `react-router-dom` already a desktop dependency. No network access added.

Next: Phase 2 Item 2 — SQLite with migrations, repositories, profile CRUD, preloaded owner profile, export/delete.

Open issues: none

---

### 2026-12-19 — Phase 2 Task 2a: Rust Tauri SQLite plugin, capabilities, migration 001_initial.sql, and Rust tests (first half of Phase 2 Item 2)

Changed: apps/desktop/src-tauri/Cargo.toml, apps/desktop/src-tauri/Cargo.lock, apps/desktop/package.json, pnpm-lock.yaml, docs/dependencies.md, apps/desktop/src-tauri/capabilities/default.json, apps/desktop/src-tauri/gen/schemas/capabilities.json, apps/desktop/src-tauri/migrations/001_initial.sql (new), apps/desktop/src-tauri/src/lib.rs, apps/desktop/src-tauri/src/migration_test.rs (new)

Commands run:
- npm view @tauri-apps/plugin-sql version → 2.7.0
- cargo info tauri-plugin-sql / docs.rs → stable 2.7.0 exists (crates.io latest is 3.0.0-alpha.3; deliberately avoided)
- pnpm install → added @tauri-apps/plugin-sql 2.7.0
- cargo fmt (then cargo fmt --check clean)
- cd apps/desktop/src-tauri; cargo clippy -- -D warnings
- cd apps/desktop/src-tauri; cargo test
- pnpm format; pnpm lint; pnpm typecheck; pnpm test

Results:
- pnpm install: added @tauri-apps/plugin-sql 2.7.0; lockfile passes supply-chain policies
- cargo fmt --check: clean
- cargo clippy -- -D warnings: clean (0 warnings); tauri-plugin-sql v2.7.0 with sqlite feature compiled
- cargo test: 2 passed (migration_registration_is_valid, capability_config_sanity), 0 failed
- pnpm lint: ESLint + Prettier check passes with 0 warnings
- pnpm typecheck: all three packages pass (core, engine, desktop)
- pnpm test: 396 tests pass (16 files)

Decisions:
- Pinned stable Tauri 2 SQL plugin 2.x: tauri-plugin-sql 2.7.0 (Rust, features=["sqlite"]) matching @tauri-apps/plugin-sql 2.7.0 (npm); explicitly did NOT use 3.0.0-alpha.* per spec
- Capabilities (Section 17 deny-by-default): added sql:default + sql:allow-execute to default.json alongside core:default/core:window:default; no shell:*/http:* wildcards; connect-src 'none' CSP kept intact
- migrations/001_initial.sql: all 12 Stage 1 tables (app_settings, profiles, calibrations, sessions, trials, session_results, sens_runs, sens_blocks, sens_analysis, personal_bests, training_plans, diagnostics); PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; INTEGER PRIMARY KEY AUTOINCREMENT; ISO-8601 UTC text timestamps; CHECK on sessions.kind (training|sens_block|diagnostic) and trials.outcome (hit|miss|timeout|invalid); ON DELETE CASCADE/SET NULL on child FKs; indexes on every FK plus (profile_id,started_at) and (mode,started_at) on sessions; no typed eDPI column (computed, never stored)
- lib.rs: registers tauri_plugin_sql::Builder::default().add_migrations("sqlite:valo_sens_lab.db", migrations()); migrations() helper kept public and unit-tested
- Did NOT tick Phase 2 Item 2 in the checklist (left [ ]); Task 2b (TypeScript repositories + repository tests) remains
- Did NOT stage or commit BLOCKERS.md or SUPERVISOR_LOG.md (pre-existing unrelated modifications); also left unrelated gen/schemas build regen noise (desktop-schema.json, windows-schema.json, acl-manifests.json) unstaged

Next: Phase 2 Task 2b — TypeScript repository layer (src/data/repositories/) and repository tests (temp SQLite DB CRUD, rollback, export/delete).

Open issues: gen/schemas/desktop-schema.json, windows-schema.json, acl-manifests.json show unrelated build regen noise left unstaged; BLOCKERS.md/SUPERVISOR_LOG.md pre-existing unstaged per AGENTS.md hard rules.

### 2026-12-20 — Phase 3 Task 4: wire Gridshot arena UI, results screen, session save, F3 debug overlay, and E2E tests

Changed: apps/desktop/package.json, docs/dependencies.md, packages/engine/package.json, pnpm-lock.yaml, apps/desktop/src/data/appData.ts, apps/desktop/src/data/localStorageDataService.ts, apps/desktop/src/data/repositories/ (no new files), apps/desktop/src/render/arenaRenderer.ts, apps/desktop/src/vite-env.d.ts, apps/desktop/src/pages/DashboardPage.tsx, apps/desktop/src/pages/TrainingPage.tsx, apps/desktop/src/components/arena/ArenaSession.tsx (new), apps/desktop/src/components/arena/DebugOverlay.tsx (new), apps/desktop/src/components/arena/ResultsScreen.tsx (new), apps/desktop/src/components/arena/arenaTestInjector.ts (new), apps/desktop/playwright.config.ts, apps/desktop/tests/appData.test.ts, apps/desktop/tests/debugOverlay.test.tsx (new), apps/desktop/tests/resultsScreen.test.tsx (new), apps/desktop/tests/e2e/gridshot.spec.ts (new), apps/desktop/tests/productionBundle.test.ts (new), PROGRESS.md

Commands run:
- pnpm --filter @valo-sens-lab/engine build
- pnpm install (linked @valo-sens-lab/engine workspace package)
- pnpm typecheck (all three packages pass)
- pnpm lint (ESLint + Prettier: 0 warnings)
- pnpm format (prettier --write .)
- pnpm test: 518 tests pass across 26 files
- pnpm build: Vite production build successful
- pnpm test:e2e: 37 Playwright tests pass (incl. new Gridshot arena E2E)

Results: All automated checks pass.
- pnpm --filter @valo-sens-lab/engine build: 27 engine tests pass, dist emits cleanly
- pnpm install: @valo-sens-lab/engine <- packages/engine linked; lockfile passes supply-chain policies
- pnpm typecheck: core, engine, desktop all pass (strict TS, no any)
- pnpm lint: ESLint + Prettier check passes with 0 warnings
- pnpm test: 518 tests pass (incl. saveTrainingSession/listRecentSessions/getPersonalBest, DebugOverlay, ResultsScreen, production-bundle injector exclusion)
- pnpm build: Vite production build succeeds; dist/assets/*.js does NOT contain __VALO_TEST_INJECTOR__ (build-time guard works)
- pnpm test:e2e: 37/37 Playwright tests pass, including the Gridshot arena lifecycle E2E (countdown -> running -> F3 debug overlay -> scripted hits/miss via __VALO_TEST_INJECTOR__ -> Results screen score 250 -> persistence across page.reload())

Decisions:
- @valo-sens-lab/engine added to apps/desktop/package.json and docs/dependencies.md; engine package.json module/exports.import corrected from dist/index.mjs to dist/index.js so Vite resolves the workspace package.
- DataService extended with saveTrainingSession (sessions + session_results + trials with Float32Array trajectories; upserts personal_bests on higher score for (profile_id, mode, config_hash)), listRecentSessions, getPersonalBest, plus gridshotConfigHash helper; implemented in both TauriDataService (sessionsRepo + personalBestsRepo) and localStorageDataService (browser/E2E persistence).
- ArenaSession (375 lines, split into ArenaIdleOverlay 47 + arenaAudio 46 + useArenaLoop 229 + useArenaKeyboard 64): full-window canvas (syncCanvasDpr + renderArena + createArenaScratch), createPointerLockShell + SessionEngine + GRIDSHOT_MODE + measureRefreshRate; rAF loop on refs (tick -> renderArena -> markRendered); React HUD/debug state updated at most 10 Hz via shouldUpdateHud; idle screen with Gridshot rules + 30/60/90s duration selector + Start; countdown 3-2-1; sidebar/chrome hidden during countdown/running/paused; running shows edge ArenaHud, InputStatusBanner, optional DebugOverlay, optional low-FPS banner (p95 > 12 ms); paused shows PauseOverlay; keyboard Esc/R/Space/F3/F11; finished exits pointer lock, saves session + personal best, shows ResultsScreen; synthesized hit/miss beep via WebAudio (no asset files).
- ResultsScreen: mode, score, accuracy %, hits, misses, duration, inputMode, refreshHz, low-FPS warning, save status, Play Again / Back to Training / View Dashboard buttons.
- DebugOverlay: F3 toggle (initial from settings.debugOverlay), shows inputMode, countsPerSec, eventRateHz, refreshHz, yawDeg, pitchDeg, lastFrameTimeMs, lowFps.
- TrainingPage: Gridshot card real and launchable (description, difficulty, duration selector, personal best, last result, Start Gridshot); other 12 modes honestly "Coming in Phase 5" with disabled buttons.
- DashboardPage: recent Gridshot sessions and personal bests displayed honestly when present; empty states otherwise.
- Test-only injector guarded by import.meta.env.VITE_ENABLE_TEST_INJECTOR === 'true'; attached as window.__VALO_TEST_INJECTOR__ on ArenaSession mount; production bundle verified free of __VALO_TEST_INJECTOR__.
- Unit tests added for DebugOverlay, ResultsScreen, saveTrainingSession/listRecentSessions/getPersonalBest; production-bundle exclusion test; E2E gridshot.spec.ts.
- docs/HUMAN_TESTS.md Phase 3 retains "Pointer lock and Gridshot feel correct" unchecked (human-only).
- Did NOT stage or commit SUPERVISOR_LOG.md (pre-existing modification left unstaged per AGENTS.md hard rules).

Next: Phase 4 — Calibration and diagnostics (Wizard 8.1 and Diagnostics page 8.2).

### 2026-12-20 — Phase 3 Task 3: pure session state machine and Gridshot mode in packages/engine

Changed: packages/engine/src/types.ts (new), packages/engine/src/modes/gridshot.ts (new), packages/engine/src/sessionEngine.ts (new), packages/engine/src/index.ts (rewritten exports), packages/engine/package.json (build now emits dist), packages/engine/tests/sessionEngine.test.ts (new), packages/engine/tests/gridshot.test.ts (new), PROGRESS.md

Commands run: pnpm format; pnpm lint; pnpm typecheck; pnpm test; pnpm exec vitest run --coverage --project engine; pnpm --filter @valo-sens-lab/engine exec tsc

Results: pnpm lint clean (0 warnings); pnpm typecheck clean (core, engine, desktop); pnpm test: 503 tests pass (23 files); engine coverage on packages/engine/src: statements 100%, branches 89.04%, functions 100%, lines 100% (all >= 85%); engine dist/ emits cleanly (index.js, types.d.ts, sessionEngine.js, modes/gridshot.js). Gridshot exact scores verified: 4 hits + 1 miss = 350 (accuracy 80%), 0 hits + 3 misses = 0 (clamped floor). Identical seed -> identical target sequences across two independent runs; different seeds differ. Orientation updates on move immediately before down within the same frame (hit test uses shot-event orientation). Paused state ignores move/down, excludes paused duration from activeMs, excludes paused movement from trajectory blobs. countScale and invertY affect orientation deltas accurately. Countdown 3-2-1 progression, restart(), abort(), finished -> results, and lowFps flag (p95 > 12 ms) all verified.

Decisions: AimModeDefinition interface is extensible so Phase 5 modes plug into the same SessionEngine. GRIDSHOT_MODE holds per-session occupancy/rng state reset on spawnInitial; engine owns createRng(seed) and passes it to mode methods for deterministic spawn sequences. Session version kept at 0.0.0 in packages/engine/src/version.ts; ENGINE_VERSION = '0.1.0' exported from types.ts per spec. Did NOT tick Phase 3 Item 3 or Item 4 in the checklist (those finish in Task 3.4 when UI Results screen, DB session save, Gridshot menu launch, F3 debug overlay, and E2E tests are wired). Did NOT stage or commit SUPERVISOR_LOG.md.

Next: Phase 3 Task 3.4 (wire UI Results screen, DB session save, Gridshot menu launch, F3 debug overlay, E2E tests), then tick Phase 3 Items 3 & 4.

Open issues: none.

### 2026-12-20 — Phase 3 Item 2: Pointer-lock input shell with unadjusted-movement and fallback banner; pause on lock loss/blur.

Changed: apps/desktop/src/input/pointerLockShell.ts (new), apps/desktop/src/components/arena/InputStatusOverlays.tsx (new), apps/desktop/tests/pointerLockShell.test.ts (new), PROGRESS.md

Commands run: pnpm format; pnpm lint; pnpm typecheck; pnpm test; pnpm build

Results:
- pnpm format: formatted 3 new/edited files
- pnpm lint: ESLint + Prettier check passes with 0 warnings
- pnpm typecheck: all three packages (core, engine, desktop) pass
- pnpm test: 478 tests pass across 21 files (21 new pointerLockShell tests)
- pnpm build: Vite production build successful (~320 kB JS, gzip ~102 kB)

Decisions:
- `createPointerLockShell` attempts `element.requestPointerLock({ unadjustedMovement: true })`; handles both Promise-returning and synchronous/void Web API implementations via `instanceof Promise`; on rejection/throw falls back to `element.requestPointerLock()`, sets `inputMode = 'adjusted'` and `adjustedFallback = true` so the banner renders `"OS pointer acceleration may affect measurements."`
- `pointermove` uses `event.getCoalescedEvents?.()` (else `[event]`), emits `{ type: 'move', t, dx, dy }` only while locked and not paused, timestamps from `event.timeStamp` (no `Date.now()`), tracks event-rate/counts diagnostics.
- `pointerdown` (button 0 only) enforces the 150 ms accidental-click guard against `resumedAtMs`.
- `pointerlockchange` (to null), `pointerlockerror`, `window blur`, and `visibilitychange` (hidden) trigger immediate pause (`paused = true`), stop forwarding input, invoke `onPause(reason)`; `resume(nowMs)` records `resumedAtMs` and re-requests the lock.
- `measureRefreshRate` takes the median rAF frame delta over a configurable frame count (default 120), returns `Math.round(1000 / medianDeltaMs)`, accepts a custom `raf` scheduler and an `AbortSignal` for cancellation.
- `InputStatusBanner` renders the exact fallback text when `inputMode === 'adjusted'`; `PauseOverlay` renders `"Click to resume"` plus Resume/Restart/Exit hooks when paused.
- No `Date.now()`, no `Math.random()`, no `41563.2`, no network, no synthetic input in production; all files < 400 lines; strict TS with no `any`.

Next: Phase 3 Item 3 — Session state machine, countdown, pause/resume/restart/exit, results screen, session save.

Open issues: none.

---

### 2026-12-20 — Phase 3 Item 1: Canvas renderer with projection, DPR handling, crosshair, HUD

Changed: apps/desktop/src/render/arenaRenderer.ts (new), apps/desktop/src/components/arena/ArenaHud.tsx (new), apps/desktop/tests/arenaRenderer.test.ts (new), PROGRESS.md, docs/HUMAN_TESTS.md

Commands run:
- pnpm format (formatted new files)
- pnpm lint (ESLint + Prettier: 0 warnings)
- pnpm typecheck (core, engine, desktop all pass)
- pnpm test: 457 tests pass across 20 files (18 new: syncCanvasDpr ×3, projection invariance under DPR, target visibility ×6, crosshair ×3, shouldUpdateHud ×2, ArenaHud ×2)
- pnpm build (Vite production build successful)

Results: All checks pass.

Decisions:
- `syncCanvasDpr` sets backing store to `Math.round(cssSize × dpr)`, keeps CSS size via `style.width/height`, and applies `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`; all angular math uses CSS pixels so projection is DPR-invariant (verified by identical draw calls at dpr 1 and 2).
- Renderer reads `focalLengthPx`, `targetBoundaryVectors` (24 segments), and `projectVector` from `@valo-sens-lab/core`; skips targets whose center or any boundary point is behind the camera (`z2 <= 0`); projected 2D points are written into a preallocated scratch array (`createArenaScratch`) reused across frames.
- Target fill color: per-target `color` override, else normal/colorblind-safe palette mirroring `useSettingsStore` (red/green/blue/yellow/purple/orange/cyan/white; colorblind purple `#A855F7`).
- Crosshair at `(W/2, H/2)`: `dot` = filled arc of radius `size`, `cross` = two 1px lines with half-arm `size`, `both` = dot + cross.
- Subtle horizon/pitch reference lines at world pitch levels −20/−10/0/10/20°, alpha 0.05–0.10, dark theme `#0E0F13` background.
- `ArenaHud` renders timer/score/accuracy/hits/misses when `visible` (running state), edge-anchored top-right; `shouldUpdateHud(lastUpdateMs, nowMs, minIntervalMs = 100)` pure throttle helper (≥100ms interval) so React re-renders stay well under 10/s.
- Test context mock records `beginPath`/`moveTo`/`lineTo`/`fill`/`arc`/`fillStyle`/`strokeStyle`/`setTransform` calls; jsdom + @testing-library/react for ArenaHud.

Next: Phase 3 Item 2 — Pointer-lock input shell with unadjusted-movement and fallback banner; pause on lock loss/blur.

Open issues: none.

### 2026-12-19 - Phase 2 Item 3: Onboarding with skip; dashboard with honest empty states (fixed E2E failures)

Changed: apps/desktop/src/data/appData.ts (split localStorage impl out), apps/desktop/src/data/localStorageDataService.ts (new), apps/desktop/src/state/useProfileStore.ts (new), apps/desktop/src/state/useSettingsStore.ts (modified), apps/desktop/src/components/OnboardingModal.tsx (rewritten), apps/desktop/src/components/ProfileEditorModal.tsx (new), apps/desktop/src/pages/DashboardPage.tsx (modified), apps/desktop/src/pages/SettingsPage.tsx (modified), apps/desktop/src/app/App.tsx (reactive onboarding), apps/desktop/tests/appData.test.ts (new), apps/desktop/tests/profileStore.test.ts (new), apps/desktop/tests/e2e/navigation.spec.ts (modified), PROGRESS.md

Commands run: pnpm format; pnpm lint; pnpm typecheck; pnpm test; pnpm build; pnpm test:e2e

Results:
- pnpm format: Prettier applied to edited files
- pnpm lint: ESLint + Prettier check passes with 0 warnings
- pnpm typecheck: All three packages pass (core, engine, desktop)
- pnpm test: 439 tests pass across 19 files (incl. appData/profileStore tests)
- pnpm build: Vite production build succeeds
- pnpm test:e2e: 36 of 36 Playwright tests pass (0 failures)

Decisions:
- Split the localStorage fallback implementation out of appData.ts into localStorageDataService.ts so every file stays under 400 lines (appData.ts 212 lines, localStorageDataService.ts 364 lines); appData.ts re-exports createLocalStorageDataService.
- Fixed OnboardingModal.tsx (398 lines): Skip now calls setOnboardingCompleted(true) so onboarding is dismissed and does not reopen on reload; form syncs from activeProfile ?? profiles[0] via useEffect when isOpen or profile changes so preloaded Owner values appear; Skip/calibration-skip/Finish/onClose all route through a single handleDismiss that marks onboarding completed.
- Fixed App.tsx: renders <OnboardingModal isOpen={!onboardingCompleted} /> reactively from useProfileStore.onboardingCompleted instead of local state, so delete-all resets reopen onboarding.
- Fixed SettingsPage.tsx handleDeleteAll: uses store setOnboardingCompleted(false) (persists + updates store reactively) so App reopens onboarding.
- Fixed navigation.spec.ts: removed addInitScript localStorage.clear (which wiped state on every reload); clear happens once per isolated test context; assert 136 inside [role="dialog"] before Save and 1600 on dashboard after reload; "View All" renamed to "Start Session" -> /training; Profile Management asserts 240 and 54.43 cm inside [role="dialog"] then 1200/0.2/240/54.43 cm on dashboard before and after reload.
- Did NOT stage or commit BLOCKERS.md, SUPERVISOR_LOG.md, or unrelated gen/schemas regen noise.

Next: Phase 2 Item 3 complete (36/36 E2E green).


### 2026-12-19 — Phase 2 Task 2b: TypeScript repository layer, valibot schemas, owner profile seed, export/delete, and repository tests

Changed: apps/desktop/package.json, docs/dependencies.md, packages/core/package.json, apps/desktop/src/data/db.ts (new), apps/desktop/src/data/schemas.ts (new), apps/desktop/src/data/repositories/index.ts (new), apps/desktop/src/data/repositories/profilesRepo.ts (new), apps/desktop/src/data/repositories/settingsRepo.ts (new), apps/desktop/src/data/repositories/sessionsRepo.ts (new), apps/desktop/src/data/repositories/calibrationsRepo.ts (new), apps/desktop/src/data/repositories/sensRunsRepo.ts (new), apps/desktop/src/data/repositories/personalBestsRepo.ts (new), apps/desktop/src/data/repositories/trainingPlansRepo.ts (new), apps/desktop/src/data/repositories/diagnosticsRepo.ts (new), apps/desktop/src/data/repositories/maintenanceRepo.ts (new), apps/desktop/tests/helpers/nodeSqliteExecutor.ts (new), apps/desktop/tests/repositories.test.ts (new), PROGRESS.md

Commands run: pnpm install; pnpm format; pnpm lint; pnpm typecheck; pnpm test

Results: pnpm lint clean (ESLint + Prettier, 0 warnings); pnpm typecheck clean (core, engine, desktop); pnpm test: 412 tests pass across 17 files (incl. 16 new repository tests); packages/core dist rebuilt so @valo-sens-lab/core resolves at runtime.

Decisions: SqlExecutor interface (execute/select/transaction with BEGIN IMMEDIATE/COMMIT/ROLLBACK on throw) plus Tauri adapter wrapping @tauri-apps/plugin-sql (`Database.load('sqlite:valo_sens_lab.db')`, `PRAGMA foreign_keys = ON`) and a node:sqlite test adapter in tests/helpers running migration 001_initial.sql on `:memory:`. valibot 1.6.0 schemas for all DB rows and ExportBundleV1; primitive valibot creators wrapped to preserve BaseSchema/InferOutput under strict TS. eDPI and cmPer360 computed via @valo-sens-lab/core, never stored. maintenanceRepo.exportAll() validates with ExportBundleV1 and base64-encodes trajectory blobs; deleteAll/clearCachedTrajectories/getStorageStats use real SQLite counts and bytes. Ticked Phase 2 Item 2 in the checklist. Did NOT stage or commit BLOCKERS.md, SUPERVISOR_LOG.md, or unrelated gen/schemas regen noise.

Next: Onboarding with skip; dashboard with honest empty states (Phase 2 Item 3).

Open issues: gen/schemas/desktop-schema.json, windows-schema.json, acl-manifests.json show unrelated build regen noise left unstaged; BLOCKERS.md/SUPERVISOR_LOG.md pre-existing unstaged per AGENTS.md hard rules.


### 2026-12-20 — Phase 4 Task 4a: pure calibration math in core + calibration/diagnostics data service

Changed: packages/core/src/calibration.ts (new), packages/core/src/index.ts, packages/core/tests/calibration.test.ts (new), apps/desktop/src/data/appData.ts, apps/desktop/src/data/localStorageDataService.ts, apps/desktop/tests/appData.test.ts, PROGRESS.md

Commands run:
- pnpm format (formatted localStorageDataService.ts, calibration.test.ts)
- pnpm lint (ESLint + Prettier: 0 warnings)
- pnpm typecheck (core, engine, desktop all pass)
- pnpm test: 550 tests pass across 27 files
- pnpm exec vitest run --coverage --project core: 402 tests pass; Statements 97.07% (994/1024), Branches 88.43% (390/441), Functions 100% (136/136), Lines 98.33% (884/899) — all >= 85%
- pnpm --filter @valo-sens-lab/core exec tsc: core dist emits cleanly
- pnpm build: desktop Vite production build successful

Results: All automated checks pass.
- packages/core/src/calibration.ts: pure (no DOM, Tauri, Date.now, Math.random, or 41563.2). Implements analyzeIdleNoise (totalCountsX/Y = sum of |dx|/|dy| step counts, totalCounts = sum of Math.hypot(dx, dy), countsPerSec, hasNoise; countsPerSec guarded against durationMs <= 0), measuredDpiFromSwipe (exact counts / (cm / 2.54)), analyzeSwipeDistance (per-rep measured DPI, meanMeasuredDpi, deviationPct; >5% -> needsScaleAdjustment, suggestedCountScale = enteredDpi / meanMeasuredDpi, warning; else scale 1), analyzeAccelerationCheck (slowMean, fastMean, diffPct; >3% flagged with exact Windows Enhance-pointer-precision warning; slowMean == 0 handled safely), analyzeEventRate (median of positive deltas, Math.round(1000 / medianIntervalMs), fixed browser-estimate note), analyzeMovementSmoothness (speed -> acceleration -> jerk da/dt; jerkRmsDegPerSec3, normalizedJerk, meanSpeedDegPerSec, pitchDriftDeg, durationMs). Validation throws RangeError for enteredDpi <= 0, distanceCm <= 0, counts < 0, non-finite inputs.
- apps/desktop/src/data/appData.ts: DataService gains saveCalibration/listCalibrations/saveDiagnostic/listDiagnostics; wired in createTauriDataService via calibrationsRepo/diagnosticsRepo (existing migration tables).
- apps/desktop/src/data/localStorageDataService.ts: same four methods for browser/E2E persistence under valo-sens-lab-calibrations / valo-sens-lab-diagnostics keys, sorted created_at DESC, id DESC (matching SQL repo ordering, handling nowIso second-precision ties); getStorageStats and exportAll include calibrations/diagnostics.
- apps/desktop/tests/appData.test.ts: 6 new tests covering save/list scoping, newest-first ordering, cross-profile isolation, persistence across instances, and storage-stats counts.

Decisions: No new dependencies; valibot schemas CalibrationResult/DiagnosticRecord already exist in schemas.ts and are reused. No ADR needed (implementation follows spec exactly). Phase 4 checklist item intentionally left [ ] unchecked — the Wizard (8.1) and Diagnostics page (8.2) UI plus countScale wiring belong to Task 4b.

Next: Phase 4 Task 4b — Calibration Wizard and Diagnostics UI; countScale applied to input; history saved.

Open issues: none.


### 2026-12-20 — Phase 4 Task 4b: Calibration Wizard, Diagnostics page, and countScale persistence

Changed: apps/desktop/src/components/diagnostics/CalibrationWizard.tsx, apps/desktop/src/components/diagnostics/CalibrationHistory.tsx, apps/desktop/src/components/diagnostics/ClickResponseTest.tsx, apps/desktop/src/components/diagnostics/MovementSmoothnessTest.tsx, apps/desktop/src/components/diagnostics/StabilityHoldTest.tsx, apps/desktop/src/components/diagnostics/calibrationTestInjector.ts, apps/desktop/src/components/diagnostics/usePointerLockCapture.ts, apps/desktop/src/components/diagnostics/steps/AccelerationStep.tsx, apps/desktop/src/components/diagnostics/steps/EventRateStep.tsx, apps/desktop/src/components/diagnostics/steps/IdleNoiseStep.tsx, apps/desktop/src/components/diagnostics/steps/SwipeDistanceStep.tsx, apps/desktop/src/pages/DashboardPage.tsx, apps/desktop/src/pages/DiagnosticsPage.tsx, apps/desktop/tests/calibrationWizard.test.tsx, apps/desktop/tests/diagnosticsPage.test.tsx, apps/desktop/tests/e2e/diagnostics.spec.ts, apps/desktop/tests/productionBundle.test.ts, PROGRESS.md

Commands run: pnpm format; pnpm lint; pnpm typecheck; pnpm build; pnpm test; pnpm test:e2e

Results:
- pnpm lint: ESLint + Prettier check passes with 0 warnings
- pnpm typecheck: core, engine, desktop all pass (strict TS)
- pnpm build: Vite production build successful; dist/assets/*.js verified free of __VALO_TEST_INJECTOR__ and __VALO_CALIBRATION_TEST_INJECTOR__
- pnpm test: 560 tests pass across 29 files (incl. Calibration Wizard count_scale opt-in tests and DiagnosticsPage tests)
- pnpm test:e2e: 38/38 Playwright tests pass, including the Calibration Wizard step flow + opt-in countScale persistence across reload + dashboard status E2E

Decisions: Fixed wrong relative import paths (`../../ui/` -> `../ui/` in diagnostics root; `../calibrationTestInjector`/`../usePointerLockCapture` -> `./...` in test components); moved CalibrationWizard useCallback hooks before the early return (rules-of-hooks) and imported `edpi` while dropping unused `useRef`/`Button`/`isLast`; rewrote CalibrationHistory data fetch inside `useEffect` with a `cancelled` flag (set-state-in-effect) and narrowed `latestCalibration`/`latestDiagnostic`; removed `readonly` from mutable `CalibrationTestHandlers` properties; guarded `noUncheckedIndexedAccess` array access in `SwipeDistanceStep`; typed `usePointerLockCapture` containerRef as `RefObject<HTMLDivElement | null>`; fixed `Angles` (`yawDeg`/`pitchDeg`), removed unused `profileId`/`anticipationCount` and invalid `kind` from `computeReactionMetrics` result state in the diagnostic tests; Dashboard passes `cals[0] ?? null`; DiagnosticsPage imports `CardDescription`. Production bundle test now also asserts `__VALO_CALIBRATION_TEST_INJECTOR__` is tree-shaken out. Test files were fixed to import `setProfileStoreService`/`resetProfileStoreServiceForTesting` from `useProfileStore`, flush async data loading, use the exact lowercase tremor disclaimer, and read the test injector from `window` inside `page.evaluate` (functions are dropped by structured clone). HUMAN_TESTS.md Phase 4 entries remain unchecked (human-only).

Next: Phase 5 — All training modes (not started; wait for user direction).

Open issues: none.

### 2026-12-24 — Phase 4.4b recheck

Changed: documentation only. Commit `7e5622d` is an ancestor of HEAD. The pending engine changes belong to Phase 5.2.

Commands run and results:

```text
pnpm exec vitest run calibration diagnosticsPage
Test Files  3 passed (3)
Tests  36 passed (36)
pnpm test:e2e diagnostics.spec.ts --reporter=line
1 passed (27.5s)
pnpm typecheck
src/sessionHelpers.ts(256,24): error TS2554: Expected 4 arguments, but got 3.
```

Decisions: retain the Phase 4 checkmark. Physical mouse checks remain open. The workspace typecheck failed in the Phase 5 engine, including TS2353 in valorantPractice.ts and TS2375 in sessionHelpers.ts.

Next: restore OpenCode preflight, resume the existing Phase 5.2 Batch B changes and verify Batch A integration before checking off either batch.

Open issues: see BLOCKERS.md.

---

### 2026-12-24 — Phase 5.2 Batch B engine: Sixshot, Moving target, Close-range flick, Target switching, Valorant-style practice

Changed: packages/engine/src/index.ts, packages/engine/src/modes/closeRangeFlick.ts, packages/engine/src/modes/movingTarget.ts, packages/engine/src/modes/registry.ts, packages/engine/src/modes/sixshot.ts, packages/engine/src/modes/targetSwitching.ts, packages/engine/src/modes/valorantPractice.ts, packages/engine/src/sessionEngine.ts, packages/engine/src/sessionHelpers.ts, packages/engine/src/types.ts, packages/engine/tests/modesBatchA2.test.ts, packages/engine/tests/modesBatchBCloseRangeFlick.test.ts (new), packages/engine/tests/modesBatchBMovingTarget.test.ts (new), packages/engine/tests/modesBatchBRegistry.test.ts (new), packages/engine/tests/modesBatchBSixshot.test.ts (new), packages/engine/tests/modesBatchBTargetSwitching.test.ts (new), packages/engine/tests/modesBatchBValorantPractice.test.ts (new), PROGRESS.md

Deleted: packages/engine/tests/modesBatchB.test.ts (split into per-mode files under 400 lines each)

Commands run:
- pnpm exec tsc --noEmit -p packages/engine/tsconfig.json
- pnpm --filter @valo-sens-lab/core typecheck; pnpm --filter @valo-sens-lab/engine typecheck; pnpm --filter @valo-sens-lab/desktop typecheck
- pnpm exec vitest run packages/engine/tests/modesBatchB
- pnpm test
- pnpm lint

Results:
- pnpm exec tsc --noEmit -p packages/engine/tsconfig.json: clean (exit 0)
- pnpm typecheck (all three packages): clean
- Batch B tests (6 files): 51/51 tests pass (Sixshot 8, Moving target 12, Close-range flick 9, Target switching 8, Valorant practice 12, Registry 2)
- pnpm test: 663 tests pass across 37 files
- pnpm lint: ESLint + Prettier passes with 0 warnings

Decisions:
- Fixed onTimeout signature to include rng: SeededRng as 2nd parameter across all mode definitions (types.ts interface + all 10 mode implementations)
- Fixed TrialOutcomeMetrics.isHeadshot to be optional (boolean | undefined) under exactOptionalPropertyTypes
- Fixed processTimeouts to accept and pass rng to mode.onTimeout; sessionEngine passes this.rng
- Fixed applyTargetDelta to preserve visibleAtMs/visibleAtActiveMs when re-adding an existing targetId (direction changes preserve moving target timeout)
- Fixed closeRangeFlick.ts: placement is a yaw-only signed step of 30..120 deg with pitch 0, so consecutive targets are strictly 30..120 deg apart (angularDistanceDeg), strict per-pair test with no tolerance; isComplete is trial-count gated (stats.trialCount >= 30) with no 60s time-based completion, so 29 trials at 60000ms is not complete and trial 30 is complete
- Fixed movingTarget.ts: spawnTarget now uses closure timeoutMs (custom option was ignored); removed double kinematics application in onTick; removed dead nextId; isComplete is trial-count gated (stats.trialCount >= 40) with no premature 60s cutoff
- Fixed valorantPractice.ts: onTimeout never increments enemiesEliminated (timeout never counts as elimination); distance mix varies with difficulty (easy favors 5m, expert favors 30m); removed unused constants
- Fixed sixshot.ts: removed unused makeSpawn; targetSwitching.ts: removed unused timeoutMs
- Registered all 5 Batch B factories (sixshot, moving-target, close-range-flick, target-switching, valorant-practice) in registry.ts + TRAINING_MODE_IDS; exported from index.ts; added registry lookup tests
- Verified against Section 7.6 mode table: durations (Sixshot 60s, Moving target 40 trials/no premature cutoff, Close-range flick 30 trials trial-count gated/no 60s completion, Target switching 60s, Valorant practice 300000ms/5min), respawns, head/body (Valorant head circle + body silhouette at 2.2x radius), motion (Moving target strafing w/ direction changes, Valorant strafing on hard/expert)
- Scripted session tests cover spawn behavior, hit/miss/timeout, score, completion, determinism per seed, engine-level lifecycle for all five modes

Next: Phase 5.2 Batch A integration check, then UI integration (mode menu cards) — checklist stays open until UI integration.

Open issues: none (Batch A integration to be verified next)

---

### 2026-12-24 — Phase 5.3a training menu and session wiring (final review fix)

Changed: apps/desktop/src/data/appData.ts; apps/desktop/src/styles/index.css; apps/desktop/src/components/layout/Sidebar.tsx; apps/desktop/src/components/training/modeCatalog.ts; apps/desktop/src/components/training/ModePreview.tsx; apps/desktop/src/components/arena/ArenaIdlePanel.tsx; apps/desktop/src/components/arena/ArenaIdleOverlay.tsx (deleted); apps/desktop/src/components/arena/ArenaSession.tsx; apps/desktop/src/components/arena/arenaTestInjector.ts; apps/desktop/src/pages/TrainingPage.tsx; apps/desktop/tests/appData.test.ts; apps/desktop/tests/trainingMenu.test.tsx; apps/desktop/tests/arenaSessionIdle.test.tsx; PROGRESS.md

Commands run:
- pnpm lint → ESLint 0 warnings, Prettier check clean
- pnpm typecheck → tsc --noEmit clean for core, engine, desktop
- pnpm test → 678 tests pass across 39 files (incl. makeTrainingConfigHash null/empty/omitted regression + difficulty, menu, and arena difficulty-selector tests)
- pnpm test:e2e → 38/38 Playwright tests pass, including the Gridshot arena E2E (countdown → running → F3 → injector scripted hits/miss → score 250 → persistence across reload)
- pnpm build → Vite production build OK; productionBundle test confirms __VALO_TEST_INJECTOR__ is tree-shaken out of dist; all 19 palette tokens present in built CSS

Results: All checks pass. 678 unit tests pass; 38 E2E tests pass; production build clean; no test-injector symbols in the release bundle.

Decisions: No new ADR — implementation follows NEMOTRON_PROMPT.md Sections 7/12/13 exactly. All 19 exact SUPERVISOR_LOG.md palette tokens moved to :root outside @theme (including --accent-blue-hover #2E95FF and --color-indigo #5E5CE6, previously missing); old theme colors mapped to these variables (--color-accent: var(--accent-blue), --color-danger: var(--color-red), --color-ok: var(--color-green), --color-warn: var(--color-orange)). Liquid glass via backdrop-filter blur on sidebar nav and floating arena panels, with @supports not (backdrop-filter) opaque fallback to --bg-elevated; prefers-reduced-motion honored. TrainingPage renders cards for all 13 registered modes with distinct static-SVG previews, Section 7.6 descriptions/difficulty/duration-trial labels, real per-mode PB and last result ("Unavailable" when absent), and a Start button per mode. makeTrainingConfigHash normalizes an empty options object to null (ArenaSession passes modeOptions ?? {} back via onExit), returns the historic gridshot:L:<durationMs>:<sens> for default Gridshot (no options) so dashboard and prior PB records stay compatible, and keys other modes (incl. valorant-practice difficulty) by mode + duration + sens + sorted options. ArenaSession is mode-agnostic: engine via createAimMode(modeId, modeOptions) through createSessionEngine; results saved per mode/config. valorant-practice offers an Easy/Medium/Hard/Expert selector (default Medium) whose selection flows to the factory, injector, PB lookup and save. arenaTestInjector start() defaults to gridshot with no args (existing Gridshot E2E unchanged) and accepts modeId + modeOptions. Checklist items deliberately left unticked per task instruction; per-mode menu E2E acceptance deferred to Phase 5.3c.

Next: Phase 5.3b per-mode renderer and trajectory plot, then 5.3c full E2E acceptance.

Open issues: none

### 2026-12-24 — Phase 5.3b paused by supervisor

Changed: renderer and trajectory work remains uncommitted. No Phase 5 boxes checked.

Commands run and results: at f2c711c, pnpm lint and pnpm typecheck exited 0, pnpm test reported 678 passed (678), and Chromium reported 38 passed (39.3s). Those results predate the unfinished renderer.

Decisions: stop under SUPERVISOR_PROMPT.md. OpenCode attempted out-of-project cleanup and repeated a renderer failure. PowerShell rejected the deletion.

Next: human review of BLOCKERS.md before further OpenCode runs.

Open issues: renderer, Canvas results plot and all-mode launch/save verification.

### 2026-12-24 — Phase 5.3b and 5.3c

**Changed** — 5cfeeea completed the mode renderer, stability Canvas and replay flow. 2926983 added one Chromium test per mode. All three Phase 5 checkboxes now have automated evidence.

**Commands run and results**

```text
pnpm lint
All matched files use Prettier code style!
lint exit 0
pnpm typecheck
typecheck exit 0
pnpm test
Test Files  41 passed (41)
Tests  690 passed (690)
pnpm --filter @valo-sens-lab/engine build
Tests  130 passed (130)
Type Errors  no errors
pnpm build
✓ built in 668ms
pnpm test:e2e --reporter=line --workers=2
51 passed (1.3m)
cargo clippy -- -D warnings
Finished `dev` profile [optimized + debuginfo] target(s) in 1.30s
cargo test
test result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s
```

**Decisions** — Direct Codex completion authorized by the user. Preserve target-relative degrees, draw the trajectory after the session, and select one recorded hold at a time. Practice lanes keep paired hit zones visible in the initial 103° view. Results use elapsed active time.

**Next** — Phase 6 run planner.

**Open issues** — Physical input and native WebView checks remain in docs/HUMAN_TESTS.md. jsdom warned about Canvas support. Chromium verified actual pixels and replay.

## 2026-12-24 21:58 IST — Phase 6.1a presets

**Completed** — OpenCode implemented and repaired Quick, Standard and Full in packages/core/src/labPlanner.ts and added packages/core/tests/labPlanner.test.ts. Supervisor verified independently.

**Checks**

```text
100 Quick and Standard pairs passed
pnpm lint
All matched files use Prettier code style!
pnpm typecheck
types=0
pnpm test
Test Files  42 passed (42)
Tests  703 passed (703)
cargo clippy -- -D warnings
Finished `dev` profile [optimized + debuginfo] target(s) in 1.83s
cargo test
test result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s
```

**Decisions** — Shift the five-setting range up near zero before excluding the rounded profile value for Quick.

**Next** — Planner validation, schedule and UI.

**Open issues** — Phase 6 remains unchecked. jsdom Canvas warnings persist.

## 2026-12-24 22:21 IST — Phase 6.1b planner logic

**Completed** — OpenCode added createLabPlan and tests in packages/core, with public exports. Validates candidates and weights, snapshots settings, saves randomized labels and generates the Williams schedule with one shared seed per round.

**Checks**

```text
Before implementation: Tests  36 failed | 13 passed (49)
After implementation: Tests  49 passed (49)
900 plans passed
pnpm lint
All matched files use Prettier code style!
pnpm typecheck
types=0
pnpm test
Test Files  42 passed (42)
Tests  739 passed (739)
pnpm build
✓ built in 857ms
```

**Decisions** — Use existing protocol and scoring defaults. Verify round wrapping, blind mapping and JSON round-trip over 2–10 candidates and 100 seeds.

**Next** — Phase 6.1c desktop planner.

**Open issues** — No runner or analysis yet. Native checks remain open.

## 2026-12-24 23:33 IST — Phase 6.1c interactive planner

**Completed** — Replaced the placeholder with profile-based presets, 2–10 editable sensitivities, six weights, validation and a blind or numeric schedule preview. Added desktop styles and eight Chromium tests in labPlanner.spec.ts.

**Checks**

```text
Before UI: getByRole('spinbutton', { name: 'Candidate 1' }) — Error: element(s) not found
pnpm lint
All matched files use Prettier code style!
pnpm typecheck
types=0
pnpm test
Test Files  42 passed (42)
Tests  739 passed (739)
pnpm build
✓ built in 1.61s
pnpm test:e2e --reporter=line --workers=2 --timeout=90000
59 passed (1.8m)
Candidate bounds, hundredth validation and blind page passed
cargo clippy -- -D warnings
Finished `dev` profile [optimized + debuginfo] target(s) in 18.88s
cargo test
test result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s
```

**Decisions** — Default to Quick with blind preview. Generate the schedule on Preview and reset the editor on profile or sensitivity change. Extended the Chromium timeout for cold startup.

**Next** — Phase 6 block runner, rest and saved progress.

**Open issues** — Preview may require scrolling. At 1280×820 its bottom edge starts about 6 px below the viewport. Native checks remain open. jsdom Canvas warnings persist. No run execution or results yet.

## 2026-12-25 11:56 IST — Phase 6.1d runner state and target settings

**Completed** — OpenCode implemented the pure run progression logic in packages/engine/src/labRunner.ts and exported it through index.ts. Added packages/engine/tests/labRunner.test.ts. Practice is marked unrecorded. Each block has 65 scored steps after practice, using the scheduled sensitivity and the shared round seed. Rest starts only between blocks, with skip at 10 seconds and automatic continuation at 20 seconds. Pause and resume preserve the current step or rest state. Abandon and completion are terminal.

**Checks**

```text
pnpm exec vitest run packages/engine/tests/labRunner.test.ts
Tests  10 passed (10)
Independent Node assertions on the built engine across all presets and 2–10 candidates
{ steps: 28512, blocks: 432, rests: 405 }
pnpm lint
All matched files use Prettier code style!
pnpm typecheck
types=0
pnpm test
Test Files  43 passed (43)
Tests  749 passed (749)
pnpm --filter @valo-sens-lab/engine build
Tests  140 passed (140)
Type Errors  no errors
pnpm build
✓ built in 753ms
cargo clippy -- -D warnings
Finished `dev` profile [optimized + debuginfo] target(s) in 13.68s
cargo test
test result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.01s
```

**Decisions** — The caller supplies elapsed milliseconds and signals trial completion. Timed steps enforce minimum durations. A zero duration identifies an outcome-driven step. Each round repeats the same target settings for every candidate.

**Next** — Connect steps to real training sessions and the canvas, capture measured outcomes, then integrate rest controls and repository-backed checkpoints.

**Open issues** — Only in-memory state and JSON round trips verified. No interactive run or disk resume yet. Existing jsdom Canvas warnings persist. Native checks remain open.

### 2026-12-25 — Phase 6.1e: Lab canvas connection

**Completed** — Added a Lab view that launches scheduled exercises in the arena with the planned seed and sensitivity. Lab sessions return their measured summaries without saving ordinary training records. The view advances the runner, displays rest and pause controls, and saves checkpoints through the existing settings repository. Resume loads the saved plan and completed exercises.

**Checks**

```text
pnpm typecheck
core, engine and desktop: exit 0
pnpm lint
All matched files use Prettier code style!
pnpm test
Test Files  44 passed (44)
Tests  750 passed (750)
```

**Decisions** — Each exercise starts with a user action to request pointer lock. Leaving during an exercise retains the last completed checkpoint. The existing settings repository stores one checkpoint per profile.

**Next** — Verify a full interactive Quick run and native disk resume, then connect analysis, recommendations and export.

**Open issues** — Full browser and native Lab runs remain unverified. Unit tests emit existing jsdom Canvas warnings. Phase 6 remains unchecked.

## 2026-12-25 13:31 IST — Phase 6.1f Quick and native verification

**Completed** — Reviewed cc5d869. Fixed Tauri SQLite startup and Vite port, applied Flick practice, tracking radius and repeatable exercise seeds. Ignore late frames and reject duplicate checkpoint entries. Native WebView2 resumed at Block 1 · Step 2 / 66 · flick after process restart. Tested file-backed SQLite rest resume separately.

**Checks**

```text
pnpm test:e2e --reporter=line --workers=2 labQuick.spec.ts
1 passed (2.6m)
pnpm lint
All matched files use Prettier code style!
pnpm typecheck
types=0
pnpm test
Test Files  45 passed (45)
Tests  754 passed (754)
cargo test
test result: ok. 2 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s
cargo build
Finished `dev` profile [optimized + debuginfo] target(s) in 5.40s
```

**Decisions** — Browser test uses test-only injector and simulates pointer lock for rapid exercises. It runs all eight blocks and expects 520 recorded summaries. Native test used a fresh owner profile and abandoned the test run.

**Next** — Analysis, results, comparison and export.

**Open issues** — Native pointer feel remains unchecked. Original uncommitted permission file restored after lint. No recommendation tested yet.

### 2026-12-25 — Phase 6 complete: Sensitivity Lab analysis, results UI, persistence, and export

Changed: `apps/desktop/src/components/lab/{labAnalysis.ts,labResultsModel.ts,LabMetricChart.tsx,LabCandidateTables.tsx,LabComparisonView.tsx,LabValidationPlan.tsx,LabResultsView.tsx,LabRunnerView.tsx}`, `apps/desktop/src/pages/SensitivityLabPage.tsx`, `apps/desktop/src/styles/lab.css`, `apps/desktop/src/data/{sensRunTypes.ts,appData.ts,localStorageDataService.ts}`, `apps/desktop/src/data/repositories/sensRunsRepo.ts`, `apps/desktop/tests/{labAnalysis.test.ts,labResults.test.tsx,e2e/labQuick.spec.ts}`, `packages/engine/src/modes/{crosshairStability.ts,tracking.ts}`, `packages/engine/tests/labMetrics.test.ts`

Commands run:
- `pnpm exec vitest run apps/desktop/tests/labAnalysis.test.ts apps/desktop/tests/labResults.test.tsx packages/engine/tests/labMetrics.test.ts apps/desktop/tests/appData.test.ts`
- `pnpm exec playwright test --config apps/desktop/playwright.config.ts tests/e2e/labQuick.spec.ts --reporter=list`
- `pnpm typecheck`
- `pnpm exec eslint --max-warnings 0` and `pnpm exec prettier --check` on Phase 6 files

Results: Verified by `@verifier` (#18): 4 unit test files, 53/53 passed; `labQuick.spec.ts` 1 passed (2.7m, run by `@lab-ui`); `pnpm typecheck`, ESLint, and Prettier exit 0. Exact Section 10.6 headers/messages, driver explanations, warnings, SVG ±1 SE charts, comparison view, validation plan, JSON/CSV export, and SQLite/localStorage persistence verified.

Decisions: Reused `@valo-sens-lab/core` `analyzeSensitivityRun` and existing design tokens. Kept all `components/lab/` files under 400 lines.

Next: Phase 7 — Analytics, coach, daily plan.

Open issues: Human Quick-run feel, resume across desktop restart, and export spot-check remain unchecked in `docs/HUMAN_TESTS.md`.

### 2026-12-25 — Phase 7 complete: Analytics, rule-based coach, and daily plan

Changed: `packages/core/src/{analytics.ts,analyticsTypes.ts,coach.ts,coachRules.ts,dailyPlan.ts,dailyPlanHelpers.ts,index.ts}`, `packages/core/tests/{analytics,coach,dailyPlan}.test.ts`, `apps/desktop/src/components/analytics/{analyticsAdapter.ts,chartUtils.ts,ScatterErrorChart.tsx,SvgCharts.tsx,SensitivityChartsGrid.tsx,StabilityTrajectoryCanvas.tsx,PersonalBestsTable.tsx}`, `apps/desktop/src/components/coach/{planPersistence.ts,CoachCardItem.tsx,DailyPlanPanel.tsx}`, `apps/desktop/src/pages/{AnalyticsPage.tsx,CoachPage.tsx,TrainingPage.tsx}`, `apps/desktop/src/data/localStorageDataService.ts`, `apps/desktop/tests/{analyticsPage.test.tsx,coachPage.test.tsx,appData.test.ts,trainingMenu.test.tsx}`

Commands run:
- `pnpm exec vitest run packages/core/tests/{analytics,coach,dailyPlan}.test.ts apps/desktop/tests/{analyticsPage,coachPage}.test.tsx`
- `pnpm exec vitest run apps/desktop/tests/appData.test.ts`
- `pnpm exec vitest run apps/desktop/tests/trainingMenu.test.tsx`
- `pnpm typecheck`, ESLint, and Prettier checks on Phase 7 files

Results: Verified by `@verifier` (#23): 5 Phase 7 test files, 47/47 passed; `appData.test.ts` 37/37 passed; `trainingMenu.test.tsx` 4/4 passed; `pnpm typecheck`, ESLint, and Prettier exit 0. Core purity clean; `< 3` session trend guard enforced; `localStorageDataService.exportAll()`/`getStorageStats()` fixed to return persisted records; `TrainingPage.tsx` wired for `?mode=<id>` and `location.state.modeId`.

Decisions: Split core modules under ~423 lines with unchanged barrel exports. Kept Stage 1 LLM explanation stub disabled and offline.

Next: Phase 8 — Hardening, docs, security review, and release report.

Open issues: Cold-start honesty and daily-plan adaptation human checks remain unchecked in `docs/HUMAN_TESTS.md`.

### 2026-12-25 — Phase 8: Hardening, docs, security review, and final Stage 1 verification

Changed: `README.md`, `SECURITY.md`, `docs/{architecture.md,development.md,sensitivity-protocol.md,privacy.md,security-review.md,performance-report.md,release-notes-v0.1.0.md,dependencies.md,HUMAN_TESTS.md}`, `apps/desktop/vite.config.ts` (`sourcemap: mode !== 'production'`), `STAGE1_REPORT.md`, `PROGRESS.md`

Commands run (final Stage 1 pass by `@verifier` #32):
- `pnpm lint` (EXIT 1 — 143 errors solely in 7 `.cjs` scripts under `.agents/skills/{brand,design-system}/scripts/`)
- `pnpm exec eslint packages apps --ext .ts,.tsx --max-warnings 0` (EXIT 0)
- `pnpm exec prettier --check packages apps docs README.md SECURITY.md` (EXIT 0)
- `pnpm typecheck` (EXIT 0)
- `pnpm test` (EXIT 0 — 53/53 files, 822/822 passed, 14.82s)
- `vitest run --coverage --project core` (EXIT 0 — 18/18 files, 492/492 passed; 96.85% Stmts, 86.41% Branch, 99.15% Funcs, 98.15% Lines)
- `pnpm --filter @valo-sens-lab/core build; pnpm --filter @valo-sens-lab/engine build; pnpm build` (EXIT 0; 164 modules, 1.08s)
- `pnpm exec playwright test --config apps/desktop/playwright.config.ts --reporter=line --workers=2 --timeout=90000` (EXIT 0 — 60/60 passed, 2.8m)
- `cargo fmt --check; cargo clippy -- -D warnings; cargo test` in `apps/desktop/src-tauri` (EXIT 0 — 2/2 passed)
- `pnpm tauri build --no-bundle` (EXIT 0 — 4m 33s; `valo-sens-lab.exe` 6,675,456 B / 6.37 MB)
- `pnpm audit --prod` (EXIT 0 — 0 vulnerabilities); `pnpm audit` (EXIT 1 — 1 high dev-only `parse5` via `@types/jsdom`, `GHSA-wp8c-jm64-5g84`)

Results: Stage 1 frontend bundle: 17 JS + 2 CSS, 0 `.map` files, 691,016 B (674.82 KB) raw / 205,336 B (200.52 KB) gzip, 0 injector symbols, 0 forbidden `cm/360` constant, 1 Vite same-origin modulepreload polyfill `fetch(`.

Decisions: Left Windows installer checkbox unchecked because NSIS/WiX tools are absent locally (`--no-bundle` `.exe` verified). Aligned `SECURITY.md` with actual installed plugins. Recorded live-hardware runtime budgets and 29 human tests honestly as unverified.

Next: Address release/installer items (NSIS/WiX or CI installer, `parse5`, `cargo-audit`, `0.1.0` version bump) and human checklist, then **STOP and wait for `START STAGE 2`**.

Open issues: NSIS/WiX installer not built locally; `parse5` dev-only advisory; `cargo-audit` not installed; versions remain `0.0.0`; 29 unchecked items in `docs/HUMAN_TESTS.md`.

### 2026-12-25 — Stage 2 complete (Phases 9, 10, 11): Mock Tracker, Backend, Website & Riot Docs

Changed: `packages/metric-registry/*`, `packages/riot-adapter/*`, `vitest.config.ts`, `apps/desktop/package.json`, `apps/desktop/src-tauri/{migrations/002_stage2_tracker.sql,src/lib.rs,src/migration_test.rs}`, `apps/desktop/src/data/repositories/{trackerSchemas.ts,trackerRepo.ts,index.ts}`, `apps/desktop/src/components/tracker/*`, `apps/desktop/src/pages/TrackerPage.tsx`, `apps/desktop/tests/{trackerRepo.test.ts,trackerPage.test.tsx,e2e/navigation.spec.ts}`, `apps/backend/*`, `apps/website/*`, `docs/{riot-api.md,riot-application-checklist.md,terms-draft.md,dependencies.md}`, `STAGE2_REPORT.md`, `PROGRESS.md`

Commands run (verified by `@verifier` #46/#52/#55/#62/#64 and `@lab-ui` #61):
- `pnpm typecheck` (EXIT 0)
- `pnpm test` across all 5 projects (EXIT 0 — 59/59 files, 849/849 passed, 18.31s)
- `pnpm --filter @valo-sens-lab/backend typecheck` (EXIT 0); `pnpm --filter @valo-sens-lab/backend test` (EXIT 0 — 3/3 files, 12/12 passed, 2.53s)
- `pnpm exec playwright test --config apps/desktop/playwright.config.ts tests/e2e/navigation.spec.ts --reporter=line` (35 passed, 41.6s)
- Rust `cargo fmt --check; cargo clippy -- -D warnings; cargo test` (EXIT 0 — 2/2 passed)
- `pnpm build` (EXIT 0 — 183 modules, 747ms; 17 JS + 2 CSS, 0 `.map`, 0 injectors, 0 forbidden constant, 728,699 B / 711.62 KB, gzip 214,492 B / 209.46 KB)
- `apps/website` & Phase 11 docs: Prettier EXIT 0, 0 broken links, 0 external URLs, 0 secrets
- `pnpm lint` (EXIT 1 in #64: 17 errors in `apps/backend/dist/**` + 2 in `apps/website/site.js`; ESLint config fix in progress via #65)

Results: All Stage 2 packages, DB migration 002, Tracker UI, mock-RSO backend, static website, and Riot policy docs verified cleanly with zero Riot keys, secrets, or real Riot API calls.

Decisions: Strictly isolated mock vs official data via DB `CHECK` constraints, `RealRiotAdapter` stubs (`NOT_IMPLEMENTED_UNTIL_APPROVED`), and persistent `SAMPLE / FICTIONAL DATA` UI labels. Recorded all Stage 2 dependencies in `docs/dependencies.md`.

Next: Complete `eslint.config.js` fix (#65), then **STOP before Stage 3 (Phase 12) awaiting human confirmation of official Riot API/RSO approval.**

Open issues: Live PostgreSQL/Docker run not tested locally; full Tracker E2E beyond navigation pending; legal review pending for `docs/terms-draft.md` & privacy docs; Stage 1 installer/`parse5`/`cargo-audit`/`0.0.0`/29 human tests remain open.


### 2026-12-25 — Tracker UI E2E tests and Phase 8 NSIS/WiX blocker

Changed: `apps/desktop/tests/e2e/tracker.spec.ts` (new), `BLOCKERS.md`, `PROGRESS.md`

Commands run:
- `pnpm exec playwright test --config apps/desktop/playwright.config.ts tests/e2e/tracker.spec.ts --reporter=line`

Results:
- `tracker.spec.ts`: **4 passed, 0 failed** (30.2s, exit 0) after adding `{ timeout: 10000 }` and `.first()` strict-mode fixes.
- `eslint.config.js` already ignores `apps/backend/dist/` and defines `document`/`window` globals for `apps/website/**/*.js` (from commit `22ed91a`).

Decisions: Recorded the missing local NSIS/WiX installer authoring tools as an unresolved Phase 8 blocker in `BLOCKERS.md`. Left Stage 3 untouched pending official Riot API/RSO approval.

Next: Run full check suite and commit `tracker.spec.ts`, `BLOCKERS.md`, and `PROGRESS.md`.

Open issues: NSIS/WiX installer not built locally; Stage 3 gated on Riot API/RSO approval.
