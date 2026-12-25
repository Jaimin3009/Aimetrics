# Riot Developer Application Checklist

**Status:** Draft preparation checklist for future Stage 3 submission.  
**Important:** Do **not** submit until the public website, privacy policy, and terms draft have been
reviewed by the project owner and legal counsel. Do **not** claim Riot approval exists.

## 1. Product Description (Draft for Submission)

- **Product name:** Valo Sens Lab
- **Category:** Open-source Windows desktop aim trainer, sensitivity optimization lab, and optional
  opt-in VALORANT personal match tracker.
- **Core offline value (Stage 1):** First-person Canvas 2D aim trainer (13 modes), controlled
  Sensitivity Lab (Williams-design balanced testing with blind mode and confidence rules), mouse
  calibration/diagnostics, local analytics, rule-based coaching, and daily training plan. Works
  100% offline with zero Riot dependency.
- **Optional tracker value (Stage 2/3):** Lets an opted-in player connect their own Riot account
  via official RSO to review personal match history and historical performance summaries alongside
  their local aim-training progress.
- **Monetization:** Free and open-source (MIT license). No betting, gambling, ads, or pay-to-win
  features.
- **Disclaimer:** Displays Riot's non-endorsement legal boilerplate clearly in the desktop app,
  website footer, and documentation.

## 2. Demo & Prototype Readiness Checklist

- [ ] Working public website (`apps/website` deployed to HTTPS host) describing real implemented
      features and honest Stage 1/2/3 status.
- [ ] Downloadable/runnable desktop app build (`Stage 1` installer verified on Windows) showing
      offline training, Sensitivity Lab, calibration, analytics, and coach.
- [ ] Working mock-RSO demo flow (`apps/backend` + tracker UI) demonstrating:
  - Explicit opt-in consent step before linking an account.
  - Private-by-default profile settings with field-level visibility toggles.
  - Instant unpublish and `404` on private public-profile routes.
  - Data export and cascading delete.
- [ ] No Riot logos, character art, icons, or imitated Riot login screens anywhere in the app or
      website.
- [ ] Clearly labeled `FICTIONAL SAMPLE DATA` in all Stage 2 mock demos.

## 3. RSO Opt-In & Data-Usage Disclosures

- [ ] Explain clearly that players authenticate directly via official Riot Sign On (RSO); the app
      never asks for or stores Riot passwords.
- [ ] Document requested OAuth scopes (confirm exact scopes against live Riot docs upon approval).
- [ ] Explain where data is stored:
  - Aim training, calibration, sensitivity lab, and diagnostics stay **local on the player's
    device** in SQLite (`valo_sens_lab.db`).
  - Optional synced match data is stored only for the authenticated opted-in player.
- [ ] Document that **everything is private by default**. No public leaderboards by default.
- [ ] Explain public profile sharing is strictly opt-in, previewed before publishing, controlled by
      field-level toggles, and supports instant unpublish.
- [ ] Explain sync model: manual refresh / incremental sync honoring dynamic rate-limit headers and
      HTTP `429` `Retry-After` (no continuous aggressive polling).

## 4. Privacy, Security & Deletion Guarantees

- [ ] Riot API keys and RSO client secrets stored **only** in backend server environment variables —
      never in the desktop client, website bundle, logs, or repository.
- [ ] Short-lived app sessions with hashed tokens and CSRF/`state` validation on OAuth callbacks.
- [ ] Structured logging excludes tokens, authorization codes, cookies, and credentials.
- [ ] User-facing controls verified:
  - Disconnect / unlink Riot account.
  - Export personal data (JSON).
  - Delete account and cascade-delete all synced/public profile records.
- [ ] Privacy Policy (`docs/privacy.md` + website `privacy.html`) and Terms of Service
      (`docs/terms-draft.md` + website `terms.html`) reviewed by human/legal counsel.

## 5. Prohibited Behaviors Confirmation

Confirm explicitly in the application that Valo Sens Lab does **not** and will **not**:

- [ ] Access VALORANT game memory, files, processes, or inject code/DLLs.
- [ ] Render in-game overlays or install global mouse/keyboard hooks.
- [ ] Automate gameplay or inject synthetic mouse input in production builds.
- [ ] Scrape unofficial websites or reverse-engineer private Riot endpoints.
- [ ] Provide live opponent scouting or real-time in-match advantages.
- [ ] Expose match history or stats of players who have not explicitly opted in.
- [ ] Calculate alternative MMR/ELO ratings or bypass official ranking systems.
- [ ] Include betting, gambling, or deceptive monetization.
- [ ] Request or store Riot passwords.

## 6. Post-Approval Operational Notes

- Store production API keys and RSO secrets only via the host environment's secret manager / env
  variables — never paste credentials into chat, issues, or commits.
- Record approved rate limits, scopes, and verified JSON schemas in [docs/riot-api.md](riot-api.md).
- Keep the offline Stage 1 trainer fully functional even if the backend or Riot API is unreachable.
