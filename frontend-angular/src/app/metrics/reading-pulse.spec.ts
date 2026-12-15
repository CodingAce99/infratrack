import { MetricSnapshot } from '../core/models';
import { readingPulse } from './reading-pulse';

describe('readingPulse', () => {
  const now = Date.parse('2026-12-15T12:00:00Z');
  const secondsAgo = (s: number): MetricSnapshot => ({
    assetId: 'a', cpuUsage: 1, memoryUsage: 1, diskUsage: 1,
    collectedAt: new Date(now - s * 1000).toISOString(),
  });

  it('marks one tick per minute, with the latest at the end', () => {
    expect(readingPulse([secondsAgo(90), secondsAgo(30)], now, 4)).toEqual([
      'unknown', 'unknown', 'received', 'received',
    ]);
  });

  it('marks a minute without a reading as missed only after the first known reading', () => {
    expect(readingPulse([secondsAgo(210), secondsAgo(30)], now, 5)).toEqual([
      'unknown', 'received', 'missed', 'missed', 'received',
    ]);
  });

  it('accepts readings that fall just outside their minute', () => {
    expect(readingPulse([secondsAgo(130), secondsAgo(65), secondsAgo(1)], now, 3)).toEqual([
      'received', 'received', 'received',
    ]);
  });

  it('knows nothing when there are no readings or their dates are invalid', () => {
    expect(readingPulse([], now, 2)).toEqual(['unknown', 'unknown']);
    expect(readingPulse([{ ...secondsAgo(1), collectedAt: 'nope' }], now, 2)).toEqual(['unknown', 'unknown']);
  });
});
