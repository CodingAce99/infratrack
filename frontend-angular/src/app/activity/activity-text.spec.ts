import { activityEntry } from '../testing/activity-service.mock';
import { activityActor, activityValue, byDay, duration } from './activity-text';

describe('activity text', () => {
  it('shortens durations to the two largest units', () => {
    expect([0, 45, 60, 359, 3600, 7500, 86_400, 273_600].map(duration)).toEqual([
      '0 s', '45 s', '1 min', '5 min', '1 h', '2 h 5 min', '1 d', '3 d 4 h',
    ]);
  });

  it('names monitoring only for what monitoring finds', () => {
    expect(activityActor(activityEntry({ actor: 'admin' }))).toBe('admin');
    expect(activityActor(activityEntry({ type: 'STOPPED_REPORTING', actor: null }))).toBe('Monitoring');
    expect(activityActor(activityEntry({ type: 'DELETED', actor: null }))).toBe('Unknown');
  });

  it('shows statuses with their display name and leaves addresses as they are', () => {
    expect(activityValue(activityEntry({ type: 'STATUS_CHANGED' }), 'MAINTENANCE')).toBe('Maintenance');
    expect(activityValue(activityEntry({ type: 'ADDRESS_CHANGED' }), '10.0.0.1')).toBe('10.0.0.1');
    expect(activityValue(activityEntry(), null)).toBeNull();
  });

  it('groups by local day, across a change of year', () => {
    const at = (...date: [number, number, number, number]) =>
      activityEntry({ occurredAt: new Date(...date).toISOString() });
    const days = byDay(
      [at(2027, 0, 1, 9), at(2027, 0, 1, 0), at(2026, 11, 31, 23), at(2026, 11, 30, 12)],
      new Date(2027, 0, 1, 12),
    );
    expect(days.map((day) => [day.label, day.entries.length])).toEqual([
      ['Today', 2],
      ['Yesterday', 1],
      [jasmine.stringContaining('30 December 2026') as unknown as string, 1],
    ]);
  });
});
