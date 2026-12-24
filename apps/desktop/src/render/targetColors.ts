const TARGET_COLORS: Record<string, string> = {
  red: '#ff453a',
  green: '#30d158',
  blue: '#0a84ff',
  yellow: '#ffd60a',
  purple: '#bf5af2',
  orange: '#ff9f0a',
  cyan: '#64d2ff',
  white: '#ffffff',
};

export function resolveTargetColor(name: string, safe: boolean): string {
  if (safe && (name === 'red' || name === 'green')) return '#64d2ff';
  return Object.hasOwn(TARGET_COLORS, name) ? (TARGET_COLORS[name] ?? '#ff453a') : '#ff453a';
}
