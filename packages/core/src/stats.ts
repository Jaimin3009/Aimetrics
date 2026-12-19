export function mean(values: readonly number[]): number {
  if (values.length === 0) return NaN;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

export function variance(values: readonly number[], sample = true): number {
  const n = values.length;
  if (n === 0) return NaN;
  if (sample && n < 2) return NaN;
  const m = mean(values);
  let sumSq = 0;
  for (const v of values) {
    const d = v - m;
    sumSq += d * d;
  }
  const denom = sample ? n - 1 : n;
  if (denom === 0) return 0;
  return sumSq / denom;
}

export function sd(values: readonly number[], sample = true): number {
  const v = variance(values, sample);
  return Math.sqrt(v);
}

export function se(values: readonly number[]): number {
  const n = values.length;
  if (n === 0) return NaN;
  return sd(values, true) / Math.sqrt(n);
}

export function median(values: readonly number[]): number {
  const n = values.length;
  if (n === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(n / 2);
  if (n % 2 === 1) {
    return sorted[mid]!;
  }
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export function mad(values: readonly number[]): number {
  const n = values.length;
  if (n === 0) return NaN;
  const med = median(values);
  const deviations = new Array(n);
  for (let i = 0; i < n; i++) {
    deviations[i] = Math.abs(values[i]! - med);
  }
  return median(deviations);
}

export function cv(values: readonly number[]): number {
  const m = mean(values);
  if (m === 0 || !Number.isFinite(m)) return NaN;
  const s = sd(values, true);
  if (!Number.isFinite(s)) return NaN;
  if (s === 0) return 0;
  return s / Math.abs(m);
}

export function spearman(x: readonly number[], y: readonly number[]): number {
  const n = x.length;
  if (n !== y.length) {
    throw new RangeError('Arrays must have the same length');
  }
  if (n < 2) return NaN;

  const rank = (arr: readonly number[]): number[] => {
    const indexed = arr.map((v, i) => ({ v, i }));
    indexed.sort((a, b) => a.v - b.v);
    const ranks = new Array(n);
    let i = 0;
    while (i < n) {
      let j = i;
      while (j < n && indexed[j]!.v === indexed[i]!.v) j++;
      const avgRank = (i + j + 1) / 2;
      for (let k = i; k < j; k++) {
        ranks[indexed[k]!.i] = avgRank;
      }
      i = j;
    }
    return ranks;
  };

  const rx = rank(x);
  const ry = rank(y);

  const meanRx = mean(rx);
  const meanRy = mean(ry);

  let cov = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < n; i++) {
    const dx = rx[i]! - meanRx;
    const dy = ry[i]! - meanRy;
    cov += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }

  if (varX === 0 || varY === 0) return NaN;

  return cov / Math.sqrt(varX * varY);
}

export function robustZScore(x: number, med: number, madValue: number, fallbackSd: number): number {
  if (madValue > 0) {
    return (x - med) / (1.4826 * madValue);
  }
  if (fallbackSd > 0) {
    return (x - med) / fallbackSd;
  }
  return 0;
}

export interface RobustNormalizeOptions {
  lowerIsBetter?: boolean;
}

export function robustNormalize(
  values: readonly number[],
  options: RobustNormalizeOptions = {}
): number[] {
  const { lowerIsBetter = false } = options;
  const n = values.length;
  if (n === 0) return [];
  if (n === 1) return [50];

  const med = median(values);
  const madVal = mad(values);
  const sdVal = sd(values, false);

  const allEqual = madVal === 0 && sdVal === 0;
  if (allEqual) {
    return new Array(n).fill(50);
  }

  const result = new Array(n);
  for (let i = 0; i < n; i++) {
    const z = robustZScore(values[i]!, med, madVal, sdVal);
    const signedZ = lowerIsBetter ? -z : z;
    const score = 50 + 15 * signedZ;
    result[i] = clamp(score, 0, 100);
  }
  return result;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function quantile(values: readonly number[], q: number): number {
  const n = values.length;
  if (n === 0) return NaN;
  if (!Number.isFinite(q)) return NaN;
  if (q <= 0) {
    let min = values[0]!;
    for (let i = 1; i < n; i++) {
      const v = values[i]!;
      if (v < min) min = v;
    }
    return min;
  }
  if (q >= 1) {
    let max = values[0]!;
    for (let i = 1; i < n; i++) {
      const v = values[i]!;
      if (v > max) max = v;
    }
    return max;
  }

  const sorted = [...values].sort((a, b) => a - b);
  const pos = q * (n - 1);
  const lower = Math.floor(pos);
  const upper = Math.ceil(pos);
  if (lower === upper) return sorted[lower]!;
  const weight = pos - lower;
  return sorted[lower]! * (1 - weight) + sorted[upper]! * weight;
}
