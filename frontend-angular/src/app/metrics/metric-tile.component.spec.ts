import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { MetricTileComponent } from './metric-tile.component';

describe('MetricTileComponent', () => {
  function setup(series: number[]) {
    const fixture = TestBed.createComponent(MetricTileComponent);
    fixture.componentRef.setInput('label', 'CPU');
    fixture.componentRef.setInput('series', series);
    fixture.detectChanges();
    const find = (id: string) =>
      fixture.debugElement.query(By.css(`[data-testid="${id}"]`)).nativeElement as HTMLElement;
    return {
      label: find('tile-label').textContent!.trim(),
      value: find('tile-value').textContent!.trim(),
      threshold: find('metric-tile').getAttribute('data-threshold'),
      stroke: fixture.debugElement.query(By.css('.sparkline__line'))?.nativeElement.getAttribute('stroke'),
    };
  }

  it('shows the label and the last value with one decimal at most', () => {
    const tile = setup([10, 75.147]);
    expect(tile.label).toBe('CPU');
    expect(tile.value).toBe('75.1%');
  });

  it('marks the band of the last value and draws the line in its colour', () => {
    expect(setup([90, 30])).toEqual(jasmine.objectContaining({ threshold: 'ok', stroke: 'var(--metric-ok)' }));
    expect(setup([30, 75])).toEqual(
      jasmine.objectContaining({ threshold: 'warning', stroke: 'var(--metric-warning)' }),
    );
    expect(setup([30, 92])).toEqual(
      jasmine.objectContaining({ threshold: 'critical', stroke: 'var(--metric-critical)' }),
    );
  });

  it('shows a dash instead of 0% when there are no readings', () => {
    const tile = setup([]);
    expect(tile.value).toBe('—');
    expect(tile.threshold).toBe('none');
  });

  it('shows a real 0% as 0%', () => {
    expect(setup([0]).value).toBe('0%');
  });
});
