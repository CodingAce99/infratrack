import { axisMax, linePath, nearestIndex, timeTicks } from './metric-chart-scale';

const MIN = 60_000;

describe('metric chart scale', () => {
  it('picks a round axis top above the highest value, never beyond 100%', () => {
    expect(axisMax([])).toBe(10);
    expect(axisMax([3])).toBe(10);
    expect(axisMax([9])).toBe(20);
    expect(axisMax([55])).toBe(100);
    expect(axisMax([100])).toBe(100);
  });

  it('uses a few round times', () => {
    const start = Date.parse('2026-12-15T12:03:20Z');
    const ticks = timeTicks(start, start + 34 * MIN).map((t) => new Date(t).toISOString().slice(11, 16));
    expect(ticks).toEqual(['12:10', '12:20', '12:30']);
  });

  it('places points by time and from the bottom up', () => {
    const points = [{ time: 0, value: 0 }, { time: MIN, value: 5 }, { time: 4 * MIN, value: 10 }];
    expect(linePath(points, 10)).toBe('M0 100 L25 50 L100 0');
  });

  it('breaks the line when readings are missing', () => {
    const points = [0, 1, 10, 11].map((m) => ({ time: m * MIN, value: 5 }));
    expect(linePath(points, 10).match(/M/g)!.length).toBe(2);
  });

  it('draws a lone reading after a gap as a dot', () => {
    const points = [0, 1, 2, 10].map((m) => ({ time: m * MIN, value: 5 }));
    expect(linePath(points, 10)).toMatch(/M100 50 L100 50$/);
  });

  it('keeps the line whole when readings are collected less often', () => {
    const points = [0, 5, 10, 15].map((m) => ({ time: m * MIN, value: 5 }));
    expect(linePath(points, 10).match(/M/g)!.length).toBe(1);
  });

  it('draws nothing with fewer than two points, and survives equal times', () => {
    expect(linePath([{ time: 0, value: 5 }], 10)).toBe('');
    expect(linePath([{ time: 5, value: 5 }, { time: 5, value: 6 }], 10)).not.toContain('NaN');
  });

  it('finds the reading closest in time, not in position', () => {
    const points = [0, 1, 10].map((m) => ({ time: m * MIN, value: 5 }));
    expect(nearestIndex(points, 0.3)).toBe(1);
    expect(nearestIndex(points, 0.7)).toBe(2);
  });
});
