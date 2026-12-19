# AGENTS.md — VALO SENS LAB

Project: open-source Windows desktop app (Tauri 2 + React + TypeScript + Canvas 2D + SQLite).
It contains an aim trainer, a Sensitivity Lab, mouse diagnostics, local analytics and (later, gated) a Valorant tracker using mock data until Riot approves access.

Full specification: `NEMOTRON_PROMPT.md` (single source of truth). Progress log: `PROGRESS.md`.

## Start of EVERY session (always, in this order)

1. Read this file.
2. Read `PROGRESS.md` (create it from Section 20 of `NEMOTRON_PROMPT.md` if it does not exist).
3. Run `git status` and `git log -5 --oneline`.
4. Find the first unchecked task. Read ONLY the spec sections that task needs (`grep -n "^## " NEMOTRON_PROMPT.md`).
5. Work on that one task only.

## Work loop for each task

1. Write or update tests first when the task is a pure function or a rule.
2. Implement the smallest slice that satisfies the task.
3. Run the checks: `pnpm lint`, `pnpm typecheck`, `pnpm test` (and Rust checks if you touched `src-tauri`).
4. Fix failures. After 3 failed attempts on the same step: write `BLOCKERS.md` (what you tried, exact error text) and move to the next independent task.
5. Commit with a Conventional Commit message (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
6. Append an entry to `PROGRESS.md` using the Section 22 format. Tick a checkbox only if tests or commands prove it.
7. Stop after the task is finished. Do not start the next task unless asked.

## Hard rules

- NEVER fabricate data, scores, benchmarks, Riot responses or test results. Show real command output.
- NEVER touch Valorant: no memory reading, injection, overlays, hooks, automation.
- NEVER put credentials in the repo or the client. Commit `.env.example` only.
- NEVER use the number 41563.2 for cm/360. The only correct formulas: `eDPI = DPI × sens`, `cm/360 = 914.4 / (0.07 × eDPI)`, `in/360 = cm/360 / 2.54`.
- NEVER generate synthetic mouse input in production code. Test-only injectors must be excluded from release builds.
- NEVER add network access in Stage 1. No telemetry.
- NEVER run destructive commands outside this repository folder. Print and verify a path before deleting anything.
- NEVER start Stage 2 or Stage 3 without the human's explicit instruction (`START STAGE 2`, or confirmation of Riot approval).
- NEVER add a dependency without checking it exists (`npm view`, `cargo search`) and recording it in `docs/dependencies.md`.
- Verify library APIs from official documentation (web fetch) instead of memory.

## Code conventions

- TypeScript strict mode. No `any` unless commented with a reason.
- `packages/core` and `packages/engine` are PURE: no DOM, no Tauri, no `Date.now()`, no `Math.random()` (use the injected clock and the seeded PRNG).
- One responsibility per file; keep files under about 400 lines.
- Angles in degrees, time in milliseconds, distances in centimeters unless a name says otherwise. Put the unit in the identifier when it is not obvious (`rDeg`, `tMs`, `cmPer360`).
- No per-frame React re-renders. Canvas loop uses refs.
- Orientation is updated inside the input event handler, not once per frame. Hit tests use the orientation at the click timestamp.
- Every metric function is pure and has unit tests with scripted trajectories.
- Storage access only through `src/data/repositories/`. Never edit a released SQL migration; add a new numbered one.
- Public numbers shown in the UI must come from real measurements or documented formulas. Missing data shows "Unavailable", never a guess.

## Commands (update this list in Phase 0 once verified)

- Install: `pnpm install`
- Lint: `pnpm lint`
- Typecheck: `pnpm typecheck`
- Unit tests: `pnpm test`
- UI tests: `pnpm test:e2e`
- Rust: `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test` (inside `apps/desktop/src-tauri`)
- Dev app: `pnpm tauri dev`
- Release build: `pnpm tauri build`

## Definition of done (per task)

- Code written, formatted, typed.
- Tests added and passing; real output pasted into `PROGRESS.md`.
- Docs updated if behavior or a decision changed (`docs/` or an ADR).
- Committed.
- Human-only checks added to `docs/HUMAN_TESTS.md` and left unchecked.

## When unsure

Choose the simplest option that satisfies the spec, record it in `docs/adr/NNN-title.md`, and continue. If the spec contradicts reality (a tool or API differs), trust reality and record the difference.
