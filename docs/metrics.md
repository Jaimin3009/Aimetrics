# Metrics Documentation

This document describes every formula implemented in Sections 9.1–9.5 of the specification. All angles are in degrees, times in milliseconds, distances in centimeters unless otherwise noted.

---

## 9.1 Flick / Acquisition Trial Metrics

**Speed signal**  
Angular speed `v(t)` in °/s from the sampled trajectory using central differences over a 5-sample window. For each sample `i` with neighbors `i-2` to `i+2` (clamped at boundaries):

```
dt = (t[i+2] - t[i-2]) / 1000  (seconds)
v[i] = angularDistance(s[i-2], s[i+2]) / dt
```

**Onset**  
First time after target visibility (`visibleAtMs`) that `v ≥ 10°/s` for at least `15 ms`.

**Primary submovement**  
From onset until the first local minimum after the speed peak where `v < max(10°/s, 0.10 × peakSpeed)`.

**Along-axis landing error `e_along`**  
Signed distance along the direction from start to target center, from target center to crosshair at end of primary submovement. Positive = past the target.

```
dir = normalize( [wrapYaw(target.yaw - start.yaw) × cos(target.pitch), target.pitch - start.pitch] )
err = [wrapYaw(end.yaw - target.yaw) × cos(target.pitch), end.pitch - target.pitch]
e_along = dot(err, dir)
```

**Overshoot / Undershoot / On-target**

- Overshoot: `e_along > +rDeg`
- Undershoot: `e_along < −rDeg`
- On-target: otherwise  
  Magnitude = `|e_along| / rDeg`.

**Correction count**  
Number of additional speed peaks after the primary submovement and before the shot with peak speed `≥ 12°/s`.

**Time to acquire (TTA)**  
Time from visibility to the first sample inside the target radius.

**Time to kill (TTK)**  
Time from visibility to the click: `shotAtMs - visibleAtMs`.

**Normalized final error**  
`angularDistance(shotOrientation, targetCenter) / rDeg` (0 = center, 1 = edge).

**First-shot accuracy**  
Share of trials whose first click hit.

**Path efficiency**  
Straight-line start→landing distance divided by traveled path length, clamped to `[0, 1]`.

---

## 9.2 Crosshair Stability (Hold) Metrics

Window: from hold start for the hold duration. Resample trajectory to uniform 250 Hz by linear interpolation with yaw unwrap.

**Offset vectors** (relative to target center):  
`ex = wrapYaw(yaw - targetYaw) × cos(targetPitch)`  
`ey = pitch - targetPitch`

**Mean radial deviation**  
`mean(sqrt(ex² + ey²))`

**RMS radial deviation**  
`sqrt(mean(ex² + ey²))`

**σx, σy** (standard deviation per axis) and **mean offset (bias)**  
Standard deviation and mean of `ex` and `ey` separately.

**Path length per second**  
Total angular path length traveled divided by hold duration (converted to °/s).

**Jitter RMS**  
RMS of position signal after first-order high-pass filter with cutoff 6 Hz (captures fast, small movement).

**Drift RMS**  
RMS of position signal after first-order low-pass filter with cutoff 2 Hz.

**Unintentional correction count**  
Number of direction reversals per axis where amplitude between consecutive extrema `≥ max(0.03°, 2 counts in degrees at tested sensitivity)` AND peak speed `< 15°/s`.

**Time-in-target %**  
Share of samples with radial deviation `≤ rDeg`.

**Stability score (0–100)**

```
rms50 = 0.5 × rDeg
rmsComponent = 100 / (1 + (RMS / rms50)²)
stabilityScore = 0.7 × rmsComponent + 0.3 × timeInTargetPct
```

**Angular step size**  
One count = `0.07 × sens` degrees. Reported next to results.

---

## 9.3 Tracking Metrics

Input: crosshair and target trajectories over `[startMs, startMs + durationMs]`, resampled uniformly to `hz` (default 250 Hz).

**Offsets and angular errors**  
Same offset computation as stability. Angular error per sample = `angularDistance(crosshair, target)`.

**Time-on-target %**  
Share of samples with angular error `≤ targetRadiusDeg` (0–100).

**Mean absolute angular error (MAE)**  
`mean(errors)`

**RMSE**  
`sqrt(mean(errors²))`

**Lag (ms)**  
Cross-correlation peak between crosshair and target **yaw** trajectories over `±300 ms`. Positive lag = crosshair lags target. Uses normalized cross-correlation on the axis with most movement (yaw is the primary axis for horizontal tracking; if pitch moves more, the same method applies).

```
maxLagSamples = round(300 / 1000 × hz)
For lag in [-maxLagSamples, +maxLagSamples]:
  corr(lag) = Σ (ch[j] - μ_ch) × (tg[i] - μ_tg) / (N_lag × σ_ch × σ_tg)
lagMs = argmax(corr) / hz × 1000
```

**Lost-target events**  
Contiguous off-target intervals strictly longer than `150 ms`. Counted in samples: `minLostSamples = ceil(150 / 1000 × hz)`.

**Mean reacquisition time**  
Mean duration (ms) of those lost-target intervals that return to on-target. `null` if none.

**Per-second on-target %**  
On-target % for each 1-second bucket of resampled data.

**Consistency CV**  
Coefficient of variation of per-second on-target %: `sd / |mean|`. `NaN` if <2 buckets or mean = 0.

---

## 9.4 Reaction Metrics

Input: array of reaction times (ms), false click count, anticipation threshold (default 100 ms).

**Valid times** = reaction times `≥ threshold`  
**Anticipations** = reaction times `< threshold` (counted separately, excluded from averages)

Output:

- `validCount`: number of valid times
- `anticipationCount`: number of anticipations
- `falseClicks`: preserved from input
- `meanMs`: mean of valid times, or `null` if none
- `bestMs`: minimum of valid times, or `null` if none
- `worstMs`: maximum of valid times, or `null` if none
- `sdMs`: sample standard deviation of valid times, or `null` if <2 valid times

---

## 9.5 Consistency

**Block consistency** (within a single block):

- `ttkCv = cv(TTK values)` — coefficient of variation of time-to-kill across trials
- `errorCv = cv(normalized final errors)` — coefficient of variation of normalized final errors

**Cross-round consistency** (across rounds for a candidate):

- `roundSd = sd(round module scores)` — sample standard deviation of a candidate's module scores across rounds

Both use sample standard deviation (denominator `n-1`). Return `NaN` if fewer than 2 samples.

---

## Formulas Reference

| Metric                 | Formula                                                                       |
| ---------------------- | ----------------------------------------------------------------------------- |
| eDPI                   | `DPI × sens`                                                                  |
| cm/360                 | `914.4 / (0.07 × eDPI)`                                                       |
| in/360                 | `cm/360 / 2.54`                                                               |
| angularDistance        | `acos(clamp(dot(u, v), -1, 1))` in degrees                                    |
| unitVector(yaw, pitch) | `[cos(p)×sin(y), sin(p), cos(p)×cos(y)]`                                      |
| wrapYaw                | `((yaw + 180) % 360 + 360) % 360 - 180`                                       |
| clampPitch             | `max(-89, min(89, pitch))`                                                    |
| cv                     | `sd /                                                                         | mean | ` (NaN if mean = 0 or n < 2) |
| robust z-score         | `(x - median) / (1.4826 × MAD)` (fallback to σ if MAD = 0)                    |
| robustNormalize        | `50 + 15 × z` clipped to `[0, 100]` (flip sign if lowerIsBetter)              |
| crossCorrelationLag    | normalized cross-correlation over ±300 ms, positive = crosshair trails target |
| lowPass (1st order)    | `y[i] = y[i-1] + α(x[i] - y[i-1])`, `α = dt/(RC+dt)`                          |
| highPass (1st order)   | `y[i] = α(y[i-1] + x[i] - x[i-1])`, `α = RC/(RC+dt)`                          |

---

_All implementations are in `packages/core/src/metrics/` with corresponding unit tests in `packages/core/tests/metrics/`._
