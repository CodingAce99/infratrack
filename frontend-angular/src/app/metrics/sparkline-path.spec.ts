import { buildSparklinePath } from './sparkline-path';

describe('buildSparklinePath', () => {
  it('returns null when there are fewer than two points (no line to draw)', () => {
    expect(buildSparklinePath([], 100, 32)).toBeNull();
    expect(buildSparklinePath([42], 100, 32)).toBeNull();
  });

  it('builds an M...L... path that spans the full width for a multi-point series', () => {
    const path = buildSparklinePath([10, 90], 100, 40);
    expect(path).not.toBeNull();
    // First command is a move to the left edge (x=0); last point reaches the right edge (x=100).
    expect(path!.startsWith('M0 ')).toBeTrue();
    expect(path!).toContain('L100 ');
  });

  it('inverts the y-axis so a higher value renders higher on the chart', () => {
    // value 10 (low) -> larger y (near bottom); value 90 (high) -> smaller y (near top).
    const path = buildSparklinePath([10, 90], 100, 40)!.split(' ');
    const y0 = Number(path[1]); // y of first point (value 10)
    const y1 = Number(path.at(-1)); // y of last point (value 90)
    expect(y0).toBeGreaterThan(y1);
  });

  const ysOf = (path: string) =>
    path.match(/-?\d+(?:\.\d+)?/g)!.filter((_, i) => i % 2 === 1).map(Number);

  it('uses a fixed 0-100 scale so charts are comparable', () => {
    expect(ysOf(buildSparklinePath([0, 50, 100], 120, 60)!)).toEqual([60, 30, 0]);
  });

  it('draws a small variation as a small variation, not as a spike', () => {
    const ys = ysOf(buildSparklinePath([3, 4, 3], 120, 100)!);
    expect(Math.max(...ys) - Math.min(...ys)).toBe(1);
  });

  it('keeps the line inside the chart, leaving room for the stroke', () => {
    expect(ysOf(buildSparklinePath([-5, 140], 100, 32, 1)!)).toEqual([31, 1]);
  });
});
