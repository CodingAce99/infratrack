import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';

import { AssetService } from '../core/asset.service';
import { ActivityService } from '../core/activity.service';
import { ACTIVITY_SERVICE_PROVIDER, activityEntry } from '../testing/activity-service.mock';
import { Asset, AssetServiceMock } from '../testing/asset-service.mock';
import { AssetPanelComponent } from './asset-panel.component';

describe('AssetPanelComponent', () => {
  const asset: Asset = {
    id: 'a-1', name: 'web-server-01', type: 'SERVER', ipAddress: '10.0.0.1', status: 'ACTIVE', username: 'sshuser',
  };
  const snapshot = (cpuUsage: number, collectedAt: string) => ({
    assetId: 'a-1', cpuUsage, memoryUsage: 20, diskUsage: 30, collectedAt,
  });

  function setup(inputs: Record<string, unknown> = {}) {
    TestBed.configureTestingModule({ providers: [{ provide: AssetService, useClass: AssetServiceMock }, ACTIVITY_SERVICE_PROVIDER] });
    const fixture = TestBed.createComponent(AssetPanelComponent);
    fixture.componentRef.setInput('asset', asset);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return fixture;
  }
  const readings = {
    failed: false,
    checkedAt: Date.parse('2026-12-15T12:02:30Z'),
    snapshots: [
      snapshot(5, '2026-12-15T12:00:00Z'),
      snapshot(99, 'not-a-date'),
      snapshot(7, '2026-12-15T12:02:00Z'),
    ],
  };

  it('draws the three metrics and ignores readings without a valid date', () => {
    const fixture = setup({ readings });
    const values = fixture.debugElement
      .queryAll(By.css('[data-testid="chart-value"]'))
      .map((v) => v.nativeElement.textContent.trim());
    expect(values).toEqual(['7%', '20%', '30%']);
    expect(fixture.nativeElement.textContent).toContain('2 readings');
    expect(fixture.nativeElement.innerHTML).not.toContain('NaN');
  });

  it('shows the same minute in the three charts', () => {
    const fixture = setup({ readings });
    const plot = fixture.debugElement.query(By.css('[data-testid="chart-plot"]')).nativeElement;
    plot.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    fixture.detectChanges();
    expect(fixture.debugElement.queryAll(By.css('[data-testid="chart-tip"]')).length).toBe(3);
  });

  it('shows the history of the asset to every user', () => {
    TestBed.configureTestingModule({ providers: [ACTIVITY_SERVICE_PROVIDER] });
    const latest = spyOn(TestBed.inject(ActivityService), 'latest$').and.returnValue(of([activityEntry()]));
    const fixture = TestBed.createComponent(AssetPanelComponent);
    fixture.componentRef.setInput('asset', asset);
    fixture.componentRef.setInput('tab', 'activity');
    fixture.detectChanges();

    expect(latest).toHaveBeenCalledWith('a-1');
    expect(fixture.nativeElement.querySelector('app-activity-list').textContent).toContain('Added to the inventory');
    expect(fixture.nativeElement.querySelector('app-activity-list').textContent).not.toContain('web-server-01');
    expect(fixture.nativeElement.querySelector('[data-testid="tab-settings"]')).toBeNull();
  });

  it('shows the settings only to users who can manage assets', () => {
    const form = (canManage: boolean) =>
      setup({ tab: 'settings', canManage }).debugElement.query(By.css('[data-testid="edit-panel"]'));
    expect(form(true)).not.toBeNull();
    TestBed.resetTestingModule();
    expect(form(false)).toBeNull();
  });
});
