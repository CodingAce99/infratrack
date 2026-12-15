import { readingStatus } from '../assets/reading-status';
import { Asset, MetricSnapshot } from '../core/models';
import { metricThresholdColor } from '../metrics/threshold-color';
import { AssetReadings } from './fleet-readings';

/**
 * - `attention`: an active asset that does not report, or with a metric in the critical band
 * - `healthy`: an active asset with a recent reading and nothing critical
 * - `paused`: in maintenance or inactive, so it is not monitored
 * - `loading`: the first response has not arrived
 */
export type HealthLevel = 'attention' | 'healthy' | 'loading' | 'paused';

export interface AssetHealth {
  level: HealthLevel;
  text: string;
}

const METRICS: readonly { label: string; value: (s: MetricSnapshot) => number }[] = [
  { label: 'CPU', value: (s) => s.cpuUsage },
  { label: 'Memory', value: (s) => s.memoryUsage },
  { label: 'Disk', value: (s) => s.diskUsage },
];

/** Combines how fresh the readings are with how high they are. */
export function assetHealth(asset: Asset, readings: AssetReadings): AssetHealth {
  const { state, text } = readingStatus(
    asset.status,
    readings.snapshots,
    readings.checkedAt,
    readings.failed,
  );
  if (state === 'warning') return { level: 'attention', text };
  if (state !== 'ok') return { level: state, text };

  const last = readings.snapshots?.at(-1);
  const critical = last
    ? METRICS.filter((m) => metricThresholdColor(m.value(last)) === 'critical').map((m) => m.label)
    : [];
  if (critical.length > 0) {
    return { level: 'attention', text: `${critical.join(' and ')} above 80% · ${text.toLowerCase()}` };
  }
  return { level: 'healthy', text };
}

/** Problems first, then what is running, then what is paused; by name within each group. */
const ORDER: Record<HealthLevel, number> = { attention: 0, healthy: 1, loading: 1, paused: 2 };

export function byUrgency(
  a: { asset: Asset; health: AssetHealth },
  b: { asset: Asset; health: AssetHealth },
): number {
  return (
    ORDER[a.health.level] - ORDER[b.health.level] || a.asset.name.localeCompare(b.asset.name)
  );
}

/** One sentence with the answer to "is everything all right?". */
export function fleetSentence(levels: readonly HealthLevel[]): string {
  const count = (level: HealthLevel) => levels.filter((l) => l === level).length;
  const attention = count('attention');
  const healthy = count('healthy');

  if (attention > 0) return `${attention} ${attention === 1 ? 'asset needs' : 'assets need'} attention.`;
  if (count('loading') > 0) return 'Checking the latest readings…';
  if (healthy > 0) return 'Every active asset is reporting normally.';
  return 'Monitoring is paused for every asset.';
}
