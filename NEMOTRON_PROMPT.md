# VALO SENS LAB — MASTER BUILD SPECIFICATION

> Save this file in the repository root as `NEMOTRON\_PROMPT.md`. Also keep `AGENTS.md` in the root.
> You (the coding agent) must treat this document as the single source of truth.
> You are being supervised by a manager agent and a human reviewer. Be honest, be precise, and prove claims with command output.

\---

## 0\. YOUR ROLE AND HOW TO USE THIS DOCUMENT

You are a senior engineer building **VALO SENS LAB**: a lightweight, open-source Windows desktop application that contains:

1. A precise, offline, FPS-style **aim trainer**.
2. A scientifically careful **Sensitivity Lab** that finds which mouse sensitivity performs best for a specific player.
3. **Mouse diagnostics** (calibration, noise, acceleration checks, stability).
4. Local analytics, rule-based coaching and a daily training plan.
5. (Later stages, gated) an optional **Valorant tracker** built only on officially approved Riot APIs, using mock data until Riot approval exists.

How to work with this document:

* This document is long. Do NOT try to hold or build everything at once.
* At the start of every session read `AGENTS.md`, then `PROGRESS.md`, then ONLY the sections of this document relevant to the current task (use `grep -n "^## "` to find headings).
* Work in the phases of Section 20, strictly in order.
* Never skip a phase. Never start a later Stage before the gate of the earlier Stage is passed.
* If this document is ambiguous, choose the simplest option that satisfies the stated rules, record the decision in `docs/adr/NNN-title.md`, and continue.
* If this document contradicts reality (a library API differs, a tool is missing), trust reality, record it in `docs/adr/`, and continue.

\---

## 1\. PRODUCT SUMMARY AND NON-GOALS

### 1.1 The owner's default profile (preload as the first profile; every field editable)

|Field|Value|
|-|-|
|Game|Valorant|
|Mouse DPI|800|
|In-game sensitivity|0.17|
|eDPI|136 (always computed, never typed)|
|Mousepad|Extra Large (about 90 cm wide)|
|Main agent|Phoenix|
|Playstyle|Aggressive, entry-fragging|
|Main problem|Crosshair shakes when holding on enemy heads|
|Secondary problem|Difficulty with close-range flicks|
|Goal|Stable micro-adjustments, accurate flicks, consistent headshots, comfortable control|
|Default candidate sensitivities|0.14, 0.15, 0.16, 0.17, 0.18, 0.19, 0.20, 0.21 (editable)|

### 1.2 Product principles

* Free, open source (MIT), lightweight, fast, private, honest.
* Training and the Sensitivity Lab work **fully offline** and need **no account**.
* No fake data, ever. Every number shown comes from real measured input or a documented formula.
* Clearly labeled limitation: a desktop aim test is a *first filter*. The final sensitivity must be validated in real Valorant (see Section 10.9).

### 1.3 Non-goals (do NOT build)

* No reading of Valorant memory, no injection, no overlays on the game, no automation, no screen reading, no input hooks into other processes, no anything that could resemble a cheat. The app is a standalone training program.
* No automatic changing of Valorant settings.
* No live opponent scouting or real-time gameplay-advantage features.
* No telemetry, ads, or analytics trackers.
* No Riot logos, Riot art, or Valorant assets. All art is original and generic. Never imply Riot endorsement.

\---

## 2\. RESOLVED DECISIONS (these override anything you remember or infer)

|#|Decision|Reason|
|-|-|-|
|D1|Desktop app: **Tauri 2** (Rust shell) + **React + TypeScript + Vite + Tailwind CSS**. No Electron.|Small installer, low RAM.|
|D2|Aim rendering: **Canvas 2D** with our own small camera/projection math. **No Three.js.**|Footprint and control.|
|D3|The aim view is a **first-person camera that rotates** (yaw/pitch), like a real FPS. The crosshair is fixed at the screen center. It is NOT a free mouse cursor on a flat screen.|Sensitivity only has meaning when mouse counts rotate a camera.|
|D4|Input: browser **Pointer Lock** with `unadjustedMovement: true` inside Tauri's WebView2 (Chromium). Rust raw-input is NOT required in Stage 1.|Simplest reliable path; fall back with a visible warning if unadjusted mode is unavailable.|
|D5|Sensitivity emulation: `Δangle\_deg = counts × YAW\_DEG\_PER\_COUNT × candidate\_sens × countScale`. Constant `YAW\_DEG\_PER\_COUNT = 0.07` for Valorant (widely used community value; document it as such).|Physically correct relative comparison.|
|D6|**Correct formulas** (do NOT use any other constant): `eDPI = DPI × sens`; `cm\_per\_360 = 914.4 / (0.07 × eDPI)`; `inches\_per\_360 = cm\_per\_360 / 2.54`.|See test vectors in Section 8.4. (An earlier draft used the constant 41563.2, which is WRONG and must never appear.)|
|D7|Local database: **SQLite** via `tauri-plugin-sql`, accessed only through a TypeScript repository layer (`src/data/repositories/`). Numbered SQL migrations.|Swappable and testable.|
|D8|State: **Zustand**. Routing: **react-router** (HashRouter). Charts: **hand-written SVG components** (line, bar, scatter with error bars) plus one canvas trajectory plot. Do NOT add Recharts unless the size budget (Section 16) is proven to hold.|Lightweight.|
|D9|Stage 1 has **zero network access** (no update check, no fonts from CDN, no telemetry). Bundle any font locally (subset, woff2) or use system fonts.|Privacy, size.|
|D10|Code structure: a **pure core** (no DOM, no Tauri, no Date.now) plus a thin shell. All engines are deterministic functions of (input events, time, seed).|Testable without a GUI.|
|D11|Randomness: seeded PRNG (`mulberry32`). In a Sensitivity Run, every candidate in the same round uses the **same seed**, so target sequences are identical across candidates.|Fair comparison.|
|D12|Tracker and backend are **Stage 2/3**, gated. Stage 1 must be complete, reviewed and accepted first.|Riot approval is external and slow.|
|D13|License: MIT. Repo language: English. Commit style: Conventional Commits.|Open-source standard.|

\---

## 3\. STAGES AND GATES

* **Stage 1 — Offline core (Phases 0–8):** trainer, Sensitivity Lab, diagnostics, analytics, coaching, release build. At the end write `STAGE1\_REPORT.md` and STOP. Wait for the human to say `START STAGE 2`.
* **Stage 2 — Tracker with mock data + backend skeleton (Phases 9–11):** mock Riot adapter, metric registry, tracker UI, private/public profile system, backend with mock authentication, website pages. Real Riot credentials DO NOT exist in this stage. At the end write `STAGE2\_REPORT.md` and STOP.
* **Stage 3 — Real Riot integration (Phase 12):** only after the human confirms Riot approval and provides credentials through environment variables on the hosting side. Never start this on your own.

\---

## 4\. TECHNOLOGY AND VERSION POLICY

* Verify the current stable versions and APIs from official documentation (use web fetch) before using them. Never rely on memory for API signatures, config keys or crate/package names. Check that a package exists (`npm view <pkg> version`, `cargo search <crate> --limit 1`) before adding it.
* Pin exact versions (lockfiles committed). Record versions in `docs/development.md`.
* Add a dependency only if it saves substantial work AND has a good maintenance record. Record every dependency and reason in `docs/dependencies.md`.
* Package manager: **pnpm** (workspace). Rust: stable toolchain, MSVC target on Windows.
* Required quality commands (create these scripts in Phase 0 and keep them green):

  * `pnpm lint` (ESLint + Prettier check)
  * `pnpm typecheck` (tsc --noEmit, strict mode on)
  * `pnpm test` (Vitest, all packages)
  * `pnpm test:e2e` (Playwright, UI logic against the Vite dev server)
  * `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test` (in `src-tauri`)
  * `pnpm tauri build` (release build)

\---

## 5\. REPOSITORY LAYOUT

```
valo-sens-lab/
  AGENTS.md
  NEMOTRON\_PROMPT.md
  PROGRESS.md                 (you create and maintain)
  BLOCKERS.md                 (only if blocked)
  STAGE1\_REPORT.md            (end of Stage 1)
  README.md  LICENSE  CONTRIBUTING.md  SECURITY.md  CODE\_OF\_CONDUCT.md
  package.json  pnpm-workspace.yaml
  packages/
    core/                     (pure TS: math, prng, signal, stats, formulas, scoring, protocol)
      src/ tests/
    engine/                   (pure TS: session state machines + mode definitions, no DOM)
      src/ tests/
  apps/
    desktop/
      src/                    (React UI, canvas renderer, input shell, data layer)
        app/ pages/ components/ state/ render/ input/ data/ styles/
      src-tauri/              (Rust shell, capabilities, SQL migrations)
      tests/                  (Playwright)
  docs/
    architecture.md  development.md  dependencies.md  metrics.md
    sensitivity-protocol.md  privacy.md  security.md  release.md
    performance-report.md  HUMAN\_TESTS.md
    adr/
  scripts/                    (measure-size, measure-startup, etc.)
  .github/workflows/          (CI: lint, typecheck, test, Windows build)
```

Stage 2 adds `apps/backend/`, `packages/metric-registry/`, `packages/riot-adapter/`, `apps/website/`.

Rules: keep each source file under about 400 lines; one responsibility per file; export small, typed functions.

\---

## 6\. ARCHITECTURE PRINCIPLES

1. **Pure core, thin shell.** `packages/core` and `packages/engine` must not import React, DOM types, Tauri, or read the clock. The clock and RNG are injected.
2. **Event-driven input.** The shell converts DOM events into plain objects: `{ type: 'move', t, dx, dy }` and `{ type: 'down', t, button }`. The engine consumes them in order and updates orientation immediately in the event handler, NOT once per animation frame.
3. **Render is read-only.** The renderer reads engine state each animation frame and draws. It never mutates engine state.
4. **No fabricated input in production code paths.** Synthetic input exists only inside tests (scripted trajectories). Production code must never generate mouse movement or results.
5. **React must not re-render per frame.** Use refs and a canvas loop. React updates only for HUD values at most 10 times per second.
6. **Everything measurable is stored with its provenance:** `engine\_version`, `algorithm\_version`, `app\_version`, seed, candidate sensitivity, input mode (unadjusted or adjusted), display refresh rate.
7. **Versioned algorithms.** The analysis algorithm has a version string. Stored results record it, so they can be recomputed later from stored trajectories.

\---

## 7\. AIM ENGINE SPECIFICATION

### 7.1 Coordinate and camera model

* View state: `yawDeg` (right is positive), `pitchDeg` (up is positive, clamped to ±89°).
* Targets live in angular world space: center `(yawDeg, pitchDeg)` and **angular radius** `rDeg`. A target is a disc on the view sphere.
* Crosshair direction = current `(yawDeg, pitchDeg)`.
* **Hit test (exact):** angular distance between crosshair direction and target center, using unit vectors: `d = acos(clamp(dot(a, b), -1, 1))`. Hit if `d <= rDeg` (in degrees). Use the orientation at the shot event, never the last rendered frame.
* Unit vector for `(yaw y, pitch p)`: `\[cos p · sin y, sin p, cos p · cos y]`.
* **Projection for drawing:** horizontal FOV constant `HFOV\_DEG = 103` (configurable; label as an approximation of the game's view, not official data). Focal length `f = (W/2) / tan(HFOV/2)` in canvas pixels. For target vector `t` and camera yaw `Y`, pitch `P`:

  * `x1 = t.x·cosY − t.z·sinY`
  * `z1 = t.x·sinY + t.z·cosY`
  * `y2 = t.y·cosP − z1·sinP`
  * `z2 = t.y·sinP + z1·cosP`
  * if `z2 <= 0` the point is behind the camera: skip it
  * `sx = W/2 + f·x1/z2`, `sy = H/2 − f·y2/z2`
* Draw each target outline by projecting 24 boundary points of the angular circle around the target center (exact, handles distortion near edges). Fill with a solid high-contrast color.
* The crosshair is drawn at the canvas center: a small dot plus optional configurable lines. Crosshair style is cosmetic only.
* Handle `devicePixelRatio`: canvas backing store = CSS size × DPR; never let DPR change angular math (angles are independent of pixels except for drawing).

### 7.2 Input pipeline

1. Pointer Lock is requested **only after an explicit user click** on a Start button, with `{ unadjustedMovement: true }`. If the promise rejects, retry without the option and set `inputMode = 'adjusted'`; show a visible banner: "OS pointer acceleration may affect measurements."
2. On `pointermove`: read `event.getCoalescedEvents()` if available (otherwise use the event itself). For each: `dx = movementX`, `dy = movementY`, `t = event.timeStamp`. Convert to `(Δyaw, Δpitch)`:

   * `Δyaw = dx × YAW\_DEG\_PER\_COUNT × sens × countScale`
   * `Δpitch = −dy × YAW\_DEG\_PER\_COUNT × sens × countScale` (pitch uses the same constant; invert-Y option default off)
   * `countScale` defaults to 1 and is set by the calibration (Section 8).
3. Update orientation immediately; append a sample `(t, yaw, pitch)` to the current trial recorder if recording.
4. On `pointerdown` with `button === 0`: create a shot at `event.timeStamp` with the current orientation.
5. Use `performance.now()`-compatible timestamps only. Never use `Date.now()` for measurements.
6. Detect and handle: pointer lock lost (Esc, alt-tab, blur): immediately **pause**, stop recording, show a "Click to resume" overlay. Paused time and movement during pause are never recorded. Ignore clicks that happen in the first 150 ms after resuming (accidental click guard).
7. Show an optional debug overlay (toggle with F3): input mode, counts per second, event rate, refresh rate, current yaw/pitch, last frame time.
8. Measure the display refresh rate (median rAF interval over 120 frames) and store it with every session.

### 7.3 Timing rules

* A target's **visible time** is the `performance.now()` value of the first animation frame in which it is drawn. Reaction/acquisition times are measured from that instant. Document that this excludes monitor and system display latency, and label times as "browser-measured".
* Target motion (tracking, strafing) is a pure function of `(seed, time since start)`, never of frame count.
* Logic never depends on frame rate. A drop in FPS must not change results; it may only reduce draw smoothness. Show a warning banner and flag the session `lowFps` if p95 frame time exceeds 12 ms.

### 7.4 Session lifecycle (one state machine for every mode)

`idle → countdown(3-2-1) → running ⇄ paused → finished → results`
Also `aborted` when the user exits. Required controls on every mode: Start, Countdown, Pause, Resume, Restart, Exit, timer, live score, accuracy indicator, end-of-session results. Keyboard: `Esc` pause/exit prompt, `R` restart, `Space` start/resume, `F3` debug overlay, `F11` fullscreen.
During running state hide all UI except a minimal HUD (timer, score, accuracy) at the screen edge.

### 7.5 Target size presets (angular radius, degrees)

|Name|rDeg|
|-|-|
|XL|2.00|
|L|1.40|
|M|0.90|
|S|0.55|
|XS|0.35|

Head-sized presets (approximation: head radius 0.12 m; `rDeg = atan(0.12 / distance\_m)` in degrees; label as approximate, not Riot data): 2 m → 3.43°, 5 m → 1.37°, 15 m → 0.46°, 30 m → 0.23°.

### 7.6 Training modes (each must be a real, working, selectable mode)

All spawn positions are computed from the seeded PRNG. Field limits for spawns: yaw within ±80° and pitch within −35° to +35° of the start orientation unless stated. Every mode records, per trial, the full trajectory samples (Section 12.3 describes storage limits).

|Mode|Gameplay rules|Duration / trial count|Score|
|-|-|-|-|
|**Gridshot**|3×3 grid, cell spacing 12°, 3 targets active, radius L. New target appears in a random free cell after each hit.|30 / 60 / 90 s, or custom|`max(0, 100·hits − 50·misses)`|
|**Microshot**|3 active targets radius XS or S inside a 6° cluster around view center; adjustable size.|60 s|same formula|
|**Sixshot**|6 targets radius S, min separation 4°, within a 30° wide field. Round ends when all six are hit; new round spawns.|60 s|rounds completed, mean clear time|
|**Flick**|One target at a time, radius M or S. Distance buckets: short 5–15°, medium 15–35°, long 35–70°. Direction types: horizontal, vertical, diagonal. Spawn relative to the last hit position. Timeout 1.5 s counts as a miss.|40 trials|hit rate, TTK, overshoot/undershoot|
|**Precision**|One stationary target at a time, radius XS or S, random positions, timeout 2.5 s.|40 trials|hit rate, normalized final error|
|**Tracking**|One target moves on a seeded smooth path (changes of direction at random intervals 0.4–1.2 s). Speeds: slow 15°/s, medium 30°/s, fast 55°/s. Radius L (or head-15 m). No clicking needed: on-target means crosshair within radius.|30 s|time-on-target %, error stats|
|**Moving target**|Strafing targets (same speeds) that must be shot by clicking. Includes direction changes.|40 trials|hit rate, TTK, lead error|
|**Headshot**|Head-sized targets at 5 / 15 / 30 m. Exposure windows: easy 1.2 s, medium 0.8 s, hard 0.5 s. Variants: static peek and lateral-moving peek (lateral speed 4 m/s converted to angular speed from distance). Single click per exposure. Includes a multi-target variant (2–3 heads at different distances).|40 exposures|first-shot hit rate, TTK|
|**Reflex**|Wait a seeded random 0.8–3.0 s, then a target appears within 3° of the crosshair. 25% of the time a decoy (different color and shape) appears that must NOT be clicked. Click before appearance = false start (penalty). Reaction under 100 ms is flagged anticipation and excluded from averages.|30 trials|mean/best/worst RT, false clicks|
|**Crosshair Stability**|One stationary head-sized target (5 m, 15 m or 30 m). Hold duration 3 / 5 / 10 / 15 s. The hold timer starts when the crosshair first enters 2× target radius. Optional "hold then shoot" variant: after the hold the player clicks once; record final error. Draw the trajectory afterwards.|6 holds per run|stability metrics (9.2)|
|**Close-range flick**|Large angular targets (head at 2 m, r = 3.43°) placed 30–120° away from the previous target, wrapping the full yaw range.|30 trials|hit rate, TTK, overshoot/undershoot|
|**Target switching**|Two targets visible at once, at least 25° apart; hit both in any order; a new pair spawns.|60 s|switches per second, accuracy|
|**Valorant-style practice**|Original generic humanoid silhouettes (draw with canvas shapes; no Riot assets) appear from cover edges. Head circle and body shape; a head hit is flagged. Difficulty presets: Easy / Medium / Hard / Expert controlling exposure time (1.5/1.0/0.7/0.45 s), distance mix, simultaneous enemies (1/1/2/3) and strafing (off/off/on/on). Includes close and long range. Label clearly: "simulated practice, not an official Valorant mode".|5 min|headshot rate, TTK, accuracy|

Every mode card in the menu shows: preview image (generated by the canvas at runtime or a tiny static SVG), description, difficulty, recommended duration, Start button, personal best, last result. No decorative-only buttons.

\---

## 8\. CALIBRATION AND MOUSE DIAGNOSTICS

### 8.1 Calibration steps (a guided wizard, can be skipped, can be redone)

1. **Profile check:** confirm DPI and sensitivity, show eDPI and cm/360.
2. **Idle noise test (3 s):** user keeps hands off the mouse. Record total counts. Expected 0. Report counts per second.
3. **Swipe distance test:** user places a ruler/mousepad marks and swipes exactly 10 cm (then 20 cm) horizontally, three repetitions each. Compute `measuredDPI = counts / (cm / 2.54)`. If `|measuredDPI − enteredDPI| / enteredDPI > 5%`, show a warning and offer to set `countScale = enteredDPI / measuredDPI`. Never change anything without the user's confirmation.
4. **Acceleration check:** swipe the same 10 cm slowly (about 2 s) and quickly (about 0.2 s), three times each. If mean counts differ by more than 3%, warn: "possible pointer acceleration or smoothing; disable 'Enhance pointer precision' in Windows."
5. **Event-rate estimate:** while the user moves the mouse for 5 s, estimate the median interval between coalesced events and report an "estimated event rate". Label it clearly: a browser estimate, not a hardware polling-rate reading.
6. Store results in `calibrations` and attach `countScale` to the profile.

### 8.2 Diagnostics page

* Stability test (reuse Crosshair Stability), click-response test (reuse Reflex), movement smoothness (jerk index of a slow, steady horizontal tracking pass), sensor noise, acceleration check history, DPI verification history.
* Do not claim to detect hardware information Windows or the browser does not expose. Do not diagnose medical conditions. Wording for tremor: "movement jitter measured by this test; not a medical assessment."
* Do not change any Windows setting. Only show guidance text.

### 8.3 Per-game constants

Create `packages/core/src/games/valorant.ts` exporting `{ id, name, yawDegPerCount: 0.07, defaultHfovDeg: 103, minSens: 0.01, maxSens: 10 }` behind a `GameProfile` interface so other games can be added later without touching the engine.

### 8.4 Formula test vectors (these MUST be unit tests; DPI = 800)

|Sens|eDPI|cm/360|in/360|
|-|-|-|-|
|0.14|112|116.633|45.918|
|0.15|120|108.857|42.857|
|0.16|128|102.054|40.179|
|0.17|136|96.050|37.815|
|0.18|144|90.714|35.714|
|0.19|152|85.940|33.835|
|0.20|160|81.643|32.143|
|0.21|168|77.755|30.612|

Tolerance: ±0.001. Degrees per count at sens 0.17 = 0.0119°. Also test round-trip conversions and input validation (reject DPI ≤ 0, sens ≤ 0, NaN).

\---

## 9\. METRIC DEFINITIONS (exact; implement in `packages/core/src/metrics/`)

All angles in degrees, times in milliseconds. Every metric function is pure and unit-tested with scripted trajectories. Document every formula in `docs/metrics.md`.

### 9.1 Flick / acquisition trial metrics

* **Speed signal:** angular speed `v(t)` in °/s from the sampled trajectory using central differences over a 5-sample window.
* **Onset:** first time after target visibility that `v ≥ 10°/s` for at least 15 ms.
* **Primary submovement:** from onset until the first local minimum after the speed peak where `v < max(10°/s, 0.10 × peakSpeed)`.
* **Along-axis landing error `e\_along`:** signed distance, measured along the direction from the start position to the target center, from the target center to the crosshair at the end of the primary submovement. Positive = past the target.
* **Overshoot:** `e\_along > +rDeg`. **Undershoot:** `e\_along < −rDeg`. Otherwise "on-target landing". Overshoot/undershoot percentages are computed over trials. Magnitude = `|e\_along| / rDeg`.
* **Correction count:** number of additional speed peaks after the primary submovement and before the shot with peak speed ≥ 12°/s.
* **Time to acquire (TTA):** time from visibility to the first sample inside the target. **Time to shot (TTK):** time from visibility to the click.
* **Normalized final error:** `angularDistance(shotOrientation, targetCenter) / rDeg` (0 = center, 1 = edge).
* **First-shot accuracy:** share of trials whose first click hit.
* **Path efficiency:** straight-line start→landing distance divided by traveled path length.

### 9.2 Crosshair stability (hold) metrics

Window: from hold start for the hold duration. Resample the trajectory to a uniform 250 Hz by linear interpolation.

* **Offset vectors** relative to the target center: `(ex, ey)` in degrees.
* **Mean radial deviation** and **RMS radial deviation** `sqrt(mean(ex² + ey²))`.
* **σx, σy** (standard deviation per axis) and **mean offset (bias)**.
* **Path length per second** (°/s).
* **Jitter RMS:** RMS of the position signal after a first-order high-pass filter with cutoff 6 Hz (captures fast, small movement).
* **Drift RMS:** RMS of the position signal after a low-pass at 2 Hz.
* **Unintentional correction count:** number of direction reversals per axis where the amplitude between consecutive extrema is at least `max(0.03°, 2 counts in degrees at the tested sensitivity)`; count only reversals whose peak speed is below 15°/s (small corrections).
* **Time-in-target %:** share of time with radial deviation ≤ rDeg.
* **Stability score (0–100):** `100 / (1 + (RMS / rms50)^2)` where `rms50 = 0.5 × rDeg` of the hold target (documented constant, tunable), combined 70/30 with time-in-target %. Always shown together with the raw values.
* Quantization note: one count equals `0.07 × sens` degrees, so finer sensitivities produce finer position steps. Report the angular step size next to the results.

### 9.3 Tracking metrics

Time-on-target %, mean absolute angular error (MAE), RMSE, **lag** (ms; cross-correlation peak between crosshair and target trajectories over ±300 ms), lost-target events (off-target longer than 150 ms), mean reacquisition time, consistency (CV of per-second on-target %).

### 9.4 Reaction metrics

Mean, best, worst, standard deviation, false clicks, anticipations (<100 ms) excluded and counted separately.

### 9.5 Consistency

Coefficient of variation (σ/μ) of TTK and of normalized final error within a block; and the standard deviation of a candidate's module scores across rounds.

\---

## 10\. SENSITIVITY LAB (the core feature)

### 10.1 What it must answer

"Among my candidate sensitivities, which performs best for ME, how sure are we, and which two should I validate in real Valorant?" Never claim a single perfect value from one short test.

### 10.2 Presets

|Preset|Candidates|Rounds|Approx. time|
|-|-|-|-|
|Quick|4 (current ±1 and ±2 steps selected around the profile value)|2|\~20 min|
|Standard|5|3|\~45 min|
|Full|all configured (default 8)|3|split across several sittings|

The user can add/remove candidates (min 2, max 10, step 0.01). Runs can be paused, resumed on another day, and abandoned. Persist progress after every block.

### 10.3 Block content (identical for every candidate and round, except the candidate sensitivity)

Per block, in this order (all use the round's shared seed):

1. 8-second practice (not recorded; target type = flick).
2. Flick: 20 trials (mix of buckets and directions, size M/S).
3. Micro-adjustment: 20 trials (radius XS/S, cluster within 6°).
4. Stability: 3 holds of 5 s on head-15 m.
5. Tracking: 2 passes of 10 s (medium speed, radius head-15 m scaled to 0.9°).
6. Headshot precision: 20 exposures (mixed distances).
Then a 20-second enforced rest between blocks (skippable only after 10 s). Show elapsed and remaining blocks.

### 10.4 Order and fairness

* Use a **Williams-design balanced Latin square** for the block order of candidates (for odd N use the design plus its reverse). Round r uses sequence row `(r mod rows)`. Unit-test balance: each candidate appears in each position equally often and follows every other candidate equally often.
* **Blind mode ON by default:** candidates are shown as "Setting A, B, C…" with a random mapping stored in the run; sensitivity numbers, eDPI and cm/360 are hidden until the results screen. A toggle can disable blind mode.
* Same seeds, same target sizes, same speeds, same durations for every candidate in the same round.
* Add a fatigue/learning check: compute the trend of the composite score versus block index (Spearman ρ). If `|ρ| > 0.7`, flag "possible practice or fatigue effect" and recommend retesting in a new session.

### 10.5 Scoring and comparison

1. For each module, compute raw trial metrics (Section 9) per block.
2. **Normalize within the run:** for each metric, pool all valid trials of all candidates; compute a robust z-score `(x − median) / (1.4826 × MAD)` (fall back to σ if MAD = 0); convert to a relative score `50 + 15·z` clipped to 0–100 (invert metrics where lower is better).
3. Module score = mean of its relative metric scores:

   * Flick: hit rate, TTK, normalized final error, overshoot and undershoot rates, correction count.
   * Micro-adjustment: hit rate, normalized final error, correction count, TTK.
   * Stability: RMS deviation, jitter RMS, correction count, time-in-target.
   * Tracking: time-on-target, MAE, lag, lost-target events.
   * First-shot precision: first-shot hit rate, normalized final error.
   * Consistency: negative CV measures from 9.5.
4. **Default weights (user-adjustable, saved with the run):** Flick 20, Micro 20, Stability 25, Tracking 15, First-shot 15, Consistency 5.
5. Composite per block = Σ weight × module score. Per candidate: mean over rounds, standard deviation, **standard error** `SE = sd / sqrt(K)`.
6. **Feasibility gate (not a weight):** `turn180\_cm = cm\_per\_360 / 2`. Usable pad width by size: Small 25 cm, Medium 32 cm, Large 45 cm, XL 90 cm, XXL 100 cm. If `turn180\_cm > 0.6 × padWidth`, mark the candidate "may be uncomfortable for a 180° turn on your pad" (warning, not exclusion).
7. **Known bias warning:** lower sensitivities tend to improve stability and precision while hurting flick speed and range. The composite already includes flick and TTK; additionally, if the best candidate is the lowest in the tested range, recommend extending the range downward and re-testing; if it is the highest, extend upward.

### 10.6 Recommendation and confidence

* Winner = highest mean composite. **Plateau range** = all candidates within 1 SE of the winner (shown as "these performed similarly").
* Paired comparison: for each round, did the winner beat each other candidate? Record win counts.
* **Confidence (algorithm v1):**

  * High: rounds ≥ 3, gap to runner-up ≥ 1.5 × pooled SE, and the winner beat the runner-up in all but at most one round.
  * Medium: gap ≥ 1 × pooled SE and wins in at least 60% of rounds.
  * Low: otherwise. If Low: say plainly "No clear winner. These settings performed similarly within the noise of this test" and list the plateau range.
* Always show: sample counts (valid trials per module per candidate), SE, win counts, warnings, algorithm version.
* Explain WHY using measured numbers only, for example which module drove the difference. Never invent causes.
* The user may manually choose a sensitivity regardless of the recommendation. Never write to Valorant.

### 10.7 Results screen

Header "WE FOUND YOUR BEST-PERFORMING SENSITIVITY." only when confidence is Medium or High; otherwise "NO CLEAR WINNER YET." Show: recommended sens, eDPI, cm/360, in/360, plateau range, confidence, sample counts, charts (composite vs sens with SE bars; stability vs sens; flick vs sens; micro vs sens; tracking vs sens), a comparison table (sortable), a two-setting compare view, warnings, the validation plan (10.9), buttons "RETEST MY SENSITIVITY" and "VIEW MY PROGRESS", and "Export results (JSON/CSV)".

### 10.8 Reliability across sessions

Allow combining runs with the same protocol and candidates (user opt-in) to raise sample size. Show a trend if the same candidates were tested on different days.

### 10.9 Real-game validation plan (must appear on results)

Text plan: take the top two candidates (or the plateau edges); play Deathmatch for three sessions each in alternating order; note comfort, stability on head holds, and close-range flicks; keep a short diary in-app (optional notes per session). State clearly that the browser-style test measures mouse control in the app's own arena, not live Valorant performance.

\---

## 11\. ANALYTICS, COACHING AND DAILY PLAN

### 11.1 Dashboard (offline-first)

Active profile (DPI, sens, eDPI, cm/360), recent sessions, stability trend, flick trend, precision trend, recommended next session, Sensitivity Lab status, personal bests, calibration status. Honest empty states with a clear "start here" action. When no tracker is connected (Stage 2) show a neutral connection invitation, never invented matches.

### 11.2 Rule-based coach (no cloud AI in Stage 1)

Each rule outputs `{ fact, evidence (numbers + sample size), suggestion, severity }`. Facts are measured; suggestions are labeled as suggestions. Examples: "Stability RMS improved from X° to Y° over your last 5 sessions (n = 5)." "Your close-range flick score is lower than medium range (X vs Y)." Do not invent causes. Do not claim knowledge of in-game positioning. Minimum sample size before any trend claim: 3 sessions; below that say "not enough data yet".
An optional LLM explanation feature may exist only as a disabled stub with an explicit consent dialog and no network permission in Stage 1.

### 11.3 Daily 15-minute plan

Start from this template: 2 min Gridshot warm-up, 3 min Microshot, 3 min Flick, 3 min Tracking, 2 min Crosshair Stability, 2 min Headshot. Adapt minutes by the user's weakest modules over the last 7 days (move up to 4 minutes from the strongest to the weakest area; never below 1 minute). If the owner's stated main problem is shaky crosshair, add +1 minute of Stability by default. Track completion per day and show a streak without dark patterns (no guilt messaging).

### 11.4 Personal bests

Key = mode + config hash (size, speed, duration, sensitivity). Compare only like with like.

\---

## 12\. DATA MODEL (SQLite; numbered migrations in `apps/desktop/src-tauri/migrations/`)

### 12.1 Rules

Foreign keys ON, WAL mode, integer primary keys, timestamps as ISO-8601 UTC text, JSON columns validated by TypeScript schemas (zod or valibot, pick the smaller). Never edit a released migration; add a new one. All writes that span tables use transactions. Provide export-all (JSON) and delete-all.

### 12.2 Tables (Stage 1)

* `app\_settings(key PK, value\_json)`
* `profiles(id, name, game, dpi, sens, count\_scale, mousepad, aim\_style, agent, playstyle, weaknesses\_json, hfov\_deg, is\_active, created\_at, updated\_at)`
* `calibrations(id, profile\_id FK, kind, result\_json, created\_at)`
* `sessions(id, profile\_id FK, kind\[training|sens\_block|diagnostic], mode, sens\_used, hfov\_deg, input\_mode, refresh\_hz, seed, started\_at, ended\_at, duration\_ms, paused\_ms, low\_fps, engine\_version, app\_version, params\_json)`
* `trials(id, session\_id FK, idx, outcome\[hit|miss|timeout|invalid], metrics\_json, trajectory\_blob NULL)`
* `session\_results(session\_id PK FK, score, accuracy, summary\_json)`
* `sens\_runs(id, profile\_id FK, preset, candidates\_json, blind, rounds, weights\_json, order\_json, label\_map\_json, status, progress\_json, created\_at, completed\_at)`
* `sens\_blocks(id, run\_id FK, candidate\_sens, label, round, position, session\_id FK NULL, status)`
* `sens\_analysis(run\_id PK FK, composite\_json, confidence, recommendation\_json, warnings\_json, algorithm\_version, created\_at)`
* `personal\_bests(profile\_id FK, mode, config\_hash, best\_score, session\_id FK, PRIMARY KEY(profile\_id, mode, config\_hash))`
* `training\_plans(id, profile\_id FK, plan\_date, plan\_json, completed\_json)`
* `diagnostics(id, profile\_id FK, kind, result\_json, created\_at)`
Indexes on every FK and on `(profile\_id, started\_at)`, `(mode, started\_at)`.

### 12.3 Trajectory storage

Store samples as a `Float32Array` blob `\[t\_rel\_ms, yaw, pitch]` per trial. Default policy: keep trajectories for Sensitivity Lab blocks and stability holds, keep for training sessions for 30 days, then prune. Cap total trajectory storage at 200 MB (oldest training trajectories pruned first). Settings page shows database size and a "clear cached data" button.

13\. USER INTERFACE SPECIFICATION

13.1 Layout and navigation



Collapsible left sidebar (icons + labels) and a content area. Stage 1 pages: Dashboard, Aim Training, Sensitivity Lab, Mouse Diagnostics, Analytics, Coach, Settings. Stage 2 adds Valorant Tracker, Match History, Public Profile. First launch opens a short onboarding (profile, then optional calibration), with a Skip button; everything stays editable later.



13.2 Visual identity (original branding; no Riot imitation)



Design tokens as CSS variables (dark by default):



\--bg: #0E0F13, --surface: #16181F, --surface-2: #1E212B, --border: #2A2E3A

\--text: #E8EAF0, --muted: #9AA1B2

\--accent: #8B5CF6 (electric purple, primary), --danger: #EF4444 (red, errors and enemy targets), --ok: #22C55E, --warn: #F59E0B

Radius 10 px, spacing scale 4/8/12/16/24/32, font stack: bundled subset sans (woff2) with a system fallback. Style: clean, restrained, large readable numbers, subtle glow only on primary actions, short transitions (≤ 150 ms), honor prefers-reduced-motion. Targets in the arena use high contrast and an optional colorblind-safe palette. Landing/onboarding hero text: "YOUR PERFECT SENSITIVITY IS WAITING." / "Stop guessing. Start measuring. Discover the sensitivity that matches your aim." Buttons: "START MY AIM ANALYSIS", "VIEW HOW IT WORKS".

13.3 Required behavior

Every button does something real; no placeholder controls. Unfinished features are hidden or show an explicit "Not available yet" state.

Every page has loading, empty and error states.

Keyboard navigable, visible focus rings, labels on inputs, ARIA roles for dialogs, sufficient contrast.

Settings: crosshair style, target colors, HFOV (default 103, with an "approximation" note), invert Y, sound on/off (short synthesized beeps via WebAudio, no asset files), debug overlay, data storage and export/delete, theme.

Fullscreen support for training. Training area uses the full window.

14\. ANALYTICS CHARTS



Hand-written SVG components: LineChart, BarChart, ScatterChart (with error bars), Sparkline; canvas trajectory plot for stability holds (target circle, path, start/end markers, deviation color gradient). All charts have tooltips, axis labels with units, an accessible text alternative and handle empty data. Charts required: daily aim score, accuracy over time, reaction time over time, performance by mode, sensitivity vs composite (with SE), sensitivity vs stability, sensitivity vs flick, sensitivity vs micro, sensitivity vs tracking.



15\. SETTINGS FOR THE OWNER'S PROBLEM (shaky crosshair)



When the profile's weakness list includes "Shaky crosshair" or the aim-stability trend is the weakest area: raise the Stability default weight in the Sensitivity Lab from 25 to 30 (taken from Tracking and Flick, 2.5 each) but only after showing the change and letting the user accept it; add a Stability warm-up to the daily plan; show jitter versus drift separately so the user can tell fast shakiness from slow drift; show the angular step per count for each candidate.



16\. LIGHTWEIGHT BUDGETS (measure on a release build; do not claim until measured)

NSIS installer: hard target ≤ 30 MB, ideal ≤ 12 MB. Installed size reported.

Startup to interactive: target ≤ 1.5 s on a mid-range laptop.

Idle RAM: report; target ≤ 150 MB for the full app.

Training: p99 frame time ≤ 8.3 ms (120 FPS capable), input handler ≤ 0.2 ms per event, no GC pauses visible in the frame graph during a session (avoid per-frame allocation; reuse typed arrays).

No background process after the window closes; no auto-start with Windows.

Lazy-load pages and charts; code-split by route; pagination for history; indexed queries.

Write scripts/measure-size.ps1, scripts/measure-startup.ps1 and record results in docs/performance-report.md with the exact command output and machine description.

17\. SECURITY AND PRIVACY

Tauri capabilities: deny by default; allow only what is used (window, sql, fs only inside the app data dir, dialog for export). Strict Content Security Policy (default-src 'self'; no remote origins in Stage 1). No shell or process plugins.

No telemetry. No outbound network in Stage 1. If an update mechanism is added, it is opt-in and signature-verified (Phase 8 documents it; not enabled by default).

Validate all data read from the database and from imported files with schemas.

Export and delete-everything actions exist in Settings.

Draft docs/privacy.md ("what is stored locally, what is never collected"), SECURITY.md and a terms draft marked "needs human/legal review".

Never log secrets. Never commit .env files; commit .env.example only.

Dependency audit (pnpm audit, cargo audit if available) before release; record results.

18\. TESTING STRATEGY

Unit tests (Vitest) for every pure function: formulas (8.4), projection, hit test, PRNG determinism, Williams design balance, signal processing (speed, onset, submovements, high-pass, resampling), every metric in Section 9 using scripted trajectories with known answers, robust normalization, composite scoring, confidence rules (construct synthetic datasets that must yield High, Medium and Low), daily plan adaptation, personal-best keys.

Engine tests: feed scripted event streams into each mode's state machine and assert the exact scores/outcomes; assert paused time is never recorded; assert identical seeds give identical target sequences across candidates.

Repository tests: run migrations on a temp SQLite database; CRUD; rollback on failure; export/delete.

UI tests (Playwright): navigation, onboarding, profile edit, mode menu, session lifecycle UI using a test-only input injector (never shipped in production builds; guard with a build-time flag and assert in a test that the production bundle does not contain it).

Rust tests: migration registration, capability config sanity.

Human tests: things only a person with a real mouse can verify (pointer lock feel, unadjusted input, calibration swipe, monitor refresh). Write them in docs/HUMAN\_TESTS.md as a checklist with expected results. You may NOT mark these as passed; the human does.

CI (.github/workflows/ci.yml): lint, typecheck, test, and a Windows build on pull requests.



Coverage expectation: core and engine packages ≥ 85% line coverage; report it, do not fake it.



19\. STAGE 2 AND STAGE 3 (read only when the gate is passed)

19.1 Principles

The tracker is optional and online; the trainer stays offline-capable and never depends on the backend.

Use only officially approved Riot APIs and Riot Sign On (RSO). Verify endpoints, regional routing, scopes, rate limits and policy text from Riot's current official developer documentation before writing any adapter code; record findings in docs/riot-api.md with links and fetch dates.

Riot production access and RSO require registering the product with Riot and approval; personal VALORANT API keys are not offered. Therefore Stage 2 uses mock data and mock authentication only, and the UI must label mock data as sample/fictional whenever shown.

NEVER place a Riot API key or RSO client secret in the desktop app, the website bundle, logs, or the repository. Secrets live only in the backend's environment variables.

Do not request Riot passwords. Do not imitate Riot's login. Do not scrape unofficial sites. Do not reverse-engineer private endpoints. No live scouting.

19.2 Stage 2 deliverables

Metric registry (packages/metric-registry): each metric has id, name, description, source (official\_api\_field | locally\_calculated | unavailable), required fields, formula, unit, precision, validation rules, version, availability state (AVAILABLE | DERIVED | PARTIAL | UNAVAILABLE | NOT\_AUTHORIZED | NOT\_YET\_SYNCED). The UI reads only from this registry. Every derived metric has unit tests, including division by zero (K/D = kills / deaths, win rate = wins / completed matches × 100; headshot % only if the real headshot and hit fields exist).

Riot adapter interface (packages/riot-adapter): getVerifiedAccount, getMatchList, getMatchDetails, getRecentMatches, getContent, getLeaderboard, getPlatformStatus, with a MockRiotAdapter that returns clearly fictional fixtures (tests/fixtures/ marked FICTIONAL) and a RealRiotAdapter that exists only as typed stubs throwing NOT\_IMPLEMENTED\_UNTIL\_APPROVED.

Tracker UI: Player Overview, Match History (sort, filter, date range, pagination), Match Details (show only fields the data contains; explicit "unavailable" states), Performance Analytics (K/D, win rate, per-match averages, agent and map breakdowns with sample sizes; small samples labeled not conclusive), Rank page (only when data exists), Content/Status. Label every metric by source.

Local DB additions (new migration): synced\_matches, match\_player\_stats, cached\_content, sync\_state, local\_metric\_snapshots.

Sync engine design: initial and incremental sync, dedupe by match id, idempotent writes, retries with exponential backoff, honor 429 and rate-limit headers, no continuous polling, manual refresh, clear states (Connected, Syncing, Up to date, Rate limited, Auth expired, Disconnected, Unavailable). Works against the mock adapter.

Backend (apps/backend, TypeScript + Fastify + PostgreSQL): mock-RSO auth flow with state validation and CSRF protection, short-lived app sessions, consent records, Riot account link table, sync jobs, public-profile settings with field-level visibility enforced on the server, deletion and export endpoints, audit events, structured logging, rate limiting, migrations, integration tests. Deployable via Docker for the human to host later. The agent must NOT purchase hosting, create cloud accounts or deploy.

Privacy model: everything private by default; public profile is opt-in, previewed before publishing, field-level toggles, instant unpublish, delete profile, export data, disconnect Riot account. No public leaderboards by default. Training data stays local unless explicitly shared.

Website (apps/website): Home, Features, Download, Documentation, Privacy Policy, Terms, Support, Contact; honest description of the real product and data flows; "not affiliated with Riot Games". Prepare docs/riot-application-checklist.md for the human (product description, demo checklist, data usage). Never claim approval that does not exist.

Coach additions: tracker-based facts (recent form, agent and map sample sizes) with the same fact/suggestion separation; no invented causes.

19.3 Stage 3 (Phase 12)



Only after the human states that Riot approval exists. Implement RealRiotAdapter strictly from current official docs; validate real responses against schemas; handle regions; verify metric formulas against real fields; run a policy checklist; secrets only via backend environment variables. Never ask the human to paste secrets into chat; ask them to set environment variables on the host.



20\. PHASES (copy this checklist into PROGRESS.md in Phase 0; tick items only when verified)

Stage 1



Phase 0 — Preflight and scaffold



\[ ] Verify toolchain: Node LTS, pnpm, Rust stable (MSVC), Microsoft C++ Build Tools, WebView2 runtime. Record versions. If something is missing, write exactly what the human must install into BLOCKERS.md and stop.

\[ ] git init, .gitignore, MIT license, README skeleton, CONTRIBUTING, SECURITY, CODE\_OF\_CONDUCT.

\[ ] pnpm workspace with packages/core, packages/engine, apps/desktop (Tauri 2 + React + TS + Vite + Tailwind from the official template, verified in docs).

\[ ] ESLint, Prettier, strict TypeScript, Vitest, Playwright, CI file, all scripts from Section 4 run green.

\[ ] docs/adr/001-resolved-decisions.md mirroring Section 2.

\[ ] PROGRESS.md created with this checklist. Acceptance: a clean clone runs pnpm install \&\& pnpm test \&\& pnpm tauri dev and shows a window.



Phase 1 — Pure core library



\[ ] Formulas with all vectors from 8.4 (green tests).

\[ ] Vector/angle math, projection, hit test, PRNG, stats (mean, sd, SE, median, MAD, Spearman, CV), robust normalization.

\[ ] Signal processing: speed, onset, submovements, high/low-pass, resample, cross-correlation lag.

\[ ] Metrics from Section 9 with scripted-trajectory tests (include cases: perfect landing, overshoot, undershoot, multi-correction, steady hold, jittery hold, drifting hold).

\[ ] Williams design with balance tests; scoring and confidence engine with synthetic High/Medium/Low datasets. Acceptance: pnpm test green; coverage ≥ 85% on packages/core.



Phase 2 — App shell and data



\[ ] Layout, sidebar, routes, design tokens, base components, settings page.

\[ ] SQLite with migrations, repositories, profile CRUD, preloaded owner profile, export/delete.

\[ ] Onboarding with skip; dashboard with honest empty states. Acceptance: restart the app and data persists; repository tests green; e2e navigation test green.



Phase 3 — Aim engine runtime + Gridshot



\[ ] Canvas renderer with projection, DPR handling, crosshair, HUD.

\[ ] Pointer-lock input shell with unadjusted-movement and fallback banner; pause on lock loss/blur.

\[ ] Session state machine, countdown, pause/resume/restart/exit, results screen, session save.

\[ ] Gridshot fully working; debug overlay (F3). Acceptance: engine tests with scripted input produce exact expected scores; the human checklist item "pointer lock and gridshot feel correct" is written in HUMAN\_TESTS.md.



Phase 4 — Calibration and diagnostics



\[ ] Wizard (8.1) and Diagnostics page (8.2); countScale applied to input; history saved. Acceptance: unit tests for calibration math; HUMAN\_TESTS entries added.



Phase 5 — All training modes



\[ ] Batch A: Microshot, Flick, Precision, Headshot, Reflex, Tracking, Crosshair Stability (with trajectory plot).

\[ ] Batch B: Sixshot, Moving target, Close-range flick, Target switching, Valorant-style practice.

\[ ] Mode menu with cards (preview, description, difficulty, duration, personal best, last result). Acceptance: each mode has an engine test with scripted input; every mode launches from the menu and saves results.



Phase 6 — Sensitivity Lab



\[ ] Run planner (presets, candidate editor, blind mode, weights), block runner, rest screens, resume/abandon.

\[ ] Analysis (Section 10.5–10.6), results page, charts, comparison view, validation plan, export. Acceptance: an end-to-end test using the test-only input injector completes a Quick run and produces a recommendation; the confidence-rule tests pass.



Phase 7 — Analytics, coach, daily plan



\[ ] Analytics pages and charts (Section 14), personal bests, rule-based coach (11.2), daily plan (11.3) with adaptation tests. Acceptance: coach and plan produce sensible output on synthetic histories; no trend claims below 3 sessions.



Phase 8 — Hardening and release



\[ ] Performance measurements and docs/performance-report.md; fix regressions against Section 16.

\[ ] Security review against Section 17; dependency audit.

\[ ] Docs: README (install, use, limitations), architecture, development, metrics, sensitivity protocol, privacy.

\[ ] Windows installer build; CI green; release notes draft.

\[ ] docs/HUMAN\_TESTS.md complete.

\[ ] Write STAGE1\_REPORT.md: what works (with command evidence), what is untested, known limitations, measured sizes, open risks. STOP and wait for START STAGE 2.

Stage 2 (only after the human says START STAGE 2)



Phase 9 — metric registry, mock adapter, tracker UI, local DB migration, sync engine against mocks. Phase 10 — backend with mock auth, consent, privacy enforcement, public profile endpoints, tests. Phase 11 — website, legal drafts, Riot application checklist, STAGE2\_REPORT.md. STOP.



Stage 3 (only after the human confirms Riot approval)



Phase 12 — real adapter and RSO per Section 19.3.



21\. NON-NEGOTIABLE RULES

Do not fabricate data, scores, Riot responses, test results, benchmark numbers or "it works" claims. Show real command output.

Do not ship fake input in production builds.

Do not use the cm/360 constant 41563.2 anywhere. Use Section 8.4.

Do not touch Valorant, its memory, files or process in any way.

Do not put credentials anywhere in the repository or client.

Do not make the trainer or the Sensitivity Lab depend on the network or on a Riot account.

Do not add a dependency without recording it in docs/dependencies.md.

Do not mark a task done unless tests/commands prove it. Human-only checks stay unchecked until the human confirms.

Do not skip phases or begin a gated Stage early.

Do not run destructive commands outside the repository folder. Never use rm -rf on a path you have not printed and verified. Do not modify global system settings. Do not install global software without recording it.

Do not spend more than 3 attempts on the same failing step. Write the problem, what you tried and the error text to BLOCKERS.md, then move to the next independent task.

Keep sessions small: finish one task, commit, update PROGRESS.md, and continue.

22\. REPORTING FORMAT (after every task, append to PROGRESS.md)

\### <date/time> — <task id and name>

Changed: <files>

Commands run: <exact commands>

Results: <pass/fail counts, key output lines>

Decisions: <ADR links if any>

Next: <next unchecked task>

Open issues: <list or "none">



When a phase is finished, summarize: completed items, unverified items, human actions required. Be honest when something is partial.



Begin now with Phase 0.

