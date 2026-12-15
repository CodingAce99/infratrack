import { ActivityEntry, ActivityType, ASSET_STATUS_LABELS, AssetStatus } from '../core/models';

/** Changes are made by people; availability is what monitoring finds. */
export type ActivityKind = 'change' | 'availability';

export interface ActivityDay {
  readonly label: string;
  readonly entries: readonly ActivityEntry[];
}

const TITLES: Readonly<Record<ActivityType, string>> = {
  CREATED: 'Added to the inventory',
  DELETED: 'Removed from the inventory',
  STATUS_CHANGED: 'Status changed',
  ADDRESS_CHANGED: 'Address changed',
  CREDENTIALS_CHANGED: 'SSH credentials changed',
  STOPPED_REPORTING: 'Stopped reporting',
  RESUMED_REPORTING: 'Reporting again',
};

export function activityTitle(entry: ActivityEntry): string {
  return TITLES[entry.type] ?? entry.type;
}

export function activityKind(entry: ActivityEntry): ActivityKind {
  return entry.type === 'STOPPED_REPORTING' || entry.type === 'RESUMED_REPORTING' ? 'availability' : 'change';
}

export function activityActor(entry: ActivityEntry): string {
  return entry.actor ?? (activityKind(entry) === 'availability' ? 'Monitoring' : 'Unknown');
}

/** The values of a change, ready to show. Statuses are translated; addresses are not. */
export function activityValue(entry: ActivityEntry, value: string | null): string | null {
  return entry.type === 'STATUS_CHANGED' && value ? (ASSET_STATUS_LABELS[value as AssetStatus] ?? value) : value;
}

/** "45 s", "6 min", "2 h 5 min", "3 d 4 h": the two largest units are enough. */
export function duration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return join(hours, 'h', minutes % 60, 'min');
  return join(Math.floor(hours / 24), 'd', hours % 24, 'h');
}

/** Groups entries that are already sorted, in the time zone of the browser. */
export function byDay(entries: readonly ActivityEntry[], now: Date): ActivityDay[] {
  const days: { label: string; entries: ActivityEntry[] }[] = [];
  for (const entry of entries) {
    const label = dayLabel(new Date(entry.occurredAt), now);
    const current = days[days.length - 1];
    if (current?.label === label) current.entries.push(entry);
    else days.push({ label, entries: [entry] });
  }
  return days;
}

function dayLabel(date: Date, now: Date): string {
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

function join(large: number, largeUnit: string, small: number, smallUnit: string): string {
  return small === 0 ? `${large} ${largeUnit}` : `${large} ${largeUnit} ${small} ${smallUnit}`;
}
