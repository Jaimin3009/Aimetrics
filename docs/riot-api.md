# Riot Games API Notes (Stage 2 Reference)

**Fetch date:** 2026-12-25  
**Status:** Reference notes only. **No Riot API production key or RSO approval exists yet.**
Stage 2 uses mock/fictional data exclusively (`packages/riot-adapter/src/mockAdapter.ts`).

> Before writing any live Stage 3 code inside `RealRiotAdapter`, **re-verify all endpoints, regional
> routing, field schemas, OAuth scopes, rate limits, and policies** against the live official Riot
> Developer Portal documentation.

## Official Documentation Sources

- Developer Portal home & docs: `https://developer.riotgames.com/`
- Developer Portal overview & policies: `https://developer.riotgames.com/policies/general`
- Product registration, API keys & approval docs: `https://developer.riotgames.com/docs/portal`
- VALORANT API & RSO documentation: `https://developer.riotgames.com/docs/valorant`
- API Reference: `https://developer.riotgames.com/apis`

_(Note: Official documentation links verified via web search against `developer.riotgames.com` on
2026-12-25. Exact path/anchor layouts may change before Stage 3 approval.)_

## Key Facts Verified from Official Policies

### 1. No Personal / Development VALORANT Keys

- Personal and basic development API keys do **not** grant access to VALORANT player/match data
  endpoints such as `val-match-v1`.
- Accessing VALORANT match history and player stats requires registering the product and obtaining
  an approved **Production Level API Key** from Riot.
- A concrete working product/prototype is required during production application review.

### 2. Riot Sign On (RSO) & Mandatory Player Opt-In

- RSO uses OAuth 2.0 / OpenID Connect so players authenticate directly with Riot and grant explicit
  consent without sharing passwords with third-party apps.
- Documented authorization endpoint pattern:

  ```text
  https://auth.riotgames.com/authorize?client_id={client_id}&redirect_uri={redirect_uri}&response_type=code&scope=openid+offline_access
  ```

- RSO clients are **exclusive to applications with an approved production application ID**.
- **Mandatory opt-in policy for VALORANT:** Individual player stats and match histories must **not**
  be displayed publicly to others unless that player has explicitly opted in / authorized sharing.
- **Stage 1/2 posture:** Never collect Riot passwords, never imitate Riot's login UI, and never
  place a Riot API key or RSO client secret in the desktop app, website bundle, logs, or repository.
  Secrets live exclusively in backend environment variables once Stage 3 is approved.

### 3. Regional Routing & Shards

- **`account-v1` (global/cross-game account identity, e.g. `/riot/account/v1/accounts/me`):**
  - `americas.api.riotgames.com`
  - `europe.api.riotgames.com`
  - `asia.api.riotgames.com`
- **`val-*` (VALORANT-specific regional shards):**
  - Standard shard identifiers commonly referenced for VALORANT routing: `na`, `eu`, `ap`, `kr`
    (verify the full current shard list — e.g., `latam`, `br`, `esports` — upon approval before
    Stage 3).
- **Documented `val-match-v1` endpoint paths:**
  - `/val/match/v1/matches/{matchId}`
  - `/val/match/v1/matchlists/by-puuid/{puuid}`
  - `/val/match/v1/recent-matches/by-queue/{queue}`

### 4. Dynamic Rate Limits & HTTP 429 Handling

Never hardcode Riot rate limits. Parse response headers dynamically on every response:

| Header                      | Meaning                                                              |
| --------------------------- | -------------------------------------------------------------------- |
| `X-App-Rate-Limit`          | Application-level request ceilings per window (e.g. `20:1, 100:120`) |
| `X-App-Rate-Limit-Count`    | Current application-level request counts matching each window        |
| `X-Method-Rate-Limit`       | Endpoint/method-level request ceilings per window                    |
| `X-Method-Rate-Limit-Count` | Current endpoint/method-level request counts matching each window    |
| `X-Rate-Limit-Type`         | Indicates whether a `429` hit `application` or `method` limits       |
| `Retry-After`               | Seconds to wait after HTTP `429` before issuing any further requests |

Ignoring `Retry-After` or continuing to send requests during a `429` window risks temporary or
permanent key suspension.

### 5. Prohibited Access & Endpoints

- **Zero private/unofficial endpoints:** Only officially documented and approved APIs may be used.
- **No scraping:** Never scrape third-party tracker sites or unofficial APIs.
- **No live scouting:** Do not expose individual opponent histories or real-time match advantages.
- **No game-client interaction:** Never read Valorant memory, inject code, create overlays, hook
  input, or automate gameplay.
- **No alternative MMR/ELO calculators:** Do not attempt to replicate or bypass official ranking
  systems.

## Mandatory Legal Disclaimer

Riot developer policies require displaying an explicit non-endorsement notice in the product
interface:

> Valo Sens Lab isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games
> or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all
> associated properties are trademarks or registered trademarks of Riot Games, Inc.

## Stage 3 Pre-Implementation Gate

Before changing `RealRiotAdapter` from stubs throwing `NOT_IMPLEMENTED_UNTIL_APPROVED`:

1. Confirm written Riot production API approval and RSO client issuance.
2. Re-fetch official documentation to verify exact JSON field schemas (e.g., headshot vs. body hit
   counts, queue IDs, match timestamps, rank/RR availability, and active shard values).
3. Verify exact approved RSO OAuth scopes and token refresh/revocation endpoints.
4. Validate all real API responses against strict schemas before storing or computing metrics.
5. Configure API keys and RSO secrets **only** via backend host environment variables.
