export type Preset = 'quick' | 'standard' | 'full';

export function presetCandidates(preset: Preset, current: number): number[] {
  if (!Number.isFinite(current) || current <= 0) {
    throw new Error(`presetCandidates: invalid current ${current}`);
  }

  const rounded = Math.round(current * 100);
  if (rounded <= 0) {
    throw new Error(`presetCandidates: invalid current ${current}`);
  }

  const start = Math.max(1, rounded - 2);
  const standard = Array.from({ length: 5 }, (_, index) => (start + index) / 100);

  if (preset === 'standard') {
    return standard;
  }

  if (preset === 'quick') {
    return standard.filter(value => Math.round(value * 100) !== rounded);
  }

  if (preset === 'full') {
    return Array.from({ length: 8 }, (_, index) => (14 + index) / 100);
  }

  throw new Error(`presetCandidates: unknown preset ${preset as string}`);
}
