# Security Review (Stage 1)

**Review date:** 2026-12-25  
**Scope:** Stage 1 offline desktop app against Section 17 of `NEMOTRON_PROMPT.md` and `AGENTS.md`
hard rules.

> All outputs below were collected directly from real commands run in this repository. Items that
> require a live Windows runtime, external tooling not installed locally, or human review are marked
> explicitly as **Unverified / Pending**.

## Summary Table

| Control                            | Status           | Evidence / Notes                                                               |
| ---------------------------------- | ---------------- | ------------------------------------------------------------------------------ |
| Strict CSP (no remote origins)     | Pass (with note) | `connect-src 'none'`; `'unsafe-inline'` present on `style-src`                 |
| Tauri deny-by-default capabilities | Pass (with note) | Only `core:default`, `core:window:default`, `sql:default`, `sql:allow-execute` |
| No shell/http/process plugins      | Pass             | 0 matches in `Cargo.toml`, `capabilities/default.json`, and source             |
| Zero network calls in source       | Pass             | 0 matches for `fetch(`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`            |
| Production bundle `fetch(` check   | Pass (note)      | 1 Vite modulepreload polyfill (`same-origin`); blocked externally by CSP       |
| No secrets / `.env` committed      | Pass             | `.gitignore` excludes `.env`/`.env.*`; only `.env.example` tracked             |
| Test-only injector build guard     | Pass             | Both injector symbols guarded & absent from `dist/assets/*.js`                 |
| No Valorant memory/hooks/overlays  | Pass             | 0 matches for `ReadProcessMemory`, `OpenProcess`, `SetWindowsHookEx`           |
| No forbidden `cm/360` constant     | Pass             | 0 matches in `src/` and docs; test checks `formulas.ts`                        |
| Production npm audit               | Pass             | `pnpm audit --prod`: 0 vulnerabilities                                         |
| Full workspace npm audit           | Dev finding      | 1 high vulnerability in dev-only transitive `parse5` via `@types/jsdom`        |
| Rust dependency audit              | Unverified       | `cargo-audit` / `cargo-deny` not installed on this machine                     |
| Export / delete-all controls       | Implemented      | Present in `SettingsPage.tsx`; human runtime check pending                     |
| Live zero-outbound-network test    | Human / Pending  | Listed unchecked in `docs/HUMAN_TESTS.md`                                      |

## 1. Content Security Policy (CSP)

From `apps/desktop/src-tauri/tauri.conf.json`:

```text
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'
```

- Verified by Rust test `capability_config_sanity` (`apps/desktop/src-tauri/src/migration_test.rs`).
- `connect-src 'none'` blocks outbound fetch/XHR/WebSocket connections at the WebView2 CSP layer.
- **Note (low/informational):** `style-src 'self' 'unsafe-inline'` permits inline style attributes
  used by React/UI components. Script execution remains strictly `'self'`.

## 2. Tauri Capabilities & Plugins

From `apps/desktop/src-tauri/capabilities/default.json` (and resolved
`apps/desktop/src-tauri/gen/schemas/capabilities.json`):

```json
{
  "$schema": "https://schema.tauri.app/capability/2",
  "identifier": "default",
  "description": "Default capabilities for Valo Sens Lab (deny-by-default)",
  "windows": ["main"],
  "permissions": ["core:default", "core:window:default", "sql:default", "sql:allow-execute"]
}
```

- Window scope is restricted to `["main"]`.
- No wildcard permissions (`:*`), no `shell:*`, no `http:*`, no `process:*` plugins in `Cargo.toml`.
- Rust dependencies (`apps/desktop/src-tauri/Cargo.toml`): `tauri 2.13.1`, `tauri-plugin-sql 2.7.0`
  (`sqlite` feature), `serde 1.0.230`, `serde_json 1.0.157`. (`Cargo.lock` contains 441 packages.)
- **Docs alignment (resolved):** `SECURITY.md` was updated to match the actual installed plugins
  and granted permissions (neither `fs` nor `dialog` is installed or granted; Settings export
  currently uses a browser `Blob` + `<a download>` element).
- **Hardening note (medium/informational):** `sql:allow-execute` enables SQL execution from the
  frontend webview through `@tauri-apps/plugin-sql`. Current mitigations: strict CSP (`script-src
'self'`), zero `dangerouslySetInnerHTML`/`.innerHTML`/`eval`/`new Function` calls, parameterized
  queries (`$1`, `$2`), and Valibot schema validation on repository reads/exports.

## 3. Static Source Code Audit

Scanned directories: `packages/core/src`, `packages/engine/src`, `apps/desktop/src`,
`apps/desktop/src-tauri/src`, `apps/desktop/src-tauri/migrations`.

Exact PowerShell check output:

```text
PATTERN: fetch\( (count=0)
PATTERN: XMLHttpRequest (count=0)
PATTERN: WebSocket (count=0)
PATTERN: EventSource (count=0)
PATTERN: sendBeacon (count=0)
PATTERN: 41563\.2 (count=0)
PATTERN: __VALO_TEST_INJECTOR__ (count=2)
  apps\desktop\src\components\arena\arenaTestInjector.ts:40: * body (and the `__VALO_TEST_INJECTOR__` symbol) is tree-shaken out of release
  apps\desktop\src\components\arena\arenaTestInjector.ts:136: (window as unknown as { __VALO_TEST_INJECTOR__?: typeof injector }).__VALO_TEST_INJECTOR__ =
PATTERN: dangerouslySetInnerHTML (count=0)
PATTERN: \.innerHTML (count=0)
PATTERN: eval\( (count=0)
PATTERN: new Function (count=0)
PATTERN: https?:// (count=2)
  apps\desktop\src\components\ui\Button.tsx:38: xmlns="http://www.w3.org/2000/svg"
  apps\desktop\src\styles\index.css:438: background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%239AA1B2' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
PATTERN: ReadProcessMemory (count=0)
PATTERN: OpenProcess (count=0)
PATTERN: SetWindowsHookEx (count=0)
PATTERN: tauri-plugin-shell (count=0)
PATTERN: tauri-plugin-http (count=0)
PATTERN: tauri-plugin-process (count=0)
```

Both `https?://` matches are standard SVG XML namespace URIs (`http://www.w3.org/2000/svg`), not
network URLs.

Pure package boundary check (`packages/core/src`, `packages/engine/src`) for `window.`, `document.`,
`localStorage`, `Date.now(`, `Math.random(`, `@tauri-apps`: **0 matches**.

## 4. Test-Only Injector Build Guard & Production Bundle Check

Both injectors are guarded by `import.meta.env.VITE_ENABLE_TEST_INJECTOR === 'true'`:

- `apps/desktop/src/components/arena/arenaTestInjector.ts` (`__VALO_TEST_INJECTOR__`)
- `apps/desktop/src/components/diagnostics/calibrationTestInjector.ts`
  (`__VALO_CALIBRATION_TEST_INJECTOR__`)

Verified by `apps/desktop/tests/productionBundle.test.ts` and direct scans of
`apps/desktop/dist/assets`.

Initial pre-hardening snapshot (before `sourcemap: mode !== 'production'`):

```text
dist/assets JS files: 13
  __VALO_TEST_INJECTOR__ : 0 matches
  __VALO_CALIBRATION_TEST_INJECTOR__ : 0 matches
  fetch( : 1 matches
  XMLHttpRequest : 0 matches
  WebSocket : 0 matches
dist/assets .map files: 13
```

Final Stage 1 build verification (`apps/desktop/dist/assets`, after `sourcemap: mode !== 'production'`):

- **17 JS files, 2 CSS files, 0 `.map` files**
- `__VALO_TEST_INJECTOR__`: **0** | `__VALO_CALIBRATION_TEST_INJECTOR__`: **0** | forbidden
  `cm/360` constant: **0**
- Network hits: **1** (`index-Dz9F4I5S.js:2`, Vite built-in same-origin modulepreload polyfill:
  `d.credentials="same-origin"...fetch(f.href,d)`).

The single `fetch(` match in the Vite output is Vite's built-in modulepreload polyfill (shown above
from the initial snapshot as well), which only handles same-origin `<link rel="modulepreload">`
assets and is blocked from external origins by `connect-src 'none'`.

**Hardening status (resolved):** `apps/desktop/vite.config.ts` was updated from `sourcemap: true`
to `sourcemap: mode !== 'production'`, and the final Stage 1 `pnpm build` verified **0 `.map`
files** in `apps/desktop/dist/assets`.

## 5. Secrets & Git Hygiene

`git ls-files` filtered for `\.env|secret|credential|pem|key` returned only:

```text
.env.example
apps/desktop/src/components/arena/useArenaKeyboard.ts
```

`.gitignore` excludes `.env`, `.env.*` (except `!.env.example`), `*.db`, `*.db-wal`, and `*.db-shm`.

## 6. Dependency Audits

### `pnpm audit --prod`

```text
No known vulnerabilities found
EXIT=0
```

### `pnpm audit` (includes devDependencies)

```text
┌─────────────────────┬───────────────────────────────────────────────────────────────────┐
│ high                │ parse5: denial of service through incorrect low-surrogate pairing │
├─────────────────────┼───────────────────────────────────────────────────────────────────┤
│ Package             │ parse5                                                            │
├─────────────────────┼───────────────────────────────────────────────────────────────────┤
│ Vulnerable versions │ >=7.0.0 <8.1.1                                                    │
├─────────────────────┼───────────────────────────────────────────────────────────────────┤
│ Patched versions    │ >=8.1.1                                                           │
├─────────────────────┼───────────────────────────────────────────────────────────────────┤
│ Paths               │ apps__desktop>@types/jsdom>parse5                                 │
├─────────────────────┼───────────────────────────────────────────────────────────────────┤
│ More info           │ https://github.com/advisories/GHSA-wp8c-jm64-5g84                 │
└─────────────────────┴───────────────────────────────────────────────────────────────────┘
1 vulnerabilities found
Severity: 1 high
EXIT=1
```

**Assessment:** `parse5` is pulled in transitively by `@types/jsdom` (test/dev dependency only) and
is **not** shipped in the production app (`pnpm audit --prod` reports 0 vulnerabilities). Recommend
updating `@types/jsdom` or adding a `pnpm.overrides` entry to `parse5 >= 8.1.1` when upgrading dev
dependencies.

### Rust Dependency Audit (`cargo audit`)

`cargo-audit` / `cargo-deny` is **not installed** in this environment (`Get-Command cargo-audit`
returned no result; `cargo --list` showed neither `audit` nor `deny`). Rust crate advisories across
the 441 packages in `apps/desktop/src-tauri/Cargo.lock` are therefore **Unverified** in this review
and should be checked in CI or after installing `cargo-audit`.

## 7. Open Items & Human Verification

- [ ] Install and run `cargo audit` against `apps/desktop/src-tauri/Cargo.lock` before public
      release.
- [ ] Resolve the dev-only `parse5` advisory (`GHSA-wp8c-jm64-5g84`) via `@types/jsdom` update or
      override.
- [x] Disable production sourcemaps in `apps/desktop/vite.config.ts` (updated to
      `sourcemap: mode !== 'production'`; final `dist/assets` verified with **0 `.map` files**).
- [x] Align `SECURITY.md` with actual installed plugins (updated: neither `fs` nor `dialog` is
      installed or granted).
- [ ] Complete runtime zero-outbound-network verification (`Resource Monitor`, Wireshark, or
      `netstat -b`) and export/delete verification in [docs/HUMAN_TESTS.md](HUMAN_TESTS.md).
- [ ] Legal review of [docs/privacy.md](privacy.md) and any future Terms of Service before Stage 2.
