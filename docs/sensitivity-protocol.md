# Sensitivity Lab Protocol

This document describes the experimental protocol implemented across
`packages/core/src/formulas.ts`, `packages/core/src/protocol.ts`,
`packages/core/src/labPlanner.ts`, `packages/core/src/scoring.ts`, and
`packages/engine/src/labRunner.ts`.

## Goal

Answer: _"Among my candidate sensitivities, which performs best for me, how confident are we, and
which two settings should I validate in real Valorant?"_

A single short test never claims one "perfect" sensitivity. All results come from measured trials
inside Valo Sens Lab's own arena.

## Sensitivity Formulas

- `eDPI = DPI × sens`
- `cm/360 = 914.4 / (0.07 × eDPI)`
- `in/360 = cm/360 / 2.54`
- `degPerCount = 0.07 × sens × countScale`
- `turn180Cm = cm/360 / 2`

`0.07` degrees per count is the community Valorant yaw constant (see ADR 001, D5/D6).

## Presets & Candidate Selection

Defined in `packages/core/src/labPlanner.ts`:

| Preset     | Candidates                                                       | Rounds | Approx. Time              |
| ---------- | ---------------------------------------------------------------- | ------ | ------------------------- |
| `quick`    | 4 (`current ± 0.01`, `current ± 0.02`, excluding current itself) | 2      | ~20 min                   |
| `standard` | 5 (`current - 0.02` through `current + 0.02` in `0.01` steps)    | 3      | ~45 min                   |
| `full`     | 8 default (`0.14` through `0.21` in `0.01` steps)                | 3      | split across several sits |

Validation rules (`createLabPlan`):

- 2 to 10 distinct candidates, each positive and quantized to `0.01` increments.
- Weights must be nonnegative, finite, contain all 6 module keys, and sum to `100`.
- Runs can be paused, resumed later (checkpointed after every step/block), and abandoned.

## Order, Balance, and Blind Mode

### Williams-Design Balanced Latin Square

`williamsDesign(n)` in `packages/core/src/protocol.ts` generates a balanced order so each candidate
appears in every position equally often and follows every other candidate equally often:

- For even `n`: returns `n` sequence rows.
- For odd `n`: returns the `n` rows plus each row reversed (`2n` rows).
- Round `r` selects row `r % rows`.

### Shared Round Seeds

Each round derives a deterministic seed `roundSeeds[r] = (seed + r) >>> 0`. Every candidate tested
in round `r` receives the exact same target sequences, sizes, speeds, and durations.

### Blind Mode

Blind mode is **ON by default** (`blind = true`). `generateBlockSchedule` shuffles labels
`A, B, C, ...` using the seeded PRNG (`mulberry32`). During the run, the runner shows `Setting A`,
`Setting B`, etc. instead of raw sensitivity values, eDPI, or cm/360. Unblinding happens on the
results screen.

## Block Structure (66 Steps per Block)

Defined in `packages/engine/src/labRunner.ts`:

| Step Indices | Kind        | Count | Details                                                       | Recorded |
| ------------ | ----------- | ----- | ------------------------------------------------------------- | -------- |
| `0`          | `practice`  | 1     | 8 s flick warm-up (`distanceBand: 'short'`, `size: 'M'`)      | No       |
| `1–20`       | `flick`     | 20    | Alternates sizes `M` / `S`, bands `short` / `medium` / `long` | Yes      |
| `21–40`      | `micro`     | 20    | Alternates sizes `XS` / `S` inside a `6°` cluster             | Yes      |
| `41–43`      | `stability` | 3     | 5 s holds at `head15m`                                        | Yes      |
| `44–45`      | `tracking`  | 2     | 10 s passes, `speed: 'medium'`, `radiusDeg: 0.9`              | Yes      |
| `46–65`      | `headshot`  | 20    | Cycles distances `5m` / `15m` / `30m`                         | Yes      |

## Rest Rules

After completing each block (except the final block of the run):

- Enforced **20-second** rest (`restMs >= 20000` automatically returns to `active`).
- The player may skip rest (`skip` event) only after **10 seconds** (`restMs >= 10000`).
- Pausing freezes the current phase (`active` or `rest`) and resumes back into the same phase.

## Scoring & Normalization (Algorithm `v1`)

1. **Per-module raw metrics**: Computed from recorded trials using the pure metric functions
   documented in [docs/metrics.md](metrics.md).
2. **Robust within-run normalization**: For each metric across candidates, compute
   `z = (x - median) / (1.4826 × MAD)` (falling back to sample σ if `MAD = 0`). Convert to
   `50 + 15 × z` clipped to `[0, 100]` (sign inverted when lower is better).
3. **Default composite weights** (`DEFAULT_WEIGHTS` in `packages/core/src/scoring.ts`):

   | Module        | Weight  |
   | ------------- | ------- |
   | `flick`       | 20      |
   | `micro`       | 20      |
   | `stability`   | 25      |
   | `tracking`    | 15      |
   | `firstShot`   | 15      |
   | `consistency` | 5       |
   | **Total**     | **100** |

   Composite score per block is the weighted sum of module scores. Across `K` rounds per candidate,
   `analyzeSensitivityRun` computes `mean`, sample `sd` (denominator `K - 1`), and
   `SE = sd / sqrt(K)`.

## Confidence Rules & Plateau

Winner = candidate with the highest mean composite.
Plateau = all candidates with `|mean - winner.mean| <= winner.se`.
Pooled SE between winner and runner-up = `sqrt(winner.se² + runnerUp.se²)`.
Gap = `winner.mean - runnerUp.mean`.

| Confidence | Condition                                                                                          | Header Text                                  |
| ---------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| **High**   | `rounds >= 3`, `gap >= 1.5 × pooledSe`, and winner beats runner-up in at least `rounds - 1` rounds | `WE FOUND YOUR BEST-PERFORMING SENSITIVITY.` |
| **Medium** | `gap >= 1.0 × pooledSe` and winner beats runner-up in at least `60%` of rounds                     | `WE FOUND YOUR BEST-PERFORMING SENSITIVITY.` |
| **Low**    | Otherwise                                                                                          | `NO CLEAR WINNER YET.`                       |

Low confidence message (exact text in `scoring.ts`):

> No clear winner. These settings performed similarly within the noise of this test

## Diagnostic Checks & Warnings

### Feasibility Gate (warning, not exclusion)

Computes `turn180Cm = cmPer360 / 2` and flags `"may be uncomfortable for a 180° turn on your pad"`
when `turn180Cm > 0.6 × padWidthCm`. Pad widths in `PAD_WIDTH_CM`:

| Pad Size | Width (cm) | 60% Threshold (cm) |
| -------- | ---------- | ------------------ |
| `small`  | 25         | 15.0               |
| `medium` | 32         | 19.2               |
| `large`  | 45         | 27.0               |
| `xl`     | 90         | 54.0               |
| `xxl`    | 100        | 60.0               |

### Edge-Bias Warning

- If the winning sensitivity is the lowest tested, warns to extend the range downward and re-test.
- If the winning sensitivity is the highest tested, warns to extend the range upward and re-test.

### Fatigue / Practice Effect Check

`fatigueCheck` in `packages/core/src/protocol.ts` computes Spearman rank correlation `ρ` between
block order index and composite score. If `|ρ| > 0.7`, it flags
`"possible practice or fatigue effect"` so the user knows to retest in a fresh session.

## Real-Game Validation Plan

Recommendations must be validated outside the lab:

1. Take the top two candidates (or the edges of the plateau range).
2. Play Deathmatch for three sessions on each setting in alternating order.
3. Note comfort, crosshair stability on head holds, and close-range flicks.
4. Keep in mind that Sensitivity Lab measures mouse control in Valo Sens Lab's own arena, not live
   Valorant performance. Valo Sens Lab never writes to Valorant configuration files.
