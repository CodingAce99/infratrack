import { MetricSnapshot } from '../core/models';

/**
 * - `received`: a reading arrived in that minute
 * - `missed`: no reading, although the asset had reported before
 * - `unknown`: earlier than the first reading we know about
 */
export type PulseTick = 'received' | 'missed' | 'unknown';

export const PULSE_MINUTES = 30;

const MINUTE_MS = 60_000;
/** Collection and polling are not aligned, so a reading may fall just outside its minute. */
const TOLERANCE_MS = 15_000;

/** One tick per minute, oldest first, ending at `now`. */
export function readingPulse(
  snapshots: readonly MetricSnapshot[],
  now: number,
  minutes = PULSE_MINUTES,
): PulseTick[] {
  const times = snapshots.map((s) => Date.parse(s.collectedAt)).filter((t) => !Number.isNaN(t));
  const first = Math.min(...times);

  return Array.from({ length: minutes }, (_, index) => {
    const end = now - (minutes - 1 - index) * MINUTE_MS;
    const start = end - MINUTE_MS;
    if (times.some((t) => t > start - TOLERANCE_MS && t <= end + TOLERANCE_MS)) return 'received';
    return end > first ? 'missed' : 'unknown';
  });
}
