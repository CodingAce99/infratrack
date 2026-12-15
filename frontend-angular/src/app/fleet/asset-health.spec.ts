import { Asset, AssetStatus } from '../core/models';
import { assetHealth, byUrgency, fleetSentence, HealthLevel } from './asset-health';

describe('asset health', () => {
  const now = Date.parse('2026-12-15T12:00:00Z');
  const asset = (status: AssetStatus, name = 'web'): Asset => ({
    id: name, name, type: 'SERVER', ipAddress: '10.0.0.1', status, username: 'u',
  });
  const readings = (cpuUsage: number, diskUsage = 10, minutesAgo = 1) => ({
    failed: false,
    checkedAt: now,
    snapshots: [
      { assetId: 'a', cpuUsage, memoryUsage: 10, diskUsage, collectedAt: new Date(now - minutesAgo * 60_000).toISOString() },
    ],
  });

  it('is healthy with a recent reading and nothing critical', () => {
    expect(assetHealth(asset('ACTIVE'), readings(75)).level).toBe('healthy');
    expect(assetHealth(asset('ACTIVE'), readings(80)).level).toBe('healthy');
  });

  it('needs attention with a critical metric, and names it', () => {
    const health = assetHealth(asset('ACTIVE'), readings(95, 81));
    expect(health.level).toBe('attention');
    expect(health.text).toBe('CPU and Disk above 80% · last reading 1 min ago');
  });

  it('needs attention when it stopped reporting, whatever the old values were', () => {
    const health = assetHealth(asset('ACTIVE'), readings(5, 5, 10));
    expect(health.level).toBe('attention');
    expect(health.text).toContain('No recent data');
  });

  it('never alerts about an asset that is not monitored', () => {
    expect(assetHealth(asset('MAINTENANCE'), readings(95)).level).toBe('paused');
    expect(assetHealth(asset('INACTIVE'), readings(5, 5, 500)).level).toBe('paused');
  });

  it('sorts problems first and paused assets last', () => {
    const item = (name: string, level: HealthLevel) => ({ asset: asset('ACTIVE', name), health: { level, text: '' } });
    const sorted = [item('b', 'paused'), item('d', 'healthy'), item('c', 'healthy'), item('z', 'attention')].sort(byUrgency);
    expect(sorted.map((i) => i.asset.name)).toEqual(['z', 'c', 'd', 'b']);
  });

  it('answers the main question in one sentence', () => {
    expect(fleetSentence(['attention', 'healthy'])).toBe('1 asset needs attention.');
    expect(fleetSentence(['attention', 'attention', 'loading'])).toBe('2 assets need attention.');
    expect(fleetSentence(['loading', 'healthy'])).toContain('Checking');
    expect(fleetSentence(['healthy', 'paused'])).toContain('reporting normally');
    expect(fleetSentence(['paused'])).toContain('paused for every asset');
  });
});
