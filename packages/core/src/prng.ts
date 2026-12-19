export interface SeededRng {
  next(): number;
  range(min: number, max: number): number;
  int(min: number, maxInclusive: number): number;
  shuffle<T>(items: readonly T[]): T[];
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return function (): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createRngInternal(seed: number): SeededRng {
  const next = mulberry32(seed);
  return {
    next,
    range(min: number, max: number): number {
      return min + next() * (max - min);
    },
    int(min: number, maxInclusive: number): number {
      return Math.floor(min + next() * (maxInclusive - min + 1));
    },
    shuffle<T>(items: readonly T[]): T[] {
      const arr = [...items];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const temp = arr[i];
        arr[i] = arr[j]!;
        arr[j] = temp!;
      }
      return arr;
    },
  };
}

export function createRng(seed: number): SeededRng {
  if (!Number.isFinite(seed)) {
    throw new RangeError('Seed must be a finite number');
  }
  return createRngInternal(seed);
}
