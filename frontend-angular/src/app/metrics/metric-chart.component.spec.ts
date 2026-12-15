import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { MetricChartComponent } from './metric-chart.component';

describe('MetricChartComponent', () => {
  const points = [4, 8, 6].map((value, i) => ({ time: i * 60_000, value }));

  function setup(data = points) {
    const fixture = TestBed.createComponent(MetricChartComponent);
    fixture.componentRef.setInput('label', 'CPU');
    fixture.componentRef.setInput('points', data);
    const emitted: (number | null)[] = [];
    fixture.componentInstance.activeIndexChange.subscribe((i) => {
      emitted.push(i);
      fixture.componentRef.setInput('activeIndex', i);
      fixture.detectChanges();
    });
    fixture.detectChanges();
    const find = (id: string) => fixture.debugElement.query(By.css(`[data-testid="${id}"]`))?.nativeElement;
    return { fixture, emitted, find };
  }

  it('shows the latest value and describes the series in words', () => {
    const { find } = setup();
    expect(find('chart-value').textContent).toContain('6%');
    expect(find('chart-plot').getAttribute('aria-label')).toContain('min 4%, average 6%, max 8%');
  });

  it('reads each value with the arrow keys and stops at the ends', () => {
    const { emitted, find } = setup();
    const press = (key: string) => find('chart-plot').dispatchEvent(new KeyboardEvent('keydown', { key }));
    press('ArrowLeft');
    expect(find('chart-tip').textContent).toContain('6%');
    press('ArrowLeft');
    expect(find('chart-tip').textContent).toContain('8%');
    press('ArrowLeft');
    press('ArrowLeft');
    expect(emitted).toEqual([2, 1, 0, 0]);
  });

  it('follows the pointer and hides the value when it leaves', () => {
    const { emitted, find } = setup();
    const plot = find('chart-plot') as HTMLElement;
    const box = plot.getBoundingClientRect();
    plot.dispatchEvent(new PointerEvent('pointermove', { clientX: box.left + box.width / 2 }));
    expect(find('chart-tip').textContent).toContain('8%');
    plot.dispatchEvent(new PointerEvent('pointerleave'));
    expect(find('chart-tip')).toBeUndefined();
    expect(emitted).toEqual([1, null]);
  });

  it('explains an empty chart instead of drawing one', () => {
    expect(setup([]).find('chart-empty').textContent).toContain('No readings yet');
    expect(setup(points.slice(0, 1)).find('chart-empty').textContent).toContain('One reading so far');
  });
});
