/** Formats a percentage with at most one decimal: 75.147 -> "75.1%", 20 -> "20%". */
export function formatPercent(value: number): string {
  return `${Math.round(value * 10) / 10}%`;
}
