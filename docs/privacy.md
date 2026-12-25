# Privacy Policy (Stage 1)

**Effective scope:** Valo Sens Lab Stage 1 desktop application (offline core).  
**Status:** Technical privacy documentation; not formal legal counsel. Future Stage 2 public web
services will require a separate legal review before launch.

## Summary

- **Zero network access**: Stage 1 makes no outbound network requests.
- **No telemetry**: No usage analytics, crash reporters, remote fonts, update checks, or tracking.
- **No account required**: All profiles and history stay on your computer.
- **No Riot or Valorant access**: Valo Sens Lab does not read Valorant memory, files, or processes,
  and does not handle Riot credentials.

## Where Data Is Stored

### Desktop App (Tauri 2)

Data is stored locally in a SQLite database file named `valo_sens_lab.db` managed by
`tauri-plugin-sql` (with `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL`). On Windows,
Tauri places plugin SQLite files inside the app's config directory for identifier
`com.valosenslab.desktop` (from `apps/desktop/src-tauri/tauri.conf.json`).

### Browser Development Mode (`pnpm dev`)

When running outside Tauri in a web browser, `apps/desktop/src/data/localStorageDataService.ts`
stores data in browser `localStorage` on `localhost`.

## What Is Stored Locally

The Stage 1 schema (`apps/desktop/src-tauri/migrations/001_initial.sql`) contains 12 tables:

| Table             | Contents                                                                              |
| ----------------- | ------------------------------------------------------------------------------------- |
| `app_settings`    | Key/value UI and runner preferences (crosshair, target color, HFOV, sound, lab state) |
| `profiles`        | Player profile name, game, DPI, sensitivity, count scale, mousepad, playstyle, HFOV   |
| `calibrations`    | Mouse calibration results (idle noise, swipe DPI check, acceleration, event rate)     |
| `sessions`        | Training/lab/diagnostic session metadata (mode, sens, HFOV, input mode, seed, timing) |
| `trials`          | Per-trial outcomes, metric JSON, and optional `Float32Array` trajectory blobs         |
| `session_results` | Session score, accuracy, and summary JSON                                             |
| `sens_runs`       | Sensitivity Lab run configuration, candidates, weights, order, blind label map        |
| `sens_blocks`     | Per-block candidate, round, position, linked session ID, status                       |
| `sens_analysis`   | Composite scores, confidence tier, recommendation, warnings, algorithm version        |
| `personal_bests`  | Best score per `(profile_id, mode, config_hash)`                                      |
| `training_plans`  | Daily plan definitions and completion tracking                                        |
| `diagnostics`     | Saved diagnostic test outputs (stability hold, click response, movement smoothness)   |

`eDPI` is computed at runtime (`DPI × sens`) and is never stored as a column.

## What Is Never Collected or Transmitted

- No personal identifiers, emails, IP addresses, or hardware serial numbers leave your device.
- No Riot IDs, passwords, API keys, or session tokens.
- No keystrokes or mouse movements outside the app window while a test/session is active.
- No telemetry, advertising IDs, or remote analytics events.

## Trajectory Retention

`trials.trajectory_blob` stores optional `[t_rel_ms, yaw, pitch]` trajectory samples. From
Settings → Data Storage, you can view total database and trajectory bytes and click **Clear Cached
Trajectories** to strip trajectory blobs from training sessions (while keeping stability holds).

## User Controls (Export & Delete)

Available on the **Settings** page (`apps/desktop/src/pages/SettingsPage.tsx`):

- **Export All Data (JSON)**: Exports all 12 tables validated against `ExportBundleV1` as
  `valo-sens-lab-export.json` via a local browser download blob. No data leaves your machine.
- **Clear Cached Trajectories**: Deletes cached training trajectory blobs while preserving scores
  and stability-hold trajectories.
- **Delete All Data**: Deletes all rows across all 12 tables in a transaction, re-seeds the default
  owner profile, and resets onboarding.
- **Reset to Defaults**: Restores UI settings to default values.

## Future Stage 2 Note (Opt-In Only)

If Stage 2 (Valorant Tracker) is explicitly started in the future, it will be strictly optional and
independent from the offline trainer:

- All tracker features will remain private by default; any public profile will be opt-in with
  field-level toggles and instant unpublish.
- Stage 2 will use mock data until official Riot API approval exists.
- Real Riot credentials and RSO client secrets will live only on a backend server, never in the
  desktop app.
