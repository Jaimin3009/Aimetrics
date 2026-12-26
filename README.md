# Aimetrics

**Train. Measure. Master.**

An open-source, offline-first Windows desktop application for aim training and sensitivity
optimization. Built with Tauri 2, React, TypeScript, Canvas 2D, and SQLite.

## Current Status

**Stage 1 (Offline Core)** — In active development. Phases 0–5 are complete; Phase 6 (Sensitivity
Lab analysis/results UI), Phase 7 (Analytics, Coach, Daily Plan), and Phase 8 (Hardening and
Release) are in progress or pending final verification. See [PROGRESS.md](PROGRESS.md) for the live
checklist and [docs/release-notes-v0.1.0.md](docs/release-notes-v0.1.0.md) for the draft release
summary.

Stage 2 (Valorant tracker with mock data) and Stage 3 (real Riot API integration) are gated and will
not begin without explicit human instruction and Riot approval.

## What This Is

- **First-person Canvas 2D aim trainer** with 13 training modes: Gridshot, Microshot, Flick,
  Precision, Tracking, Headshot, Reflex, Crosshair Stability, Sixshot, Moving Target, Close-range
  Flick, Target Switching, and Valorant-style Practice (simulated shapes, no Riot assets).
- **Sensitivity Lab** using a Williams-design balanced Latin square, blind mode by default, shared
  per-round seeds, enforced rest intervals, robust z-score normalization, feasibility/edge-bias/
  fatigue checks, and confidence-gated recommendations.
- **Mouse diagnostics & calibration** wizard (profile check, idle noise, swipe distance DPI check,
  acceleration check, browser event-rate estimate) plus stability hold, click-response, and movement
  smoothness tests.
- **Local storage** in SQLite (`valo_sens_lab.db` via `tauri-plugin-sql`) inside Tauri, with a
  `localStorage` fallback for browser development.
- **Privacy & control**: zero network access in Stage 1, no telemetry, no account required, and
  full JSON export / delete-all controls in Settings.

## What This Is NOT (Non-goals)

- Does **not** read Valorant memory, inject code, create overlays, hook input, or automate gameplay.
- Does **not** modify Windows or Valorant settings automatically.
- Does **not** provide live opponent scouting or real-time gameplay advantages.
- Does **not** collect telemetry, serve ads, or make outbound network requests in Stage 1.
- Does **not** include Riot logos, art, or Valorant game assets. All visuals are original.
- Does **not** imply Riot Games endorsement or medical diagnosis (jitter tests are measurement tools
  only, not medical assessments).

## Sensitivity Formulas

Only these formulas are used across the app:

- `eDPI = DPI × sens`
- `cm/360 = 914.4 / (0.07 × eDPI)`
- `in/360 = cm/360 / 2.54`

`0.07` degrees per count is the widely used community value for Valorant yaw rotation.

## Prerequisites (Windows)

Verified toolchain versions are recorded in [docs/toolchain.md](docs/toolchain.md):

- Node.js `>= 20.0.0` (verified with `v26.15.1`)
- pnpm (`12.30.1` pinned in `package.json`)
- Rust stable (`stable-x86_64-pc-windows-msvc`, verified with `1.100.1`)
- Visual Studio C++ Build Tools (MSVC)
- Microsoft Edge WebView2 Runtime

## Install, Run, Test, and Build

Run from the repository root in PowerShell:

```powershell
# Install workspace dependencies
pnpm install

# Browser dev server (uses localStorage fallback)
pnpm dev

# Desktop Tauri 2 dev window (uses SQLite)
pnpm tauri dev

# Quality checks
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e

# Frontend production build (apps/desktop/dist)
pnpm build

# Desktop release installer build
pnpm tauri build
```

Rust checks inside `apps/desktop/src-tauri`:

```powershell
cargo fmt --check
cargo clippy -- -D warnings
cargo test
```

See [docs/development.md](docs/development.md) for the full Windows setup guide, testing pyramid,
and ADR workflow.

## Known Limitations (Stage 1)

- **Windows-first target**: Tauri desktop builds and toolchain verification target Windows
  (`x86_64-pc-windows-msvc`). Other platforms are not tested.
- **Browser Pointer Lock input**: Uses WebView2 Pointer Lock with `unadjustedMovement: true` rather
  than native Win32 raw input. If unadjusted movement is unavailable, the UI falls back with a
  visible warning banner.
- **HFOV approximation**: Horizontal FOV defaults to `103°` as an approximation, not official game
  data.
- **WebView2 required**: `windows.webviewInstallMode.type` is set to `"skip"` to stay offline-first,
  so WebView2 must already be installed on the host machine.
- **No Riot integration**: The Valorant Tracker page is a static Stage 2 placeholder making zero
  network calls.
- **Benchmarks pending**: Release installer size, startup time, RAM, and frame-time measurements
  have not yet been recorded in `docs/performance-report.md`.
- **Human verification pending**: Real-mouse feel, pointer lock, calibration swipes, and offline
  network checks are listed unchecked in [docs/HUMAN_TESTS.md](docs/HUMAN_TESTS.md).

## Project Layout

```text
valo-sens-lab/
├── packages/
│   ├── core/          # Pure TS: math, formulas, PRNG, stats, signal processing, metrics, lab scoring
│   └── engine/        # Pure TS: session state machines, 13 aim modes, lab block runner
├── apps/
│   └── desktop/       # Tauri 2 + React + Vite + Tailwind (UI, Canvas 2D renderer, input, data)
│       └── src-tauri/ # Rust shell, SQLite migrations, capabilities, CSP
├── docs/              # Architecture, development, metrics, privacy, security, ADRs, human tests
└── .github/workflows/ # CI pipeline (Windows)
```

## Documentation

- [Architecture](docs/architecture.md) — Workspace boundaries, data flow, Tauri/React/SQLite design
- [Development Guide](docs/development.md) — Setup, commands, testing pyramid, conventions, ADRs
- [Metrics Reference](docs/metrics.md) — Exact formulas for flick, stability, tracking, reaction, consistency
- [Sensitivity Lab Protocol](docs/sensitivity-protocol.md) — Williams design, presets, scoring, confidence rules
- [Privacy](docs/privacy.md) — Stage 1 zero-network guarantee, SQLite schema, export/delete controls
- [Security Review](docs/security-review.md) — CSP, Tauri capabilities, static checks, dependency audits
- [Draft Release Notes v0.1.0](docs/release-notes-v0.1.0.md) — Current Stage 1 draft summary
- [Human Tests Checklist](docs/HUMAN_TESTS.md) — Checks requiring a real mouse, monitor, and Windows host
- [Dependencies](docs/dependencies.md) — Recorded workspace and Rust dependencies
- [Toolchain Versions](docs/toolchain.md) — Verified build toolchain versions
- [ADR 001: Resolved Decisions](docs/adr/001-resolved-decisions.md) — Binding architectural decisions

## License & Governance

- [MIT License](LICENSE) — Copyright 2026 Aimetrics contributors.
- [Contributing](CONTRIBUTING.md)
- [Security Policy](SECURITY.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)
