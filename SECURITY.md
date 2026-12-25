# Security Policy

## Local-First Security and Privacy Stance

Valo Sens Lab is designed as a **local-first, offline-capable** application. In Stage 1:

- **Zero network access**: The application makes no outbound network requests. No telemetry, no update checks, no font downloads, no analytics.
- **All data stays on your machine**: Profiles, calibration data, session results, sensitivity lab runs, and analytics are stored locally in an SQLite database within your app data directory.
- **No credentials in the client**: The desktop application never handles API keys, tokens, or secrets. `.env` files are gitignored; only `.env.example` is committed.
- **Export and delete**: You can export all your data (JSON) or delete everything from the Settings page at any time.

## Tauri Capabilities

Capabilities are deny-by-default and scoped to the `main` window only (`apps/desktop/src-tauri/capabilities/default.json`). Only the following permissions are granted:

- `core:default` and `core:window:default` (window management)
- `sql:default` and `sql:allow-execute` (SQLite via `tauri-plugin-sql`, WAL mode, foreign keys ON)

No `shell`, `http`, `process`, `fs`, or `dialog` Tauri plugins are installed or granted in Stage 1. Data export in Settings currently uses a local browser `Blob` download (`<a download>`).

Content Security Policy (`apps/desktop/src-tauri/tauri.conf.json`):

```text
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'
```

There are no remote origins in Stage 1. See [docs/security-review.md](docs/security-review.md) for the current audit snapshot.

## Dependency Audit

Dependencies are audited before release using `pnpm audit` and `cargo audit` (when available). Results are recorded in the release notes.

## Responsible Disclosure

If you discover a security vulnerability, please report it by opening a GitHub Security Advisory (private vulnerability report) or by emailing the maintainers through the GitHub repository's security contact mechanism.

Do not open a public issue for security vulnerabilities.

We will acknowledge receipt within 72 hours, assess the impact, and coordinate a fix and disclosure timeline.

## Scope

This policy covers the Valo Sens Lab desktop application (Stage 1). Stage 2 (backend, website) will have its own security documentation when that stage begins.

## Non-Goals

- The application does not and will not read game memory, inject code, or interact with other processes.
- No Riot API keys or RSO secrets will ever be placed in the desktop app or repository.
