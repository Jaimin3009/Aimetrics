# Publishing Updates & Configuring Auth (Aimetrics)

## 1. Environment Variables (`apps/desktop/.env`)

Copy `.env.example` to `apps/desktop/.env` (never commit `.env`!):

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY

VITE_GITHUB_OWNER=your-github-username
VITE_GITHUB_REPO=aimetrics
VITE_APP_VERSION=0.1.0
```

- **Supabase Auth:** Only use the public `anon` key (never `service_role`). Leave blank for 100% offline Guest mode.
- **GitHub Updater:** Leave blank to disable automatic update checks.

## 2. How to Publish a New Release on GitHub Releases

1. Bump the version in:
   - `apps/desktop/package.json`
   - `apps/desktop/src-tauri/tauri.conf.json`
   - `apps/desktop/src-tauri/Cargo.toml`
   - `apps/desktop/.env` (`VITE_APP_VERSION`)
2. Build the release executable or installer:
   ```powershell
   pnpm tauri build
   # or, if NSIS/WiX is not installed:
   pnpm tauri build --no-bundle
   ```
3. On GitHub, open **Releases → Draft a new release**.
4. Create a semantic tag such as **`v0.2.0`** (must be higher than the user's current version).
5. Write your patch notes in the **Release description** (the updater renders them verbatim inside the modal).
   - **Force-update option:** Include `[CRITICAL]` anywhere in the release tag or description to hide **Remind Me Later**.
6. Attach the built Windows installer (e.g. `Aimetrics_0.2.0_x64-setup.exe` or `.msi`, or `valo-sens-lab.exe`).
7. Click **Publish release**.

Existing installations will detect the new release automatically 3 seconds after launch (never during an active aim drill) or when the user clicks **Check for Updates** in Settings.

## 3. Optional Native Signed Auto-Install (`tauri-plugin-updater`)

The built-in updater uses the GitHub Releases API directly with zero extra Rust/npm dependencies and saves the downloaded installer for the user to run.

If you later want silent signature-verified in-place replacement + relaunch via `tauri-plugin-updater`:
1. Generate a signing keypair locally with `pnpm tauri signer generate -w ~/.tauri/aimetrics.key`.
2. Add `@tauri-apps/plugin-updater` + `tauri-plugin-updater` + `@tauri-apps/plugin-process` + `tauri-plugin-process`, place the **public** key in `tauri.conf.json → plugins.updater.pubkey`, and store the private key only in GitHub Actions secrets.
