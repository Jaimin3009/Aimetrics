# Valo Sens Lab

An open-source, offline-first Windows desktop application for aim training and sensitivity optimization. Built with Tauri 2, React, TypeScript, Canvas 2D, and SQLite.

## What this is

- A precise FPS-style **aim trainer** with multiple training modes (Gridshot, Microshot, Flick, Tracking, Crosshair Stability, and more).
- A scientifically careful **Sensitivity Lab** that runs controlled experiments to find which mouse sensitivity performs best for you.
- **Mouse diagnostics** including calibration, noise measurement, acceleration checks, and stability tests.
- Local analytics, rule-based coaching, and a daily training plan.
- All data stays on your machine. No account required. No network access in Stage 1.

## What this is NOT (Non-goals)

- Does NOT read Valorant memory, inject code, create overlays, or automate input.
- Does NOT change your Valorant settings automatically.
- Does NOT provide live opponent scouting or real-time gameplay advantages.
- Does NOT include telemetry, ads, or analytics trackers.
- Does NOT use Riot logos, art, or Valorant assets. All art is original and generic.
- Does NOT imply Riot Games endorsement.

## Current Status

**Stage 1 (Offline Core)** — In active development. See [PROGRESS.md](PROGRESS.md) for the current phase and task checklist.

Stage 2 (Tracker with mock data) and Stage 3 (Real Riot integration) are gated and will not start without explicit human instruction and Riot approval.

## Project Layout

```
valo-sens-lab/
├── packages/
│   ├── core/          # Pure TS: math, formulas, stats, signal processing, metrics
│   └── engine/        # Pure TS: session state machines, mode definitions
├── apps/
│   └── desktop/       # Tauri 2 + React + Vite + Tailwind (UI, renderer, input, data)
├── docs/              # Architecture, development, metrics, privacy, security, ADRs
└── scripts/           # Measurement and build scripts
```

See [docs/toolchain.md](docs/toolchain.md) for verified toolchain versions and [PROGRESS.md](PROGRESS.md) for the live task checklist.

## License

MIT License — see [LICENSE](LICENSE). Copyright 2026 Valo Sens Lab contributors.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Security

See [SECURITY.md](SECURITY.md).

## Code of Conduct

See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
