# Human Tests Checklist

Items in this file can only be verified by a human with a real mouse, monitor, and Windows environment. The agent must NOT mark these as passed.

---

## Phase 0 — Preflight and scaffold

- [ ] **Clean clone verification**: From a fresh folder, run:

  ```
  git clone <repo-url> valo-sens-lab
  cd valo-sens-lab
  pnpm install --frozen-lockfile
  pnpm test
  pnpm tauri dev
  ```

  Confirm the "Valo Sens Lab" desktop window opens with **zero errors** in the console and displays the text **"Offline-first aim trainer & sensitivity lab"**.

- [ ] **No outbound network**: While launching the app (via `pnpm tauri dev` or the built executable), confirm **no outbound network connections** are made. Use Resource Monitor, Wireshark, or `netstat -b` to verify. The app must remain fully offline in Stage 1.

---

## Phase 1 — Pure core library

- [ ] (No human tests for pure core; all verified by automated unit tests)

---

## Phase 2 — App shell and data

- [ ] **Data persistence**: Restart the app and confirm profile data, settings, and session history persist correctly.

- [ ] **Onboarding flow**: Complete the onboarding wizard (profile setup, optional calibration) and verify it can be skipped. All fields remain editable later.

---

## Phase 3 — Aim engine runtime + Gridshot

- [ ] **Canvas arena renderer + HUD (Phase 3 Item 1)**:
  - Crosshair renders fixed at screen center; `dot` / `cross` / `both` styles, size, and color changes apply correctly.
  - Targets render as filled angular discs; targets behind the camera are not drawn.
  - Changing display DPR (1 / 1.5 / 2) does not move targets or crosshair in angular terms (identical positions in CSS pixels).
  - Horizon/pitch reference lines are subtle, low contrast, and move with camera pitch.
  - HUD shows timer, score, accuracy %, hits/misses during `running`; hidden otherwise.

- [ ] **Pointer lock and Gridshot feel correct**: Enter a Gridshot session. Verify:
  - Pointer lock engages on click (mouse cursor disappears, camera rotates with mouse movement).
  - `unadjustedMovement: true` is active (no OS pointer acceleration curve felt).
  - If unadjusted mode falls back, the banner "OS pointer acceleration may affect measurements" appears.
  - Crosshair stays at screen center; targets appear in a 3×3 grid.
  - Hitting a target spawns a new one in a free cell.
  - Score updates correctly: `max(0, 100·hits − 50·misses)`.
  - Pause on `Esc` / alt-tab / blur works; "Click to resume" overlay appears.
  - Debug overlay (F3) shows input mode, counts/sec, event rate, refresh rate, yaw/pitch, frame time.
  - Session saves to database on finish.

---

## Phase 4 — Calibration and diagnostics

- [ ] **Calibration wizard**: Complete all steps:
  1. Profile check shows correct eDPI and cm/360.
  2. Idle noise test (3 s) reports counts/sec ≈ 0.
  3. Swipe distance test (10 cm, 20 cm × 3 reps) computes measured DPI; if >5% deviation, warning appears and `countScale` correction is offered (not auto-applied).
  4. Acceleration check (slow vs fast 10 cm swipes) warns if mean counts differ >3%.
  5. Event-rate estimate (5 s movement) reports median interval and estimated event rate (labeled as browser estimate).
  6. Results stored in `calibrations` table; `countScale` attached to profile.

- [ ] **Diagnostics page**: Run each diagnostic and verify sensible output:
  - Stability test (reuses Crosshair Stability) produces metrics.
  - Click-response test (reuses Reflex) produces reaction times.
  - Movement smoothness (jerk index) runs without error.
  - Sensor noise and acceleration history display previous calibration results.
  - No medical claims; tremor wording: "movement jitter measured by this test; not a medical assessment."
  - No Windows settings are changed; only guidance text shown.

---

## Phase 5 — All training modes

- [ ] **Each mode launches and feels correct**: For every mode (Gridshot, Microshot, Flick, Precision, Headshot, Reflex, Tracking, Crosshair Stability, Sixshot, Moving target, Close-range flick, Target switching, Valorant-style practice):
  - Mode card in menu shows preview, description, difficulty, duration, personal best, last result.
  - Clicking Start enters the mode, countdown runs, session runs, results screen appears, session saves.
  - Pointer lock, pause/resume, restart, exit all work.
  - HUD shows timer, score, accuracy during run.
  - No placeholder controls; every button does something real.

- [ ] **Crosshair Stability trajectory plot**: After a hold, the trajectory plot renders (target circle, path, start/end markers, deviation color gradient).

- [ ] **Valorant-style practice labeling**: The mode card and in-game UI clearly state: "simulated practice, not an official Valorant mode". No Riot assets used; generic humanoid silhouettes only.

---

## Phase 6 — Sensitivity Lab

- [ ] **Full Quick run**: Complete a Quick preset run (4 candidates, 2 rounds, ~20 min):
  - Blind mode ON by default (candidates shown as "Setting A, B, C…").
  - Same seeds, same target sequences for each candidate in a round.
  - 20-second enforced rest between blocks (skippable after 10 s).
  - Progress persists after every block; can resume next day.
  - Results screen shows recommendation, confidence, plateau range, charts, comparison table, validation plan.
  - Export buttons (JSON/CSV) work.

- [ ] **Confidence labels**: Verify confidence logic:
  - High: gap ≥ 1.5× pooled SE, winner beats runner-up in all but ≤1 round.
  - Medium: gap ≥ 1× pooled SE, wins ≥ 60% of rounds.
  - Low: "No clear winner. These settings performed similarly within the noise of this test" + plateau range shown.
  - Header text: "WE FOUND YOUR BEST-PERFORMING SENSITIVITY." (Medium/High) or "NO CLEAR WINNER YET." (Low).

- [ ] **Feasibility gate**: 180° turn warning appears if `turn180_cm > 0.6 × padWidth`.

- [ ] **Known bias warning**: If best candidate is at range edge, recommendation to extend range and retest appears.

---

## Phase 7 — Analytics, coach, daily plan

- [ ] **Dashboard**: Shows active profile, recent sessions, trends, personal bests, Sensitivity Lab status, calibration status. Honest empty states with "start here" actions.

- [ ] **Coach rules**: Each rule output shows `{ fact, evidence (numbers + sample size), suggestion, severity }`. No trend claims below 3 sessions ("not enough data yet"). No invented causes.

- [ ] **Daily plan**: Generates 15-minute plan adapted to weakest modules over last 7 days. Tracks completion and streak without guilt messaging.

---

## Phase 8 — Hardening and release

- [ ] **Performance**: On a mid-range laptop, release build meets:
  - NSIS installer ≤ 30 MB (ideal ≤ 12 MB).
  - Startup to interactive ≤ 1.5 s.
  - Idle RAM ≤ 150 MB.
  - Training p99 frame time ≤ 8.3 ms (120 FPS capable).
  - Input handler ≤ 0.2 ms per event.
  - No GC pauses visible in frame graph during session.
  - No background process after window closes; no auto-start.

- [ ] **Security**: Capabilities deny-by-default; CSP strict (no remote origins). Export/delete-all in Settings work. Dependency audit clean.

- [ ] **Windows installer**: Build produces a working `.msi` or `.exe` installer. Installed app launches and runs offline.

---

## Phase 6 — Sensitivity Lab (additional verification)

- [ ] **Resume across app restart**: Complete at least 2 blocks of a Quick run, close and relaunch the desktop app, and confirm progress resumes at the exact block/step without losing recorded summaries or breaking blind labels.

- [ ] **Results charts, comparison view, and export files**: After finishing a Quick run, confirm all charts render readable axes/error bars, the two-setting comparison view shows measured differences without inventing causes, the real-game Deathmatch validation plan is visible, and exported JSON/CSV files open cleanly with valid numbers (`cm/360 = 914.4 / (0.07 × eDPI)`).

---

## Phase 7 — Analytics, coach, daily plan (additional verification)

- [ ] **Cold-start and small-sample honesty**: With 0 sessions and again with 1–2 sessions, confirm Analytics charts show honest empty/insufficient-data states and Coach displays no trend claims ("not enough data yet" below 3 sessions).

- [ ] **Daily plan adaptation with real history**: After logging multiple training sessions including a weak module (or selecting "Shaky crosshair" in profile weaknesses), confirm the daily plan shifts minutes toward the weakest area while keeping every block ≥ 1 minute.

---

## Phase 8 — Hardening and release (additional verification)

- [ ] **Export and delete-all round-trip**: In Settings, export all data to `valo-sens-lab-export.json`, verify all expected records are present and valid JSON, trigger **Delete All Data**, confirm confirmation modal works, and verify onboarding resets cleanly with the default profile re-seeded.

- [ ] **Rust dependency audit**: Install `cargo-audit` (or run in CI) against `apps/desktop/src-tauri/Cargo.lock` and record any advisories before public release.

- [ ] **Clean uninstall & no leftover processes**: Uninstall the built Windows installer, confirm no background process remains running in Task Manager, and verify no auto-start entry was created.

---

_End of human tests checklist. The agent records tasks here; the human checks boxes upon verification._
