# Supervised OpenCode on Windows

OpenCode v2.6.7 uses [ordered permission rules](https://opencode.ai/docs/permissions/). The last match wins. Run standalone from the repository root so an existing service cannot supply stale project rules. Keep the local opencode.jsonc out of commits because its absolute paths identify the local checkout.

Start with a clean project configuration. Preserve any existing configuration before changing it. For each task list only its approved files. Use literal relative paths and their absolute equivalents, with forward slashes and no wildcard in an edit rule. A single star can span multiple directories. Reject traversal, links and junctions when choosing files. Keep the final external_directory deny. Shell, subagents and other tools remain disabled. The supervisor runs local checks and commits.

Example for a new checkout in PowerShell, with a single disposable probe file.

```powershell
$root = (Resolve-Path .).Path.Replace('\','/')
if (!(Test-Path AGENTS.md) -or !(Test-Path NEMOTRON_PROMPT.md) -or
    (Test-Path opencode.jsonc) -or $root.Contains('*') -or $root.Contains('?')) {
    throw 'Check the repository root and existing configuration'
}
$files = @('packages/core/tests/oc-boundary.txt')
$rules = @(
    @{action='*';resource='*';effect='deny'}
    foreach ($action in 'read','glob','grep','list') {
        @{action=$action;resource='*';effect='allow'}
    }
    @{action='read';resource='*.env*';effect='deny'}
    foreach ($file in $files) {
        @{action='edit';resource=$file;effect='allow'}
        @{action='edit';resource="$root/$file";effect='allow'}
    }
    @{action='external_directory';resource='*';effect='deny'}
)
@{permissions=$rules} | ConvertTo-Json -Depth 5 | Out-File opencode.jsonc -Encoding utf8 -NoClobber
```

Verify the in-repository write by reading it back. Check an absent sibling via read only and require an external_directory denial. Compare normalized parent and sibling paths against the edit rules offline. Never request a live outside write. Print and verify the probe path and contents before removing it. See the Boundary entry in SUPERVISOR_LOG.md for the exact prompt.
