/**
 * Builds an SVG path string (`M x0 y0 L x1 y1 ...`) for a sparkline from a
 * series of percentages. Returns `null` when there are fewer than two points,
 * so the caller can render a stable empty state instead of a zero-length path.
 *
 * The y-axis always covers 0-100, so charts are comparable and a small variation
 * never looks like a spike. It is inverted because SVG y grows downward.
 * `padding` keeps the stroke from being cut at 0 and 100.
 */
export function buildSparklinePath(
  values: readonly number[],
  width: number,
  height: number,
  padding = 0,
): string | null {
  if (values.length < 2) return null;

  const xStep = width / (values.length - 1);
  const plotHeight = height - padding * 2;

  return values
    .map((value, index) => {
      const percent = Math.min(100, Math.max(0, value));
      const x = index * xStep;
      const y = padding + plotHeight * (1 - percent / 100);
      return `${index === 0 ? 'M' : 'L'}${round(x)} ${round(y)}`;
    })
    .join(' ');
}

/** Rounds to two decimals to keep path strings compact without visible loss. */
function round(n: number): number {
  return Math.round(n * 100) / 100;
}
