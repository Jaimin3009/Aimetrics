# Performance & Size Report (Stage 1)

**Measurement date:** 2026-12-25  
**Source of measurements:** Final Stage 1 automated verification run (verifier report #32).  
**Scope:** Release frontend bundle and `--no-bundle` Rust release executable. Live-hardware runtime
measurements are **not fabricated** and remain marked **Unverified / Pending** below.

## Summary vs. Section 16 Budgets

| Metric                               | Section 16 Budget       | Measured Value                                             | Status               |
| ------------------------------------ | ----------------------- | ---------------------------------------------------------- | -------------------- |
| NSIS installer size                  | ≤ 30 MB (ideal ≤ 12 MB) | Not built (`makensis`/WiX not installed locally)           | Pending (CI / local) |
| Release binary (`valo-sens-lab.exe`) | Reported                | **6,675,456 B (6.37 MB)** (`--no-bundle`)                  | Measured             |
| Frontend JS bundle (17 files)        | Reported                | **645,402 B (630.28 KB)** / gzip **195,941 B (191.35 KB)** | Measured             |
| Frontend CSS bundle (2 files)        | Reported                | **45,614 B (44.54 KB)** / gzip **9,395 B (9.17 KB)**       | Measured             |
| Frontend total (17 JS + 2 CSS)       | Reported                | **691,016 B (674.82 KB)** / gzip **205,336 B (200.52 KB)** | Measured             |
| Source maps in `dist/assets`         | Avoid in prod           | **0 `.map` files**                                         | Verified             |
| Startup to interactive               | ≤ 1.5 s                 | Not measured on target hardware                            | Unverified / Pending |
| Idle RAM (full app)                  | ≤ 150 MB                | Not measured on target hardware                            | Unverified / Pending |
| Training p99 frame time              | ≤ 8.3 ms (120 FPS)      | Not measured on target hardware                            | Unverified / Pending |
| Input handler latency                | ≤ 0.2 ms / event        | Not measured on target hardware                            | Unverified / Pending |
| GC pauses during session             | None visible            | Not profiled on target hardware                            | Unverified / Pending |
| Background process / auto-start      | None                    | Not checked on installed build                             | Unverified / Pending |

## Build Outputs (Exact Measured Data)

### Frontend Production Build (`pnpm build`)

- Result: **EXIT 0** (`164 modules`, `1.08s`)
- Directory: `apps/desktop/dist/assets`
- Files: **17 JS files**, **2 CSS files**, **0 `.map` files**
- Sizes:
  - JS: `645,402 B` (`630.28 KB`), gzip `195,941 B` (`191.35 KB`)
  - CSS: `45,614 B` (`44.54 KB`), gzip `9,395 B` (`9.17 KB`)
  - Total: `691,016 B` (`674.82 KB`), gzip `205,336 B` (`200.52 KB`)
- Test-only injector check: `__VALO_TEST_INJECTOR__`: 0, `__VALO_CALIBRATION_TEST_INJECTOR__`: 0.

### Tauri Release Executable (`pnpm tauri build --no-bundle`)

- Result: **EXIT 0** (`4m 33s`)
- Binary: `apps/desktop/src-tauri/target/release/valo-sens-lab.exe`
- Size: **`6,675,456` bytes (`6.37 MB`)**
- Release profile (`apps/desktop/src-tauri/Cargo.toml`): `strip = true`, `lto = true`,
  `codegen-units = 1`, `panic = "abort"`.
- Installer note: `makensis.exe`, `candle.exe`, `light.exe`, and `wix.exe` were not present on this
  machine, and `%LOCALAPPDATA%\tauri` was absent, so no `.exe`/`.msi` installer bundle was built
  locally.

## Notes on Tooling & Remaining Checks

- `scripts/measure-size.ps1` and `scripts/measure-startup.ps1` mentioned in Section 16 have not been
  created yet.
- Runtime budgets (cold startup, idle RAM, p99 frame time, input handler latency, GC pauses, and
  process cleanup after exit) require measurement on a real mid-range Windows laptop and are tracked
  unchecked in [docs/HUMAN_TESTS.md](HUMAN_TESTS.md).
- Route-level code splitting via `React.lazy` is active in `apps/desktop/src/app/routes.tsx`.
