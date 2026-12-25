# Architecture

This document describes the Stage 1 architecture of Valo Sens Lab. Binding decisions live in
[ADR 001: Resolved Decisions](adr/001-resolved-decisions.md).

## Workspace Layout

Valo Sens Lab is a `pnpm` monorepo with strict separation between pure logic and the desktop shell:

```text
valo-sens-lab/
├── packages/
│   ├── core/                    # @valo-sens-lab/core — pure TypeScript
│   │   ├── src/
│   │   │   ├── formulas.ts      # eDPI, cm/360, in/360, degPerCount, turn180Cm
│   │   │   ├── math.ts          # Angle wrapping, unit vectors, projection, hit tests
│   │   │   ├── prng.ts          # Seeded mulberry32 PRNG
│   │   │   ├── stats.ts         # Mean, sd, SE, median, MAD, Spearman, CV, robustNormalize
│   │   │   ├── signal.ts        # Speed, onset, submovements, filters, resampling, xcorr lag
│   │   │   ├── calibration.ts   # Calibration math (noise, DPI scale, acceleration, event rate)
│   │   │   ├── protocol.ts      # Williams design, block scheduling, fatigue check
│   │   │   ├── labPlanner.ts    # Preset candidates, LabPlan validation
│   │   │   ├── scoring.ts       # Module scoring, feasibility, edge bias, confidence engine
│   │   │   ├── games/valorant.ts
│   │   │   └── metrics/         # flick, stability, tracking, reaction, consistency
│   │   └── tests/               # Vitest unit & property tests
│   └── engine/                  # @valo-sens-lab/engine — pure TypeScript
│       ├── src/
│       │   ├── sessionEngine.ts # Deterministic session state machine
│       │   ├── sessionHelpers.ts
│       │   ├── labRunner.ts     # Sensitivity Lab block/step/rest state machine
│       │   ├── types.ts
│       │   └── modes/           # 13 aim modes + registry.ts
│       └── tests/               # Scripted-input engine tests
└── apps/
    └── desktop/                 # @valo-sens-lab/desktop — Tauri 2 + React + Vite + Tailwind
        ├── src/
        │   ├── main.tsx         # Bootstraps Tauri SQLite (if in Tauri) and mounts HashRouter
        │   ├── app/             # App.tsx, routes.tsx (lazy-loaded pages)
        │   ├── components/
        │   │   ├── arena/       # Arena loop, HUD, debug overlay, results, test-only injector
        │   │   ├── diagnostics/ # Calibration wizard, diagnostic tests, test-only injector
        │   │   ├── lab/         # Sensitivity Lab runner view, step config, analysis helpers
        │   │   ├── layout/      # Layout, collapsible Sidebar
        │   │   ├── training/    # Mode catalog and previews
        │   │   └── ui/          # Shared accessible UI primitives
        │   ├── data/
        │   │   ├── db.ts        # SqlExecutor interface + TauriSqlExecutor
        │   │   ├── appData.ts   # DataService factory (Tauri SQLite vs localStorage)
        │   │   ├── localStorageDataService.ts
        │   │   ├── schemas.ts   # Valibot schemas for DB rows and export bundles
        │   │   └── repositories/# Per-table repositories (profiles, sessions, sens_runs, etc.)
        │   ├── input/           # pointerLockShell.ts (unadjustedMovement + fallback)
        │   ├── pages/           # Route-level pages
        │   ├── render/          # arenaRenderer.ts (Canvas 2D), targetColors.ts
        │   └── state/           # Zustand stores (useProfileStore, useSettingsStore)
        └── src-tauri/
            ├── Cargo.toml       # tauri, tauri-plugin-sql (sqlite), serde, serde_json
            ├── tauri.conf.json  # Window config, strict CSP, bundle settings
            ├── capabilities/    # default.json (deny-by-default permissions)
            ├── migrations/      # 001_initial.sql (12 tables, FKs, WAL mode, indexes)
            └── src/             # main.rs, lib.rs (migration registration), migration_test.rs
```

## Pure Package Boundaries

`packages/core` and `packages/engine` are **pure** TypeScript packages:

- No DOM APIs (`window`, `document`, `localStorage`).
- No Tauri imports (`@tauri-apps/*`).
- No `Date.now()` or `Math.random()` — callers inject timestamps and seeds (`mulberry32`).
- Deterministic: given identical `(input events, timestamps, seed)`, engines produce identical
  state transitions, target sequences, and scores.
- `@valo-sens-lab/engine` depends only on `@valo-sens-lab/core`. Neither depends on `apps/desktop`.

## Runtime Architecture & Data Flow

```mermaid
flowchart TD
    subgraph Shell["apps/desktop (Tauri 2 + WebView2)"]
        UI["React Pages & Zustand Stores"]
        Input["pointerLockShell.ts (Pointer Lock + unadjustedMovement)"]
        Loop["useArenaLoop.ts (refs, no per-frame React state)"]
        Render["arenaRenderer.ts (Canvas 2D projection, DPR-aware)"]
        Data["DataService (appData.ts) + Valibot schemas"]
        Repos["src/data/repositories/*"]
        LocalLS["localStorageDataService.ts (browser dev only)"]
    end

    subgraph Pure["Pure Packages (no DOM / Tauri / clock / RNG)"]
        Engine["@valo-sens-lab/engine (SessionEngine, 13 modes, labRunner)"]
        Core["@valo-sens-lab/core (formulas, math, stats, signal, metrics, scoring)"]
    end

    subgraph Rust["apps/desktop/src-tauri (Rust)"]
        Tauri["Tauri 2 Host (CSP + deny-by-default capabilities)"]
        SQLite[("SQLite: valo_sens_lab.db (WAL, FKs ON)")]
    end

    Input -->|"dx, dy, button, tMs"| Loop
    Loop -->|"handleInput() inside event handler"| Engine
    Loop -->|"tick(tMs, dt)"| Engine
    Engine --> Core
    Engine -->|"read-only state snapshot"| Render
    UI --> Data
    Loop -->|"session summary & trials"| Data
    Data -->|"in Tauri"| Repos
    Data -->|"in browser dev"| LocalLS
    Repos -->|"TauriSqlExecutor ($1 params)"| Tauri
    Tauri --> SQLite
```

### Key Runtime Guarantees

- **First-person rotating camera**: Mouse counts rotate yaw/pitch using
  `Δangle_deg = counts × 0.07 × sens × countScale`. The crosshair stays fixed at screen center.
- **Event-time orientation**: Orientation updates inside the input event handler, not once per
  frame. Hit tests evaluate orientation at the click timestamp.
- **No per-frame React re-renders**: `useArenaLoop.ts` drives Canvas 2D via refs; React only updates
  for coarse UI state transitions (idle, countdown, running, paused, finished).
- **Canvas 2D projection**: Uses custom yaw/pitch projection and `devicePixelRatio` scaling without
  Three.js. Targets behind the camera are culled.
- **Pointer Lock shell**: Requests `unadjustedMovement: true`; if the platform falls back to
  adjusted movement, it surfaces a visible warning banner. Lock loss or window blur pauses the
  session automatically.

## Persistence Layer

- On desktop launch, `apps/desktop/src/main.tsx` detects `'__TAURI_INTERNALS__' in window`, calls
  `TauriSqlExecutor.load()` for `sqlite:valo_sens_lab.db`, and initializes `createTauriDataService`.
- In browser development (`pnpm dev`), `App.tsx` initializes `createLocalStorageDataService`.
- All SQLite schema changes are numbered migrations in `apps/desktop/src-tauri/migrations/`
  (currently `001_initial.sql`). Released migrations are never edited.
- Connection pragmas enforce `PRAGMA foreign_keys = ON;` and `PRAGMA journal_mode = WAL;`.
- All SQLite access flows through `apps/desktop/src/data/repositories/` using parameterized queries
  (`$1`, `$2`, ...) and Valibot schema validation in `apps/desktop/src/data/schemas.ts`.
- UI stores (`useProfileStore`, `useSettingsStore`) are backed by `DataService`.

## Routing & Lazy Loading

Routes are registered in `apps/desktop/src/app/routes.tsx` with `HashRouter` and `React.lazy`:

| Route              | Page                 | Stage 1 Status                               |
| ------------------ | -------------------- | -------------------------------------------- |
| `/`                | `DashboardPage`      | Active (offline-first)                       |
| `/training`        | `TrainingPage`       | Active (13 modes)                            |
| `/sensitivity-lab` | `SensitivityLabPage` | Active (planner/runner; results in progress) |
| `/diagnostics`     | `DiagnosticsPage`    | Active (calibration + diagnostics)           |
| `/analytics`       | `AnalyticsPage`      | Active (Phase 7 enhancements in progress)    |
| `/coach`           | `CoachPage`          | Active (Phase 7 rules in progress)           |
| `/settings`        | `SettingsPage`       | Active (settings, storage, export/delete)    |
| `/tracker`         | `TrackerPage`        | Static Stage 2 placeholder (zero network)    |

## Stage 1 / Stage 2 / Stage 3 Gating

- **Stage 1 (current)**: Fully offline desktop app — aim trainer, Sensitivity Lab, calibration,
  diagnostics, local analytics, rule-based coach, and daily plan. Zero network permissions or calls.
- **Stage 2 (gated — requires explicit `START STAGE 2` instruction)**: Optional metric registry,
  `MockRiotAdapter` with clearly labeled fictional fixtures, local sync tables, Fastify + PostgreSQL
  backend with mock RSO auth, and website.
- **Stage 3 (gated — requires confirmed Riot approval)**: Real Riot API and RSO integration strictly
  through the backend using host environment variables. Never places secrets in the desktop client.
