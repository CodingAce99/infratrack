import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { ASSET_TYPE_LABELS, Asset } from '../core/models';
import { assetHealth } from '../fleet/asset-health';
import { AssetReadings, NO_READINGS } from '../fleet/fleet-readings';
import { MetricTileComponent } from '../metrics/metric-tile.component';
import { ReadingPulseComponent } from '../metrics/reading-pulse.component';
import { AssetTypeIconComponent } from './asset-type-icon.component';
import { StatusBadgeComponent } from './status-badge.component';

/**
 * Summary of one asset. Presentational: the dashboard passes the readings in and decides
 * what to open. The name is the real button; its click area covers the whole card.
 */
@Component({
  selector: 'app-asset-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AssetTypeIconComponent, MetricTileComponent, ReadingPulseComponent, StatusBadgeComponent],
  template: `
    <article
      class="card"
      data-testid="asset-card"
      [attr.data-level]="health().level"
      [attr.data-selected]="isSelected()"
    >
      <header class="card__head">
        <app-asset-type-icon [type]="asset().type" />
        <div class="card__title">
          <h2 class="card__name">
            <button
              type="button"
              class="card__open"
              data-testid="open-button"
              [id]="'asset-' + asset().id"
              [attr.aria-expanded]="isSelected()"
              (click)="open.emit()"
            ><span data-testid="asset-name">{{ asset().name }}</span></button>
          </h2>
          <p class="card__meta">{{ typeLabel() }} · <span>{{ asset().ipAddress }}</span></p>
        </div>
        <app-status-badge [status]="asset().status" />
        @if (canManage()) {
          <button
            type="button"
            class="icon-btn card__edit"
            data-testid="edit-button"
            [attr.aria-label]="'Edit ' + asset().name"
            title="Edit"
            (click)="edit.emit()"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 20l.9-4L16.6 4.3a1.9 1.9 0 0 1 2.7 0l.4.4a1.9 1.9 0 0 1 0 2.7L8 19.1 4 20zM14.5 6.5l3 3" />
            </svg>
          </button>
        }
      </header>

      <div class="card__metrics">
        <app-metric-tile label="CPU" [series]="cpu()" />
        <app-metric-tile label="Memory" [series]="memory()" />
        <app-metric-tile label="Disk" [series]="disk()" />
      </div>

      <footer class="card__foot">
        <app-reading-pulse
          [snapshots]="snapshots()"
          [now]="readings().checkedAt"
          [paused]="asset().status !== 'ACTIVE'"
        />
        <p class="card__reading" [attr.data-state]="health().level" data-testid="reading-status">
          @if (health().level === 'attention') {
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 4 2.8 19.5h18.4L12 4zM12 10v4.5M12 17h.01" />
            </svg>
          }
          {{ health().text }}
        </p>
      </footer>
    </article>
  `,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }
      .card {
        position: relative;
        /* Keeps the z-index of the edit button inside the card */
        isolation: isolate;
        display: flex;
        flex-direction: column;
        gap: 18px;
        height: 100%;
        padding: 18px 20px;
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius);
        background: var(--bg-card);
        transition: border-color 0.15s ease, background-color 0.15s ease;
      }
      .card:hover {
        border-color: var(--border-strong);
        background: var(--bg-card-hover);
      }
      .card[data-level='attention'] {
        border-color: color-mix(in srgb, var(--metric-warning) 40%, var(--border-subtle));
      }
      .card[data-selected='true'] {
        border-color: var(--accent);
      }
      .card__head {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .card__title {
        flex: 1;
        min-width: 0;
      }
      .card__name {
        margin: 0;
        font-size: 1rem;
        font-weight: 600;
        line-height: 1.3;
      }
      .card__open {
        display: block;
        max-width: 100%;
        overflow: hidden;
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        font-weight: inherit;
        text-align: left;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .card__open::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: var(--radius);
      }
      .card__open:focus-visible {
        outline: none;
      }
      .card__open:focus-visible::after {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
      }
      .card__meta {
        margin: 1px 0 0;
        overflow: hidden;
        font-size: 0.8125rem;
        color: var(--text-muted);
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .card__meta span {
        font-family: var(--font-mono);
      }
      .card__edit {
        position: relative;
        z-index: 1;
        margin-right: -8px;
      }
      .card__metrics {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 20px;
      }
      .card[data-level='paused'] .card__metrics {
        opacity: 0.72;
      }
      .card__foot {
        display: grid;
        gap: 10px;
        margin-top: auto;
        padding-top: 16px;
        border-top: 1px solid var(--border-subtle);
      }
      .card__reading {
        display: flex;
        align-items: center;
        gap: 6px;
        margin: 0;
        font-size: 0.8125rem;
        color: var(--text-secondary);
      }
      .card__reading[data-state='attention'] {
        color: var(--metric-warning);
      }
      @media (max-width: 40rem) {
        .card {
          padding: 16px;
        }
        .card__metrics {
          gap: 14px;
        }
      }
    `,
  ],
})
export class AssetCardComponent {
  readonly asset = input.required<Asset>();
  readonly readings = input<AssetReadings>(NO_READINGS);
  readonly isSelected = input(false);
  readonly canManage = input(true);
  readonly open = output<void>();
  readonly edit = output<void>();

  readonly snapshots = computed(() => this.readings().snapshots ?? []);
  readonly health = computed(() => assetHealth(this.asset(), this.readings()));
  readonly typeLabel = computed(() => ASSET_TYPE_LABELS[this.asset().type]);

  readonly cpu = computed(() => this.snapshots().map((s) => s.cpuUsage));
  readonly memory = computed(() => this.snapshots().map((s) => s.memoryUsage));
  readonly disk = computed(() => this.snapshots().map((s) => s.diskUsage));
}
