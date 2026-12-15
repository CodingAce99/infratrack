import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { formatPercent } from './format-percent';
import { buildSparklinePath } from './sparkline-path';

/** ViewBox dimensions for the sparkline SVG. */
const VIEW_WIDTH = 100;
const VIEW_HEIGHT = 32;
/** Room for the stroke at 0% and 100%. */
const PADDING = 1;

/**
 * Pure presentational sparkline. Renders a custom SVG path (no chart library)
 * from the `buildSparklinePath` pure function, and a stable empty state when
 * there are fewer than two data points. The scale is fixed to 0-100%, so cards are comparable.
 * The colour comes from the parent, which knows the threshold band.
 */
@Component({
  selector: 'app-sparkline',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (path(); as d) {
      <svg
        class="sparkline"
        [attr.viewBox]="'0 0 ' + viewWidth + ' ' + viewHeight"
        preserveAspectRatio="none"
        role="img"
        [attr.aria-label]="summary()"
      >
        <title>{{ summary() }}</title>
        <line
          class="sparkline__bound"
          x1="0"
          x2="100"
          [attr.y1]="viewHeight - padding"
          [attr.y2]="viewHeight - padding"
        />
        <path
          class="sparkline__area"
          [attr.d]="d + ' L' + viewWidth + ' ' + viewHeight + ' L0 ' + viewHeight + ' Z'"
          [attr.fill]="color()"
        />
        <path
          class="sparkline__line"
          [attr.d]="d"
          [attr.stroke]="color()"
          fill="none"
          stroke-width="1.5"
          vector-effect="non-scaling-stroke"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    } @else {
      <span class="sparkline__empty" data-testid="sparkline-empty">No data</span>
    }
  `,
  styles: [
    `
      .sparkline {
        display: block;
        width: 100%;
        height: 40px;
      }
      .sparkline__bound {
        stroke: var(--border-subtle);
        stroke-width: 1;
        vector-effect: non-scaling-stroke;
      }
      .sparkline__area {
        opacity: 0.14;
      }
      .sparkline__line {
        transition: stroke 0.3s ease;
      }
      .sparkline__empty {
        display: block;
        height: 40px;
        font-size: 0.8125rem;
        color: var(--text-muted);
        line-height: 40px;
      }
    `,
  ],
})
export class SparklineComponent {
  readonly data = input.required<number[]>();
  readonly color = input<string>('var(--metric-ok)');
  readonly label = input<string>('Metric');

  readonly viewWidth = VIEW_WIDTH;
  readonly viewHeight = VIEW_HEIGHT;
  readonly padding = PADDING;

  readonly path = computed<string | null>(() =>
    buildSparklinePath(this.data(), VIEW_WIDTH, VIEW_HEIGHT, PADDING),
  );

  /** Text version of the chart, for screen readers and the native tooltip. */
  readonly summary = computed<string>(() => {
    const data = this.data();
    if (data.length === 0) return `${this.label()}, no readings`;
    return (
      `${this.label()}, last ${data.length} readings: latest ${formatPercent(data[data.length - 1])}, ` +
      `min ${formatPercent(Math.min(...data))}, max ${formatPercent(Math.max(...data))}`
    );
  });
}
