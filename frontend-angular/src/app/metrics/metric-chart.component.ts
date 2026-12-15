import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { formatPercent } from './format-percent';
import { axisMax, ChartPoint, clockTime, linePath, nearestIndex, timeTicks } from './metric-chart-scale';
import { metricColor } from './threshold-color';

/**
 * Line chart for one metric, drawn with plain SVG. The axis starts at zero and its top
 * adapts to the data, so it is always labelled. Lines are HTML-positioned in percentages:
 * the chart follows its container without measuring it.
 *
 * `activeIndex` is owned by the parent, which shares it between charts: pointing at a
 * minute in one of them shows the same minute in all.
 */
@Component({
  selector: 'app-metric-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="chart" data-testid="metric-chart">
      <figcaption class="chart__head">
        <span class="chart__label">{{ label() }}</span>
        <span class="chart__value" data-testid="chart-value">{{ current() }}</span>
        @if (stats(); as s) {
          <span class="chart__stats">min {{ s.min }} · avg {{ s.avg }} · max {{ s.max }}</span>
        }
      </figcaption>

      @if (path()) {
        <div
          class="chart__plot"
          tabindex="0"
          role="img"
          data-testid="chart-plot"
          [attr.aria-label]="summary()"
          (pointermove)="onPointer($event)"
          (pointerdown)="onPointer($event)"
          (pointerleave)="activeIndexChange.emit(null)"
          (blur)="activeIndexChange.emit(null)"
          (keydown)="onKey($event)"
        >
          @for (tick of yTicks(); track tick) {
            <span class="chart__grid" [style.bottom.%]="(tick / max()) * 100">
              <span class="chart__y">{{ tick }}%</span>
            </span>
          }
          <svg class="chart__svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path
              [attr.d]="path()"
              [attr.stroke]="color()"
              fill="none"
              stroke-width="2"
              stroke-linejoin="round"
              stroke-linecap="round"
              vector-effect="non-scaling-stroke"
            />
          </svg>
          @if (active(); as a) {
            <span class="chart__cursor" [style.left.%]="a.x"></span>
            <span
              class="chart__dot"
              [style.left.%]="a.x"
              [style.bottom.%]="a.y"
              [style.background]="color()"
            ></span>
            <span
              class="chart__tip"
              data-testid="chart-tip"
              [style.left.%]="a.x"
              [attr.data-side]="a.x > 50 ? 'left' : 'right'"
            >{{ a.time }} <strong>{{ a.value }}</strong></span>
          }
        </div>
        <div class="chart__x" aria-hidden="true">
          @for (tick of xTicks(); track tick.label) {
            <span [style.left.%]="tick.x">{{ tick.label }}</span>
          }
        </div>
      } @else {
        <p class="chart__empty" data-testid="chart-empty">
          {{ points().length === 1 ? 'One reading so far. The chart starts with the second.' : 'No readings yet.' }}
        </p>
      }
    </figure>
  `,
  styles: [
    `
      .chart {
        margin: 0;
      }
      .chart__head {
        display: flex;
        align-items: baseline;
        gap: 10px;
        margin-bottom: 12px;
      }
      .chart__label {
        font-size: 0.875rem;
        color: var(--text-secondary);
      }
      .chart__value {
        font-family: var(--font-mono);
        font-size: 1.25rem;
        letter-spacing: -0.02em;
      }
      .chart__stats {
        margin-left: auto;
        font-family: var(--font-mono);
        font-size: 0.75rem;
        color: var(--text-muted);
        text-align: right;
      }
      .chart__plot {
        position: relative;
        height: 96px;
        margin-left: 40px;
        cursor: crosshair;
        touch-action: pan-y;
      }
      .chart__svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        overflow: visible;
      }
      .chart__grid {
        position: absolute;
        left: 0;
        right: 0;
        border-top: 1px solid var(--border-subtle);
      }
      .chart__y,
      .chart__x {
        font-family: var(--font-mono);
        font-size: 0.75rem;
        color: var(--text-muted);
      }
      .chart__y {
        position: absolute;
        right: 100%;
        padding-right: 8px;
        transform: translateY(-50%);
      }
      .chart__x {
        position: relative;
        height: 18px;
        margin: 6px 0 0 40px;
      }
      .chart__x span {
        position: absolute;
        transform: translateX(-50%);
      }
      .chart__cursor {
        position: absolute;
        top: 0;
        bottom: 0;
        width: 1px;
        background: var(--text-muted);
        pointer-events: none;
      }
      .chart__dot {
        position: absolute;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        box-shadow: 0 0 0 2px var(--bg-card);
        transform: translate(-50%, 50%);
        pointer-events: none;
      }
      .chart__tip {
        position: absolute;
        top: -6px;
        padding: 3px 8px;
        border: 1px solid var(--border-strong);
        border-radius: 4px;
        background: var(--bg-control);
        font-family: var(--font-mono);
        font-size: 0.75rem;
        color: var(--text-secondary);
        white-space: nowrap;
        pointer-events: none;
      }
      .chart__tip strong {
        font-weight: 500;
        color: var(--text-primary);
      }
      .chart__tip[data-side='right'] {
        transform: translateX(10px);
      }
      .chart__tip[data-side='left'] {
        transform: translateX(calc(-100% - 10px));
      }
      .chart__empty {
        display: grid;
        place-items: center;
        height: 96px;
        margin: 0;
        border: 1px dashed var(--border-strong);
        border-radius: var(--radius-sm);
        font-size: 0.875rem;
        color: var(--text-muted);
      }
    `,
  ],
})
export class MetricChartComponent {
  readonly label = input.required<string>();
  /** Oldest first. */
  readonly points = input.required<readonly ChartPoint[]>();
  readonly activeIndex = input<number | null>(null);
  readonly activeIndexChange = output<number | null>();

  private readonly values = computed(() => this.points().map((p) => p.value));
  private readonly last = computed(() => this.values().at(-1) ?? null);

  readonly max = computed(() => axisMax(this.values()));
  readonly yTicks = computed(() => [0, this.max() / 2, this.max()]);
  readonly path = computed(() => linePath(this.points(), this.max()));
  readonly color = computed(() => metricColor(this.last()));
  readonly current = computed(() => {
    const last = this.last();
    return last === null ? '—' : formatPercent(last);
  });

  readonly stats = computed(() => {
    const values = this.values();
    if (values.length < 2) return null;
    return {
      min: formatPercent(Math.min(...values)),
      avg: formatPercent(values.reduce((sum, v) => sum + v, 0) / values.length),
      max: formatPercent(Math.max(...values)),
    };
  });

  readonly summary = computed(() => {
    const s = this.stats();
    if (!s) return `${this.label()}, no chart yet`;
    const points = this.points();
    return (
      `${this.label()} from ${clockTime(points[0].time)} to ${clockTime(points[points.length - 1].time)}: ` +
      `latest ${this.current()}, min ${s.min}, average ${s.avg}, max ${s.max}. Use the arrow keys to read each value.`
    );
  });

  readonly xTicks = computed(() => {
    const points = this.points();
    if (points.length < 2) return [];
    return (
      timeTicks(points[0].time, points[points.length - 1].time)
        .map((time) => ({ label: clockTime(time), x: this.position(time) }))
        // Labels are centred on their tick: near the edges they would be cut.
        .filter((tick) => tick.x >= 3 && tick.x <= 97)
    );
  });

  readonly active = computed(() => {
    const index = this.activeIndex();
    const point = index === null ? undefined : this.points()[index];
    if (!point) return null;
    return {
      x: this.position(point.time),
      y: (Math.min(point.value, this.max()) / this.max()) * 100,
      time: clockTime(point.time),
      value: formatPercent(point.value),
    };
  });

  onPointer(event: PointerEvent): void {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    this.activeIndexChange.emit(nearestIndex(this.points(), ratio));
  }

  onKey(event: KeyboardEvent): void {
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const lastIndex = this.points().length - 1;
    const next = (this.activeIndex() ?? lastIndex + (step < 0 ? 1 : 0)) + step;
    this.activeIndexChange.emit(Math.min(lastIndex, Math.max(0, next)));
  }

  private position(time: number): number {
    const points = this.points();
    const start = points[0].time;
    return ((time - start) / (points[points.length - 1].time - start || 1)) * 100;
  }
}
