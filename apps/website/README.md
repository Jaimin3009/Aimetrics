# Valo Sens Lab — Static Website (`apps/website`)

Zero-dependency static HTML5, CSS, and vanilla JS companion website for Valo Sens Lab.

## Guarantees

- **Zero external dependencies** (no npm packages required).
- **Zero remote requests** (system font stack, no CDN assets, no trackers, no analytics).
- **Original branding** matching the Stage 1 dark palette (no Riot logos or assets).
- **Honest status labeling**: Stage 1 is offline-first; Stage 2 tracker features are mock-only
  pending official Riot approval; Terms are marked `NEEDS HUMAN/LEGAL REVIEW`.

## Local Preview

Open `index.html` directly in a browser, or serve the folder locally with any static HTTP server:

```powershell
# Example using Python if installed:
python -m http.server 8080 --directory apps/website
```

## Pages

- `index.html` — Home
- `features.html` — Aim trainer, Sensitivity Lab, calibration, analytics, coach, gated tracker
- `download.html` — Stage 1 build instructions & honest installer status
- `docs.html` — Documentation index and sensitivity formulas
- `privacy.html` — Local-first Stage 1 privacy & future opt-in tracker stance
- `terms.html` — Draft Terms of Service (`NEEDS HUMAN/LEGAL REVIEW`)
- `support.html` — Troubleshooting and common questions
- `contact.html` — Security reporting & open-source contribution channels
