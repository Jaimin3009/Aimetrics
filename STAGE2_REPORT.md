# STAGE 2 REPORT — Valo Sens Lab

**Date:** 2026-12-25  
**Scope:** Stage 2 (Mock-only Tracker, Backend, Website, Riot Docs & Legal Drafts — Phases 9–11)

## Status

**STOPPED before Stage 3 (Phase 12) — waiting for human confirmation of official Riot API/RSO
approval.**

Stage 2 is **mock data and mock authentication only**. Zero Riot API keys, RSO client secrets,
real Riot API calls, or unofficial/private endpoints exist anywhere in the repository.

## What Works (Completed Phases)

### Phase 9 — Metric Registry, Mock Adapter, Local Migration & Tracker UI

- **`packages/metric-registry` (`@valo-sens-lab/metric-registry` v0.1.0, zero external deps):**
  Registry entries with `id`, `name`, `description`, `source`, `requiredFields`, `formula`, `unit`,
  `precision`, `validationRules`, `version`, and `availabilityState`; pure calculators (`kdRatio`
  handles `deaths === 0` safely; `headshotPct` returns `UNAVAILABLE` unless both headshot and
  total-hit fields exist, `PARTIAL` on mixed sets); `buildTrackerCoachFacts` with fact/`Suggestion:`
  separation and `[FICTIONAL SAMPLE DATA]` tagging.
- **`packages/riot-adapter` (`@valo-sens-lab/riot-adapter` v0.1.0, zero external deps):**
  `RiotAdapter` interface (7 methods), `MockRiotAdapter` with clearly labeled `FICTIONAL SAMPLE DATA`
  fixtures (`mock-match-003` omits HS fields), `RealRiotAdapter` typed stubs throwing
  `AdapterError('NOT_IMPLEMENTED_UNTIL_APPROVED')`, and manual-only `runManualSync` (dedupe by
  `matchId`, idempotent writes, exponential backoff honoring `Retry-After`, zero polling).
- **Local DB migration & repo:** New `apps/desktop/src-tauri/migrations/002_stage2_tracker.sql`
  (5 tables: `synced_matches`, `match_player_stats`, `cached_content`, `sync_state`,
  `local_metric_snapshots`; FKs, 9 indexes, `UNIQUE` constraints, and `CHECK` constraints separating
  `source = 'mock'`/`is_mock = 1` from `riot_official`/`0`), registered in `lib.rs` and tested in
  `migration_test.rs`, plus `trackerRepo.ts` + `trackerSchemas.ts`.
- **Desktop Tracker UI (`apps/desktop/src/pages/TrackerPage.tsx` + `components/tracker/`):**
  Persistent `SAMPLE / FICTIONAL DATA` banner, manual `Sync Sample Data` / `Clear Tracker Data`,
  registry-driven overview, filterable/sortable/paginated match history, match details with explicit
  `"Unavailable"` states, analytics breakdowns labeling small samples `"Not conclusive"`, honest
  rank gating (`NOT_AUTHORIZED`), and private-by-default public profile preview toggles.

### Phase 10 — Mock-RSO Backend (`apps/backend/`)

- **Fastify 5.12.10 + PostgreSQL (`pg` 8.23.1) + Valibot 1.6.0** (`@types/pg` 8.23.1 devDep;
  recorded in [docs/dependencies.md](docs/dependencies.md)).
- Migration `apps/backend/migrations/001_initial.sql`: 9 tables with `ON DELETE CASCADE`,
  `CHECK (is_mock = TRUE)`, hashed session tokens & OAuth states, and private-by-default
  `public_profiles` (all 9 visibility toggles `false`).
- Endpoints: mock-RSO auth (`/auth/mock-rso/*` with single-use `timingSafeEqual` state/CSRF,
  `HttpOnly`/`SameSite=Lax` cookies), consent (`/consent`), mock link/unlink (`/account/link*`),
  sync jobs (`/sync/jobs`), public profile settings/publish/unpublish + `GET /u/:slug` (server-side
  field filtering, `404` when private), privacy export/delete cascade (`/privacy/*`), `/health`,
  rate limiting, secret-redacted Pino logging, and security headers.
- Self-hosting files: `Dockerfile` (non-root `USER node`), `docker-compose.yml` (Fastify +
  `postgres:17-alpine`, requires `POSTGRES_PASSWORD` via env), `.env.example` (placeholders only).

### Phase 11 — Website, Riot Docs & Legal Drafts

- `docs/riot-api.md` (verified against `developer.riotgames.com`, fetch date `2026-12-25`, dynamic
  rate-limit headers, Stage 3 re-verification gate).
- `docs/riot-application-checklist.md` (product description, demo, RSO opt-in, deletion, prohibited
  behaviors).
- `docs/terms-draft.md` (prominently marked **NEEDS HUMAN/LEGAL REVIEW**).
- `apps/website/` (zero external deps, zero remote fonts/trackers/requests, original dark palette,
  8 HTML pages with **Not affiliated with Riot Games** footer, `styles.css`, `site.js`, `README.md`).

## Real Verification Outputs

| Check                                          | Source | Result                                                                                                                                                                        |
| ---------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm typecheck` (`core`, `engine`, `desktop`) | #64    | **EXIT 0**                                                                                                                                                                    |
| `pnpm test` (all 5 projects)                   | #64    | **EXIT 0** — **59/59 files, 849/849 passed** (`18.31s`)                                                                                                                       |
| `packages/metric-registry` & `riot-adapter`    | #52    | **EXIT 0** — `tsc`, ESLint, Prettier, `vitest` **4/4 files, 20/20 passed**                                                                                                    |
| `apps/backend` typecheck + tests               | #64    | **EXIT 0** — **3/3 files, 12/12 passed** (`2.53s`)                                                                                                                            |
| `navigation.spec.ts` (Playwright)              | #61    | **35/35 passed** (`41.6s`, zero console errors)                                                                                                                               |
| Rust (`apps/desktop/src-tauri`)                | #62    | `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test` (**2/2 passed**): **EXIT 0**                                                                                 |
| `pnpm build` & `apps/desktop/dist/assets`      | #64    | **EXIT 0** (`183 modules`, `747ms`); **17 JS + 2 CSS, 0 `.map`**, **0 injectors**, **0 forbidden constant**, total **728,699 B (711.62 KB)** / gzip **214,492 B (209.46 KB)** |
| `apps/website` & Phase 11 docs                 | #46    | Prettier **EXIT 0**, **0 broken links**, **0 external URLs**, **0 secrets**                                                                                                   |
| `pnpm lint`                                    | #64    | **EXIT 1** in #64 (17 errors in `apps/backend/dist/**` + 2 in `apps/website/site.js`; ESLint config fix in progress via #65)                                                  |

## Unverified / Pending Items

- **Real PostgreSQL container & Docker build:** `apps/backend/Dockerfile` and `docker-compose.yml`
  have not been built or run against a live PostgreSQL instance locally (backend tests used the
  in-memory repository adapter).
- **Full Stage 2 Tracker E2E flows:** Only `navigation.spec.ts` (35/35) was run; dedicated
  end-to-end tests exercising mock sync, filtering, match details, and public profile toggles in
  Chromium remain unrun.
- **`apps/website` live visual/accessibility audit:** Checked statically for links, Prettier, and
  zero remote URLs, not yet visually audited in a browser or screen reader.
- **Legal review:** `docs/terms-draft.md`, `apps/website/terms.html`, and `docs/privacy.md` are
  drafts marked **NEEDS HUMAN/LEGAL REVIEW** before any public launch.
- **Root `pnpm lint` config update:** Pending completion of #65 (`eslint.config.js` ignores for
  `apps/backend/dist/**` and browser globals for `apps/website/**/*.js`).
- **Carried over from Stage 1:** NSIS/WiX Windows installer bundle not built locally, dev-only
  `parse5` advisory (`GHSA-wp8c-jm64-5g84`), `cargo-audit` not installed, versions still `0.0.0`,
  and 29 unchecked items in [docs/HUMAN_TESTS.md](HUMAN_TESTS.md).

## Security & Hard-Rule Confirmation

- **Zero Riot API keys, RSO client secrets, or live Riot HTTP calls** anywhere in `packages/`,
  `apps/desktop/`, `apps/backend/`, `apps/website/`, or `docs/`.
- **Zero forbidden `cm/360` constants** in Stage 2 source or docs.
- **Mock/real isolation enforced** in SQLite (`CHECK` constraints), backend DB (`CHECK (is_mock =
TRUE)`), UI banners (`SAMPLE / FICTIONAL DATA`), and `RealRiotAdapter` (`NOT_IMPLEMENTED_UNTIL_APPROVED`).

---

**STOPPED before Stage 3 (Phase 12) — waiting for human confirmation of official Riot API/RSO
approval.**
