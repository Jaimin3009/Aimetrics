# REVIEW.md — Phase 0 (Preflight and Scaffold)

**Date:** 2026-12-19  
**Stage:** Stage 1 (Offline Core)  
**Status:** Phase 0 complete (automated checks verified; human GUI checks unchecked in [docs/HUMAN_TESTS.md](docs/HUMAN_TESTS.md))

## What was built

- Toolchain verified and documented in [docs/toolchain.md](docs/toolchain.md):
  - Node.js `v26.15.1`, pnpm `12.30.1`, Rust `1.100.1` (`stable-x86_64-pc-windows-msvc`), cargo `1.100.1`
  - Visual Studio Community 2026 (`18.13.12514.329`), MSVC `14.52.37025`, `cl.exe` `19.52.37032`
  - WebView2 Runtime `159.0.4402.55`
- Repository scaffolding: `.gitignore`, `LICENSE` (MIT), `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `.env.example` (no secrets).
- Monorepo pnpm workspace (`pnpm-workspace.yaml`, `pnpm-lock.yaml`):
  - `packages/core` — pure TypeScript library (schema validator: `valibot 1.6.0`, `1,893,212` bytes unpacked; removed larger `zod 4.6.7`).
  - `packages/engine` — pure TypeScript engine package depending on `@valo-sens-lab/core`.
  - `apps/desktop` — React `19.3.1` + TypeScript `5.9.3` + Vite `8.4.4` + Tailwind CSS `4.3.5` minimal offline placeholder shell.
  - `apps/desktop/src-tauri` — stable **Tauri 2** Rust shell (`tauri = 2.13.1`, `tauri-build = 2.8.1`), strict Stage 1 CSP (`connect-src 'none'`), `webviewInstallMode: skip`, deny-by-default capabilities (`core:default`, `core:window:default`), valid multi-size Windows `icon.ico` (`22,712` bytes, magic `00 00 01 00`).
- Quality tooling & CI:
  - `pnpm lint` (ESLint `--max-warnings 0` + Prettier check) & `pnpm format`
  - `pnpm typecheck` (`tsc --noEmit` across all 3 packages)
  - `pnpm test` (Vitest)
  - `pnpm test:e2e` (Playwright smoke test from root)
  - `.github/workflows/ci.yml` (Windows CI: lint, typecheck, unit tests, build, Playwright E2E, `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`)
- Documentation & ADRs:
  - [docs/adr/001-resolved-decisions.md](docs/adr/001-resolved-decisions.md) — mirrors all 13 decisions (`D1`–`D13`) from `NEMOTRON_PROMPT.md` Section 2.
  - [docs/dependencies.md](docs/dependencies.md) — records all JS/TS and Rust dependencies with exact versions and rationale.
  - [docs/HUMAN_TESTS.md](docs/HUMAN_TESTS.md) — Phase 0–8 human-only test checklist (all unchecked).
  - [PROGRESS.md](PROGRESS.md) — full Section 20 checklist with all 6 Phase 0 items checked.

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

1. Run `pnpm tauri dev` (or launch `apps/desktop/src-tauri/target/debug/valo-sens-lab.exe`) and confirm the **Valo Sens Lab** window opens cleanly with zero console errors and shows `"Offline-first aim trainer & sensitivity lab"`.
2. Verify zero outbound network connections on launch (Resource Monitor / `netstat -b` / Wireshark).

## Independent verification results

| Check                                  | Result                                                                                            |
| -------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`       | PASS (`139ms`, lockfile up to date)                                                               |
| `pnpm lint` (ESLint + Prettier)        | PASS (0 errors, 0 warnings, formatting clean)                                                     |
| `pnpm typecheck`                       | PASS (`core`, `engine`, `desktop`)                                                                |
| `pnpm test`                            | PASS (`3` files, `6` tests passed)                                                                |
| `pnpm test:e2e`                        | PASS (`1` Playwright smoke test, `9.1s–13.0s`)                                                    |
| `pnpm build`                           | PASS (`dist/assets/index-*.js 270.46 kB`, `gzip: 87.18 kB`, `0` Vite warnings)                    |
| `cargo fmt --check`                    | PASS                                                                                              |
| `cargo clippy -- -D warnings`          | PASS (0 warnings, 0 errors)                                                                       |
| `cargo test`                           | PASS (`0` tests yet, compiled cleanly)                                                            |
| `pnpm tauri build --debug --no-bundle` | PASS (`valo-sens-lab.exe`: `8,780,288` bytes / `8.78 MB` decimal / `8.37 MiB`, built in `1m 41s`) |

## Commits in Phase 0

- `2144ec2` chore: add `PROGRESS.md` and `docs/toolchain.md` with verified toolchain versions
- `01b0e2b` docs: append Phase 0 toolchain verification report to `PROGRESS.md`
- `b9901bb` fix: correct Visual Studio version and Node.js labeling in toolchain verification
- `35ccd1f` chore: add repository scaffolding (`.gitignore`, `LICENSE`, `README`, `CONTRIBUTING`, `SECURITY`, `CODE_OF_CONDUCT`, `.env.example`)
- `eae2960` chore: add pnpm workspace with `packages/core`, `packages/engine`, `apps/desktop`
- `1779093` chore: add `*.tsbuildinfo` to `.gitignore`
- `40a799d` chore: add Tauri 2 `src-tauri` Rust shell (Phase 0 Task 3b)
- `7b868b9` chore: update `PROGRESS.md` for Phase 0 Task 3b completion
- `6762cfb` chore: add ESLint, Prettier, Vitest, Playwright, CI; fix formatting and dependencies
- `518b0e8` fix: stage Prettier-formatted files and fix CI workflow
- `cd53219` docs: add ADR 001 with resolved decisions from Section 2
- `762a87f` docs: add `HUMAN_TESTS.md` and complete Phase 0 acceptance

## Issues caught and repaired by supervisor

1. Hallucinated Visual Studio version (`2022 17.14.5` -> corrected to `Visual Studio Community 2026`, `18.13.12514.329`, `cl.exe 19.52.37032`).
2. `cargo search --limit 1` returned Tauri 3 alpha (`3.0.0-alpha.7` / `3.0.0-alpha.5`) -> canceled and pinned stable Tauri 2 (`2.13.1` / `2.8.1`).
3. Invalid `icon.ico` (copied PNG bytes caused `RC2175`) -> regenerated valid multi-size ICO.
4. `zod` vs `valibot` size claim was backwards -> checked unpacked sizes via `npm view`, removed `zod`, kept `valibot`.
5. 26 Prettier-formatted files were left unstaged after `6762cfb` -> staged and committed in `518b0e8`.
6. `.github/workflows/ci.yml` had `working-directory: ./apps/desktop` on `e2e-tests` and duplicate `version: 12.30.1` -> fixed in `518b0e8`.

## Known issues & risks

- `apps/desktop/src-tauri/icons/icon.icns` is a PNG placeholder (macOS only; Stage 1 targets Windows).
- `apps/desktop/src-tauri/Cargo.toml` currently has a harmless unstaged formatting change (`tauri-build = { version = "2.8.1", features = [] }`).
- `cargo test` has 0 Rust tests yet (Rust shell is minimal in Stage 1).
- Human GUI window launch and offline-network verification have not been executed yet (`docs/HUMAN_TESTS.md`).
- Earlier commit `eae2960` committed `BLOCKERS.md`, `SUPERVISOR_LOG.md`, and the updated `NEMOTRON_PROMPT.md` (no secrets).

## Decisions made

- [docs/adr/001-resolved-decisions.md](docs/adr/001-resolved-decisions.md) (`D1`–`D13`).
- Schema validation: `valibot 1.6.0` (smaller unpacked size than `zod`).
- Offline-first installer mode: `webviewInstallMode: skip` in `tauri.conf.json`.

## Next step

Begin **Phase 1 — Pure core library**, starting with Task 1.1: **Formulas with all vectors from Section 8.4 (green tests)**.
