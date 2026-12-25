# BLOCKERS

## Resolved — 2026-12-24 OpenCode preflight

`opencode run "Reply with the single word: ready"` exited 1 with the default NVIDIA Nemotron Ultra model.

```text
Error: Function '8c5526a6-7ce6-4d65-b5d6-62c72144cf15': Not found for account '[redacted]'
```

The specified 3 Super ID is absent. Switched to the previously approved `nvidia/nvidia/nemotron-3.5-super-vl-120b-a12b`. Explicit and default smoke tests returned `ready`. Reconfirmed with OpenCode v2.6.7 before resuming Phase 5.2.

## Resolved (2026-12-19 22:47 IST)

- **Switched OpenCode model:** `nvidia/nvidia/nemotron-3-ultra-550b-a55b` returned HTTP 400 (`DEGRADED function cannot be invoked`). Human approved switching to `nvidia/nvidia/nemotron-3.5-super-vl-120b-a12b`; smoke test returned `ready`.

<details>
<summary>Previous failure details (ultra-550b degraded)</summary>

- **When:** 2026-12-19 ~21:38 IST (during Phase 2 Task 1 follow-up after commit `d87b98a`)
- **What was tried:** Launched OpenCode follow-up and 2 smoke tests with `nvidia/nvidia/nemotron-3-ultra-550b-a55b` (3 consecutive attempts total).
- **Exact error text (all 3 attempts):**
  ```text
  > build · nvidia/nemotron-3-ultra-550b-a55b

  Error: Bad Request: {"status":400,"title":"Bad Request","detail":"Function id '948fe171-ce7a-4332-8bc0-5e14e90259f9': DEGRADED function cannot be invoked"}
  ```

</details>

---

All Step 1 preflight blockers below were earlier **resolved**.

## Resolved

- **NVIDIA 401 Unauthorized fixed:** `C:\Users\jaimin\.config\opencode\opencode.jsonc` had `"apiKey": "{env:NVIDIA_API_KEY}"` under `provider.nvidia.options`, which overrode the valid NVIDIA credential saved in `C:\Users\jaimin\.local\share\opencode\auth.json` (`opencode auth login -p nvidia`) with an unset `NVIDIA_API_KEY` env var. Removed `"apiKey": "{env:NVIDIA_API_KEY}"` from `opencode.jsonc` and verified both default and `--dangerously-skip-permissions` smoke tests:
  ```text
  > build · nvidia/nemotron-3-ultra-550b-a55b

  ready
  ```
- **`NEMOTRON_PROMPT.md` complete:** Updated `12/19/2026 01:26:59 PM`, `52737` bytes, `788` lines. Contains Sections 0 through 22 (note: Sections 13–22 have backslash-escaped markdown characters like `13\.` and `\[ ]`).
- Binary path set by human: `C:\Users\jaimin\AppData\Local\opencode\opencode-cli.exe` (`1.14.30`).
- Permission flag set by human: `--dangerously-skip-permissions` (instead of `--auto`).
- Model set by human: `nvidia/nvidia/nemotron-3-ultra-550b-a55b`.

## Non-blocking note: untracked `.vs/` folder locks snapshot indexing

During the earlier smoke test, OpenCode logged:
```text
WARN service=snapshot exitCode=128 stderr=error: open(".vs/Valo sense lab/FileContentIndex/3e8cd8df-961b-4cca-a8b2-8117ef534288.vsidx"): Permission denied
fatal: adding files failed
```
A `.gitignore` (ignoring `.vs/`) in Phase 0 will prevent snapshot failures once OpenCode can run.

## Resolved — 2026-12-24 Phase 5.3b supervisor safety stop

OpenCode attempted the following cache deletion during renderer debugging. The path outside the project violates the project boundary. PowerShell rejected the command before deletion.

```text
rm -rf node_modules/.vite /tmp/vitest-* 2>$null
Remove-Item : A parameter cannot be found that matches parameter name 'rf'.
```

The focused valorant-practice body test in arenaRendererPerMode.test.ts also produced this same failure three times before later edits:

```text
AssertionError: expected [ Array(7) ] to have a length of 1 but got 7
```

Stopped the run and its background service. Keep the 11 pending files for inspection. Last verified product commit f2c711c. Human decision required before resuming. Recommend restricting OpenCode shell permissions to reviewed project commands with deletion and outside paths denied. Review renderer hit zones, use Canvas for the results trajectory, verify real samples and rerun all checks before accepting 5.3b. All-mode browser acceptance remains pending.

The user authorized direct Codex completion after the stop. OpenCode stayed off. Commits 5cfeeea and 2926983 replace the incomplete renderer and verify all 13 modes. This resolves the project blocker. The prior OpenCode permission risk remains relevant if that workflow is used again.

## Resolved — Phase 6.1a safety stop, 2026-12-24

The user chose supervised OpenCode. See docs/opencode-windows.md and the Boundary entry in SUPERVISOR_LOG.md for the verified configuration and probe. The following describes the original stop.

The standalone planner session could read the project. Its temporary edit allowlist did not match its proposed project writes. After two blocked test file writes it attempted a permission probe in the user Temp directory outside the project.

```text
Error: Permission denied: edit
Error: Permission denied: external_directory
```

The outside file was absent on verification. Only the isolated coding process was stopped. The service remained available. The temporary configuration was removed. No product files changed. Decide whether to authorize direct Codex implementation for Phase 6 or retain the OpenCode-only workflow with a revised boundary.


## Unresolved — Windows installer (NSIS/WiX) — Stage 1 release gate

**Task:** Phase 8 checklist item "Windows installer build; CI green; release notes draft" (`PROGRESS.md`, unchecked `[ ]`).
**What:** `pnpm tauri build --no-bundle` produced `valo-sens-lab.exe` (6,675,456 B ≈ 6.37 MB), but NSIS/WiX installer bundling can't be built locally — authoring tools absent.
**Human action:** Install NSIS or WiX on this machine, then run `pnpm tauri build` (without `--no-bundle`) to produce the installer `.exe`. Re-check the Phase 8 item once the bundle builds.
**Blocking:** Yes — Stage 1 release item cannot be checked without this toolchain.
