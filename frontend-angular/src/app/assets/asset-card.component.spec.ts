import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { AssetCardComponent } from './asset-card.component';
import { Asset, MetricSnapshot } from '../core/models';
import { AssetReadings, NO_READINGS } from '../fleet/fleet-readings';

describe('AssetCardComponent', () => {
  function setup(inputs: { asset: Asset; readings?: AssetReadings; canManage?: boolean; isSelected?: boolean }) {
    const fixture = TestBed.createComponent(AssetCardComponent);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return fixture;
  }

  function received(snapshots: MetricSnapshot[], failed = false): AssetReadings {
    return { snapshots, failed, checkedAt: Date.now() };
  }

  const asset: Asset = {
    id: 'a-1',
    name: 'web-server-01',
    type: 'SERVER',
    ipAddress: '192.168.1.10',
    status: 'ACTIVE',
    username: 'sshuser',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AssetCardComponent],
    }).compileComponents();
  });

  it('renders the asset name and status badge', () => {
    const fixture = setup({ asset });
    expect(
      fixture.debugElement.query(By.css('[data-testid="asset-name"]'))
        .nativeElement.textContent,
    ).toContain('web-server-01');
    expect(
      fixture.debugElement.query(By.css('[data-testid="status-badge"]')),
    ).not.toBeNull();
  });

  it('renders the latest value of the three metrics', () => {
    const at = (cpuUsage: number) => ({
      assetId: 'a-1', cpuUsage, memoryUsage: 61, diskUsage: 83, collectedAt: '2026-07-01T00:00:00Z',
    });
    const fixture = setup({ asset, readings: received([at(10), at(42)]) });
    const values = fixture.debugElement
      .queryAll(By.css('[data-testid="tile-value"]'))
      .map((v) => v.nativeElement.textContent.trim());
    expect(values).toEqual(['42%', '61%', '83%']);
  });

  it('renders a stable empty state when there is no history', () => {
    const fixture = setup({ asset, readings: received([]) });
    expect(fixture.debugElement.queryAll(By.css('[data-testid="sparkline-empty"]')).length).toBe(3);
  });

  it('asks to open the details or the settings', () => {
    const fixture = setup({ asset });
    const events: string[] = [];
    fixture.componentInstance.open.subscribe(() => events.push('open'));
    fixture.componentInstance.edit.subscribe(() => events.push('edit'));

    fixture.debugElement.query(By.css('[data-testid="open-button"]')).nativeElement.click();
    fixture.debugElement.query(By.css('[data-testid="edit-button"]')).nativeElement.click();

    expect(events).toEqual(['open', 'edit']);
  });

  it('does not show the edit button when canManage is false', () => {
    const fixture = setup({ asset, canManage: false });
    expect(
      fixture.debugElement.query(By.css('[data-testid="edit-button"]')),
    ).toBeNull();
  });

  describe('reading status', () => {
    const reading = (minutesAgo: number) => ({
      assetId: 'a-1',
      cpuUsage: 10,
      memoryUsage: 20,
      diskUsage: 30,
      collectedAt: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
    });

    function status(readings: ReturnType<typeof reading>[], over: Partial<Asset> = {}) {
      const fixture = setup({ asset: { ...asset, ...over }, readings: received(readings) });
      const el = fixture.debugElement.query(By.css('[data-testid="reading-status"]'))
        .nativeElement as HTMLElement;
      return { text: el.textContent!.trim(), state: el.getAttribute('data-state'), fixture };
    }

    it('shows when the last reading was taken', () => {
      const { text, state } = status([reading(2), reading(1)]);
      expect(text).toContain('Last reading 1 min ago');
      expect(state).toBe('healthy');
    });

    it('warns when an active asset has stopped reporting', () => {
      const { text, state } = status([reading(12)]);
      expect(text).toContain('No recent data');
      expect(text).toContain('12 min ago');
      expect(state).toBe('attention');
    });

    it('warns when an active asset has never reported, and shows no 0% values', () => {
      const { text, state, fixture } = status([]);
      expect(text).toContain('No readings yet');
      expect(state).toBe('attention');
      const values = fixture.debugElement
        .queryAll(By.css('[data-testid="tile-value"]'))
        .map((v) => v.nativeElement.textContent.trim());
      expect(values).toEqual(['—', '—', '—']);
    });

    it('does not warn about old readings when monitoring is off for that status', () => {
      const { text, state } = status([reading(180)], { status: 'MAINTENANCE' });
      expect(text).toContain('Paused');
      expect(text).toContain('3 h ago');
      expect(state).toBe('paused');
    });

    it('keeps the last readings when a request fails, and does not blame SSH', () => {
      const fixture = setup({ asset, readings: received([reading(2), reading(1)], true) });
      const el = fixture.debugElement.query(By.css('[data-testid="reading-status"]'));

      expect(el.nativeElement.textContent).toContain('Readings unavailable');
      expect(
        fixture.debugElement.query(By.css('[data-testid="tile-value"]')).nativeElement.textContent.trim(),
      ).toBe('10%');
    });

    it('never shows an invalid date as a fresh reading', () => {
      const { text, state } = status([{ ...reading(1), collectedAt: 'not-a-date' }]);
      expect(text).not.toContain('NaN');
      expect(state).toBe('attention');
    });

    it('does not warn while the first request is still pending', () => {
      const el = setup({ asset, readings: NO_READINGS }).debugElement.query(By.css('[data-testid="reading-status"]'));
      expect(el.nativeElement.getAttribute('data-state')).toBe('loading');
    });
  });
});
