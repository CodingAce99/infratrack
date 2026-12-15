import { METRIC_POLL_INTERVAL_MS } from '../core/metric.service';
import { AssetStatus, MetricSnapshot } from '../core/models';

export interface ReadingStatus {
  state: 'loading' | 'ok' | 'warning' | 'paused';
  text: string;
}

/** An active asset is expected to report every minute; three missed readings is a warning. */
const STALE_AFTER_MS = 3 * METRIC_POLL_INTERVAL_MS;

/**
 * Describes how fresh the metrics of an asset are. `status` is what the user
 * configured, not whether the host answers, so this is what reveals a host that
 * stopped reporting. `readings` is `null` until the first response arrives, and
 * `failed` means the last request to the API failed, which says nothing about the host.
 */
export function readingStatus(
  status: AssetStatus,
  readings: readonly MetricSnapshot[] | null,
  now: number,
  failed = false,
): ReadingStatus {
  if (failed) return { state: 'warning', text: 'Readings unavailable · retrying' };
  if (readings === null) return { state: 'loading', text: 'Loading readings…' };

  const last = readings.at(-1);
  const elapsed = last ? now - Date.parse(last.collectedAt) : NaN;
  const age = Number.isNaN(elapsed) ? null : elapsed;

  if (status !== 'ACTIVE') {
    return {
      state: 'paused',
      text: age === null ? 'Monitoring paused' : `Paused · last reading ${ago(age)}`,
    };
  }
  if (age === null) return { state: 'warning', text: 'No readings yet · check SSH access' };
  if (age > STALE_AFTER_MS) {
    return { state: 'warning', text: `No recent data · last reading ${ago(age)}` };
  }
  return { state: 'ok', text: `Last reading ${ago(age)}` };
}

function ago(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} h ago` : `${Math.floor(hours / 24)} d ago`;
}
