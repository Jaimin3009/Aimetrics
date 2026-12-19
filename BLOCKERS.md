  # BLOCKERS

All Step 1 preflight blockers are now **resolved**. Phase 0 can start.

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
