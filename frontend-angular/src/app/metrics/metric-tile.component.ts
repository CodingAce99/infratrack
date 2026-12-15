import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { formatPercent } from './format-percent';
import { SparklineComponent } from './sparkline.component';
import { metricColor, metricThresholdColor, ThresholdBand } from './threshold-color';

/**
 * One metric on a card: its latest value and its trend. A missing value is shown as a
 * dash, never as 0%. `data-threshold` exposes the band without coupling tests to styles.
 */
@Component({
  selector: 'app-metric-tile',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SparklineComponent],
  template: `
    <div class="tile" [attr.data-threshold]="threshold()" data-testid="metric-tile">
      <span class="tile__label" data-testid="tile-label">{{ label() }}</span>
      <span class="tile__value" data-testid="tile-value">{{ text() }}</span>
      <app-sparkline [label]="label()" [data]="series()" [color]="color()" />
    </div>
  `,
  styles: [
    `
      .tile {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      .tile__label {
        font-size: 0.8125rem;
        color: var(--text-muted);
      }
      .tile__value {
        margin-bottom: 6px;
        font-family: var(--font-mono);
        font-size: 1.375rem;
        letter-spacing: -0.02em;
        color: var(--text-primary);
      }
      .tile[data-threshold='warning'] .tile__value {
        color: var(--metric-warning);
      }
      .tile[data-threshold='critical'] .tile__value {
        color: var(--metric-critical);
      }
      .tile[data-threshold='none'] .tile__value {
        color: var(--text-muted);
      }
    `,
  ],
})
export class MetricTileComponent {
  readonly label = input.required<string>();
  /** Oldest first. The last value is the current one. */
  readonly series = input.required<number[]>();

  readonly value = computed(() => this.series().at(-1) ?? null);
  readonly threshold = computed<ThresholdBand | 'none'>(() => {
    const value = this.value();
    return value === null ? 'none' : metricThresholdColor(value);
  });
  readonly text = computed(() => {
    const value = this.value();
    return value === null ? '—' : formatPercent(value);
  });
  readonly color = computed(() => metricColor(this.value()));
}
