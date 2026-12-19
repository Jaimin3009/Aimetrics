# Contributing to Valo Sens Lab

Thank you for considering a contribution. This project follows a few simple conventions to keep the codebase consistent and maintainable.

## Getting Started

1. Ensure you have the toolchain installed (see `docs/toolchain.md`).
2. Run `pnpm install` to install dependencies.
3. Run `pnpm tauri dev` to start the development app.

## Development Workflow

- Work in small, focused commits using Conventional Commit messages (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
- Run `pnpm lint`, `pnpm typecheck`, and `pnpm test` before pushing.
- For Rust changes, run `cargo fmt --check`, `cargo clippy -- -D warnings`, and `cargo test` inside `apps/desktop/src-tauri`.
- Keep files under ~400 lines with one responsibility per file.
- Write tests for pure functions and engine logic before or alongside implementation.

## Code Conventions

- TypeScript strict mode. No `any` unless commented with a reason.
- `packages/core` and `packages/engine` are PURE: no DOM, no Tauri, no `Date.now()`, no `Math.random()` (use injected clock and seeded PRNG).
- Angles in degrees, time in milliseconds, distances in centimeters unless the name says otherwise.
- Public numbers shown in the UI must come from real measurements or documented formulas. Missing data shows "Unavailable", never a guess.
- Never fabricate data, scores, benchmarks, or test results.

## Non-Goals (Do Not Build)

- No reading of Valorant memory, injection, overlays, hooks, or automation.
- No network access in Stage 1.
- No credentials in the repo or client.

## Reporting Issues

Use the GitHub issue tracker. Include steps to reproduce, expected vs actual behavior, and relevant logs.

## Security

See [SECURITY.md](SECURITY.md) for the security policy and responsible disclosure.

## License

By contributing, you agree that your contributions will be licensed under the MIT License (see [LICENSE](LICENSE)).
