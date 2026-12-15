import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { AssetActivityComponent } from '../activity/asset-activity.component';
import { ASSET_TYPE_LABELS, Asset, MetricSnapshot } from '../core/models';
import { assetHealth } from '../fleet/asset-health';
import { AssetReadings, NO_READINGS } from '../fleet/fleet-readings';
import { clockTime } from '../metrics/metric-chart-scale';
import { MetricChartComponent } from '../metrics/metric-chart.component';
import { ReadingPulseComponent } from '../metrics/reading-pulse.component';
import { AssetTypeIconComponent } from './asset-type-icon.component';
import { EditAssetPanelComponent } from './edit-asset-panel.component';
import { StatusBadgeComponent } from './status-badge.component';

export type PanelTab = 'metrics' | 'activity' | 'settings';

/**
 * Detail of one asset: large charts, its history and, for administrators, its settings. It sits beside
 * the list on wide screens and covers it on narrow ones. The dashboard creates one instance
 * per asset, so a half-filled form can never be saved on a different asset.
 */
@Component({
  selector: 'app-asset-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AssetActivityComponent,
    AssetTypeIconComponent,
    EditAssetPanelComponent,
    MetricChartComponent,
    ReadingPulseComponent,
    StatusBadgeComponent,
  ],
  template: `
    <section class="panel" data-testid="asset-panel" [attr.aria-label]="'Details of ' + asset().name">
      <header class="panel__head">
        <app-asset-type-icon [type]="asset().type" />
        <h2 #heading class="panel__name" tabindex="-1" data-testid="panel-name">{{ asset().name }}</h2>
        <app-status-badge [status]="asset().status" />
        <button type="button" class="icon-btn" aria-label="Close details" data-testid="panel-close" (click)="close.emit()">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </header>

      <div class="panel__tabs" role="group" aria-label="Sections">
        <button
          type="button"
          data-testid="tab-metrics"
          [attr.aria-pressed]="tab() === 'metrics'"
          (click)="tabChange.emit('metrics')"
        >Metrics</button>
        <button
          type="button"
          data-testid="tab-activity"
          [attr.aria-pressed]="tab() === 'activity'"
          (click)="tabChange.emit('activity')"
        >Activity</button>
        @if (canManage()) {
          <button
            type="button"
            data-testid="tab-settings"
            [attr.aria-pressed]="tab() === 'settings'"
            (click)="tabChange.emit('settings')"
          >Settings</button>
        }
      </div>

      <div class="panel__body">
        @if (tab() === 'settings' && canManage()) {
          <app-edit-asset-panel
            [asset]="asset()"
            (updated)="updated.emit()"
            (deleted)="deleted.emit()"
            (cancel)="tabChange.emit('metrics')"
          />
        } @else if (tab() === 'activity') {
          <app-asset-activity [assetId]="asset().id" />
        } @else {
          <dl class="facts">
            <div><dt>Type</dt><dd>{{ typeLabel() }}</dd></div>
            <div><dt>Address</dt><dd class="mono">{{ asset().ipAddress }}</dd></div>
            <div><dt>SSH user</dt><dd class="mono">{{ asset().username }}</dd></div>
          </dl>

          <div class="strip">
            <app-reading-pulse
              [snapshots]="snapshots()"
              [now]="readings().checkedAt"
              [paused]="asset().status !== 'ACTIVE'"
            />
            <p class="strip__text">
              <span [attr.data-state]="health().level" data-testid="panel-reading">{{ health().text }}</span>
              <span>one mark per minute, last 30</span>
            </p>
          </div>

          <app-metric-chart label="CPU" [points]="cpu()" [activeIndex]="activeIndex()" (activeIndexChange)="activeIndex.set($event)" />
          <app-metric-chart label="Memory" [points]="memory()" [activeIndex]="activeIndex()" (activeIndexChange)="activeIndex.set($event)" />
          <app-metric-chart label="Disk" [points]="disk()" [activeIndex]="activeIndex()" (activeIndexChange)="activeIndex.set($event)" />

          @if (range(); as r) {
            <p class="panel__range">{{ r }}</p>
          }
        }
      </div>
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }
      .panel {
        display: flex;
        flex-direction: column;
        max-height: 100%;
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius);
        background: var(--bg-card);
      }
      .panel__head {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 14px 12px 14px 20px;
      }
      .panel__name {
        flex: 1;
        min-width: 0;
        margin: 0;
        overflow: hidden;
        font-size: 1.125rem;
        font-weight: 600;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .panel__name:focus {
        outline: none;
      }
      .panel__tabs {
        display: flex;
        gap: 24px;
        padding: 0 20px;
        border-bottom: 1px solid var(--border-subtle);
      }
      .panel__tabs button {
        height: 40px;
        margin-bottom: -1px;
        padding: 0;
        border: 0;
        border-bottom: 2px solid transparent;
        background: none;
        color: var(--text-muted);
        font-size: 0.875rem;
      }
      .panel__tabs button:hover {
        color: var(--text-primary);
      }
      .panel__tabs button[aria-pressed='true'] {
        border-bottom-color: var(--accent);
        color: var(--text-primary);
      }
      .panel__body {
        display: flex;
        flex-direction: column;
        gap: 20px;
        overflow-y: auto;
        padding: 18px 20px;
      }
      .facts {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 20px;
        margin: 0;
      }
      .facts dt {
        font-size: 0.8125rem;
        color: var(--text-muted);
      }
      .facts dd {
        margin: 2px 0 0;
        overflow-wrap: anywhere;
        font-size: 0.9375rem;
      }
      .facts .mono {
        font-family: var(--font-mono);
        font-size: 0.875rem;
      }
      .strip__text {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 2px 16px;
        margin: 8px 0 0;
        font-size: 0.8125rem;
        color: var(--text-muted);
      }
      .strip__text [data-state] {
        color: var(--text-secondary);
      }
      .strip__text [data-state='attention'] {
        color: var(--metric-warning);
      }
      /* Covers the list: it reaches the edges of the window */
      @media (max-width: 64rem) {
        .panel {
          min-height: 100%;
          border-width: 0 0 0 1px;
          border-radius: 0;
        }
      }
      .panel__range {
        margin: -4px 0 0;
        font-size: 0.8125rem;
        color: var(--text-muted);
      }
    `,
  ],
})
export class AssetPanelComponent {
  readonly asset = input.required<Asset>();
  readonly readings = input<AssetReadings>(NO_READINGS);
  readonly tab = input<PanelTab>('metrics');
  readonly canManage = input(false);
  readonly tabChange = output<PanelTab>();
  readonly updated = output<void>();
  readonly deleted = output<void>();
  readonly close = output<void>();

  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  /** Reading under the pointer, shared by the three charts. */
  readonly activeIndex = signal<number | null>(null);

  readonly typeLabel = computed(() => ASSET_TYPE_LABELS[this.asset().type]);
  readonly health = computed(() => assetHealth(this.asset(), this.readings()));
  /** Readings without a valid date cannot be placed on a time axis. */
  readonly snapshots = computed(() =>
    (this.readings().snapshots ?? []).filter((s) => !Number.isNaN(Date.parse(s.collectedAt))),
  );

  readonly cpu = computed(() => this.points((s) => s.cpuUsage));
  readonly memory = computed(() => this.points((s) => s.memoryUsage));
  readonly disk = computed(() => this.points((s) => s.diskUsage));

  readonly range = computed(() => {
    const points = this.cpu();
    if (points.length < 2) return null;
    const last = points[points.length - 1];
    const day = new Date(last.time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    return `${points.length} readings, ${day}, ${clockTime(points[0].time)} to ${clockTime(last.time)}`;
  });

  constructor() {
    // Moves keyboard and screen reader users to what they have just opened.
    afterNextRender(() => this.heading().nativeElement.focus({ preventScroll: true }));
  }

  private points(value: (s: MetricSnapshot) => number) {
    return this.snapshots().map((s) => ({ time: Date.parse(s.collectedAt), value: value(s) }));
  }
}
