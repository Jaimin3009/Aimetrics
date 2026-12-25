# Performance & Size Report (Stage 1)

**Measurement date:** 2026-12-25  
**Source of measurements:** Final Stage 1 automated verification run (verifier report #32).  
**Scope:** Release frontend bundle and `--no-bundle` Rust release executable. Live-hardware runtime
measurements are **not fabricated** and remain marked **Unverified / Pending** below.

## Summary vs. Section 16 Budgets

| Metric                               | Section 16 Budget       | Measured Value                                             | Status                |
| ------------------------------------ | ----------------------- | ---------------------------------------------------------- | --------------------- |
| NSIS installer size                  | ≤ 30 MB (ideal ≤ 12 MB) | Not built (`makensis`/WiX not installed locally)           | Pending (CI / local)  |
| Release binary (`valo-sens-lab.exe`) | Reported                | **6,675,456 B (6.37 MB)** (`--no-bundle`)                  | Measured              |
| Frontend JS bundle (17 files)        | Reported                | **645,402 B (630.28 KB)** / gzip **195,941 B (191.35 KB)** | Measured              |
| Frontend CSS bundle (2 files)        | Reported                | **45,614 B (44.54 KB)** / gzip **9,395 B (9.17 KB)**       | Measured              |
| Frontend total (17 JS + 2 CSS)       | Reported                | **691,016 B (674.82 KB)** / gzip **205,336 B (200.52 KB)** | Measured              |
| Source maps in `dist/assets`         | Avoid in prod           | **0 `.map` files**                                         | Verified              |
| Startup to window ready              | ≤ 1.5 s                 | **502 ms** (`measure-startup.ps1`, Windows NT 10.0.26300)  | Measured (≤ 1.5 s)    |
| Idle RAM (host process, 3 s settle)  | ≤ 150 MB (full app)     | **31.35 MB** working set / **5.35 MB** private (host only) | Partial (no WebView2) |
| Training p99 frame time              | ≤ 8.3 ms (120 FPS)      | Not measured on target hardware                            | Unverified / Pending  |
| Input handler latency                | ≤ 0.2 ms / event        | Not measured on target hardware                            | Unverified / Pending  |
| GC pauses during session             | None visible            | Not profiled on target hardware                            | Unverified / Pending  |
| Background process / auto-start      | None                    | Not checked on installed build                             | Unverified / Pending  |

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

- `scripts/measure-size.ps1` and `scripts/measure-startup.ps1` are now present and verified on
  Windows PowerShell 5.1 (pure ASCII output).
- Live run output (`2026-12-25`, Windows NT 10.0.26300.0):
  - `powershell -File scripts/measure-size.ps1`: `17 JS, 2 CSS, 0 .map`, total `728,699 B`
    (`711.62 KB`) / gzip `214,492 B` (`209.46 KB`), debug `.exe` `11,275,776 B` (`10.75 MB`),
    release `.exe` `6,675,456 B` (`6.37 MB`), installer `Unavailable`.
  - `powershell -File scripts/measure-startup.ps1 -TimeoutSeconds 15 -SettleSeconds 3`:
    `Window ready: 502 ms (title: 'Valo Sens Lab')`, `Idle RAM (after 3s settle): working set 31.35 MB | private 5.35 MB (note: WebView2 child processes not summed)`.
- Remaining runtime budgets (p99 frame time, input handler latency, GC pauses, full WebView2 RAM
  sum, and process cleanup after exit) require profiling on real hardware and remain tracked
  unchecked in [docs/HUMAN_TESTS.md](HUMAN_TESTS.md).
- Route-level code splitting via `React.lazy` is active in `apps/desktop/src/app/routes.tsx`.
