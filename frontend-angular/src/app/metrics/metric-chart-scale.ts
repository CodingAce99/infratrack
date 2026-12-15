export interface ChartPoint {
  /** Epoch milliseconds. */
  readonly time: number;
  /** Percentage, 0-100. */
  readonly value: number;
}

const MINUTE_MS = 60_000;
const AXIS_MAX = [10, 20, 40, 60, 100] as const;
const TIME_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 240, 480, 1440].map((m) => m * MINUTE_MS);
/** A longer silence is a gap in the line: drawing through it would invent readings. */
const MAX_GAP_MS = 3 * MINUTE_MS;

/** Top of the axis. Always starts at zero and leaves some room above the highest value. */
export function axisMax(values: readonly number[]): number {
  const highest = Math.max(0, ...values) * 1.15;
  return AXIS_MAX.find((max) => max >= highest) ?? 100;
}

/** Round clock times between `start` and `end`, at most `maxTicks`. */
export function timeTicks(start: number, end: number, maxTicks = 5): number[] {
  const step =
    TIME_STEPS.find((s) => (end - start) / s <= maxTicks) ?? Math.ceil((end - start) / maxTicks);
  const ticks: number[] = [];
  for (let t = Math.ceil(start / step) * step; t <= end; t += step) ticks.push(t);
  return ticks;
}

/** SVG path on a 100 x 100 box, split wherever readings are missing. */
export function linePath(points: readonly ChartPoint[], max: number): string {
  if (points.length < 2) return '';
  const start = points[0].time;
  const span = points[points.length - 1].time - start || 1;
  return points
    .map((point, i) => {
      const jump = i === 0 || point.time - points[i - 1].time > MAX_GAP_MS;
      const x = round(((point.time - start) / span) * 100);
      const y = round(100 - (Math.min(point.value, max) / max) * 100);
      return `${jump ? 'M' : 'L'}${x} ${y}`;
    })
    .join(' ');
}

/** Index of the reading closest to a position between 0 (first) and 1 (last). */
export function nearestIndex(points: readonly ChartPoint[], ratio: number): number {
  const start = points[0].time;
  const target = start + ratio * (points[points.length - 1].time - start);
  let nearest = 0;
  points.forEach((point, i) => {
    if (Math.abs(point.time - target) < Math.abs(points[nearest].time - target)) nearest = i;
  });
  return nearest;
}

export function clockTime(time: number): string {
  const date = new Date(time);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
