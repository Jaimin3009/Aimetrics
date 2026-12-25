export const CHART_WIDTH = 440;
export const CHART_PAD = { top: 18, right: 20, bottom: 38, left: 50 } as const;

export function formatChartTick(value: number): string {
  if (Math.abs(value) >= 1000) return `${(value / 1000).toFixed(1)}k`;
  if (Math.abs(value) >= 10) return value.toFixed(0);
  return value.toFixed(1);
}

export function chartBounds(values: readonly number[]): { min: number; max: number; span: number } {
  const minRaw = Math.min(...values);
  const maxRaw = Math.max(...values);
  if (minRaw === maxRaw) {
    const pad = Math.max(1, Math.abs(minRaw) * 0.1);
    return { min: minRaw - pad, max: maxRaw + pad, span: pad * 2 };
  }
  const pad = (maxRaw - minRaw) * 0.12;
  const min = minRaw >= 0 ? Math.max(0, minRaw - pad) : minRaw - pad;
  const max = maxRaw + pad;
  return { min, max, span: Math.max(1e-6, max - min) };
}
