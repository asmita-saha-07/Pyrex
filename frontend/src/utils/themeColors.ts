const LIGHT_MODE_ACCENT_MAP: Record<string, string> = {
  '#22d3ee': '#0e7490',
  '#38bdf8': '#083358',
  '#1cb0f6': '#064e80',
  '#4ade80': '#15803d',
  '#58cc02': '#156800',
  '#89e219': '#14532d',
  '#fbbf24': '#92400e',
  '#facc15': '#854d0e',
  '#ff9600': '#9a3412',
  '#f87171': '#b91c1c',
  '#ef4444': '#b91c1c',
  '#c084fc': '#6d28d9',
  '#a855f7': '#5b21b6',
  '#8b5cf6': '#5b21b6',
  '#f472b6': '#9d174d',
};

/**
 * Return a WCAG AA (>= 4.5:1) readable accent color on frosted Light Mode surfaces
 * while preserving the original neon/pastel hue in Dark Mode.
 */
export function resolveReadableAccent(color: string, isLight: boolean): string {
  if (!isLight) return color;
  const key = color.trim().toLowerCase();
  return LIGHT_MODE_ACCENT_MAP[key] ?? '#0b3b66';
}
