import { Asset, AssetType } from '../core/models';
import { AssetHealth, HealthLevel } from './asset-health';

export interface FleetItem {
  asset: Asset;
  health: AssetHealth;
}

export interface FleetFilter {
  level: HealthLevel | 'all';
  type: AssetType | 'all';
  text: string;
}

export const NO_FILTER: FleetFilter = { level: 'all', type: 'all', text: '' };

export function matchesFilter({ asset, health }: FleetItem, filter: FleetFilter): boolean {
  const text = filter.text.trim().toLowerCase();
  return (
    (filter.level === 'all' || health.level === filter.level) &&
    (filter.type === 'all' || asset.type === filter.type) &&
    (asset.name.toLowerCase().includes(text) || asset.ipAddress.toLowerCase().includes(text))
  );
}
