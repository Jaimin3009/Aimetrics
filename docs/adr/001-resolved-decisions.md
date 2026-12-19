# ADR 001: Resolved Architectural Decisions

**Status:** Accepted
**Date:** 2026-12-19

## Context

This ADR records the resolved decisions from Section 2 of `NEMOTRON_PROMPT.md` that govern the architecture, technology choices, formulas, and constraints for the Valo Sens Lab project. These decisions are binding and override any inference or memory.

## Decisions

| ID  | Decision                                                                                                                                                                                                                                             | Reason                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| D1  | Desktop app: **Tauri 2** (Rust shell) + **React + TypeScript + Vite + Tailwind CSS**. No Electron.                                                                                                                                                   | Small installer, low RAM.                                                                                            |
| D2  | Aim rendering: **Canvas 2D** with our own small camera/projection math. **No Three.js.**                                                                                                                                                             | Footprint and control.                                                                                               |
| D3  | The aim view is a **first-person camera that rotates** (yaw/pitch), like a real FPS. The crosshair is fixed at the screen center. It is NOT a free mouse cursor on a flat screen.                                                                    | Sensitivity only has meaning when mouse counts rotate a camera.                                                      |
| D4  | Input: browser **Pointer Lock** with `unadjustedMovement: true` inside Tauri's WebView2 (Chromium). Rust raw-input is NOT required in Stage 1.                                                                                                       | Simplest reliable path; fall back with a visible warning if unadjusted mode is unavailable.                          |
| D5  | Sensitivity emulation: `Δangle_deg = counts × YAW_DEG_PER_COUNT × candidate_sens × countScale`. Constant `YAW_DEG_PER_COUNT = 0.07` for Valorant (widely used community value; document it as such).                                                 | Physically correct relative comparison.                                                                              |
| D6  | **Correct formulas** (do NOT use any other constant): `eDPI = DPI × sens`; `cm_per_360 = 914.4 / (0.07 × eDPI)`; `inches_per_360 = cm_per_360 / 2.54`.                                                                                               | See test vectors in Section 8.4. (An earlier draft used a different constant, which is WRONG and must never appear.) |
| D7  | Local database: **SQLite** via `tauri-plugin-sql`, accessed only through a TypeScript repository layer (`src/data/repositories/`). Numbered SQL migrations.                                                                                          | Swappable and testable.                                                                                              |
| D8  | State: **Zustand**. Routing: **react-router** (HashRouter). Charts: **hand-written SVG components** (line, bar, scatter with error bars) plus one canvas trajectory plot. Do NOT add Recharts unless the size budget (Section 16) is proven to hold. | Lightweight.                                                                                                         |
| D9  | Stage 1 has **zero network access** (no update check, no fonts from CDN, no telemetry). Bundle any font locally (subset, woff2) or use system fonts.                                                                                                 | Privacy, size.                                                                                                       |
| D10 | Code structure: a **pure core** (no DOM, no Tauri, no `Date.now`) plus a thin shell. All engines are deterministic functions of (input events, time, seed).                                                                                          | Testable without a GUI.                                                                                              |
| D11 | Randomness: seeded PRNG (`mulberry32`). In a Sensitivity Run, every candidate in the same round uses the **same seed**, so target sequences are identical across candidates.                                                                         | Fair comparison.                                                                                                     |
| D12 | Tracker and backend are **Stage 2/3**, gated. Stage 1 must be complete, reviewed and accepted first.                                                                                                                                                 | Riot approval is external and slow.                                                                                  |
| D13 | License: MIT. Repo language: English. Commit style: Conventional Commits.                                                                                                                                                                            | Open-source standard.                                                                                                |

## Consequences

- All implementation must follow these decisions without deviation.
- The cm/360 formula uses the exact constant `914.4 / (0.07 × eDPI)` and must never use any alternative constant.
- Stage 1 development proceeds offline-first with no network capabilities.
- The pure core packages (`packages/core`, `packages/engine`) must not import DOM, Tauri, or use `Date.now()` / `Math.random()`.
- Any future architectural changes that contradict these decisions require a new ADR.
