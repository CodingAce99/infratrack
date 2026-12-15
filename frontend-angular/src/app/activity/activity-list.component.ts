import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { ActivityEntry } from '../core/models';
import { clockTime } from '../metrics/metric-chart-scale';
import { activityActor, activityTitle, activityValue, byDay, duration } from './activity-text';

/** Activity grouped by day. In the panel of an asset, `showAsset` hides its repeated name. */
@Component({
  selector: 'app-activity-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (day of days(); track day.label) {
      <section class="day" data-testid="activity-day">
        <h2>{{ day.label }}</h2>
        <ol [attr.data-asset]="showAsset()">
          @for (entry of day.entries; track $index) {
            <li data-testid="activity-entry" [attr.data-type]="entry.type">
              <time [attr.datetime]="entry.occurredAt">{{ time(entry) }}</time>
              @if (showAsset()) {
                <span class="asset">{{ entry.assetName }}</span>
              }
              <span class="what">
                <span class="what__title">{{ title(entry) }}</span>
                @if (value(entry, entry.newValue); as current) {
                  <span class="what__detail" [class.mono]="entry.type !== 'STATUS_CHANGED'">
                    @if (value(entry, entry.previousValue); as previous) {
                      {{ previous }} <span aria-hidden="true">→</span><span class="visually-hidden">to</span>
                    }
                    {{ current }}
                  </span>
                }
                @if (entry.downtimeSeconds !== null) {
                  <span class="what__detail">after {{ duration(entry.downtimeSeconds) }} without readings</span>
                }
              </span>
              <span class="who">{{ actor(entry) }}</span>
            </li>
          }
        </ol>
      </section>
    }
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-lg);
      }
      h2 {
        margin: 0 0 var(--spacing-sm);
        font-size: 0.875rem;
        font-weight: 500;
        color: var(--text-secondary);
      }
      ol {
        margin: 0;
        padding: 0;
        overflow: hidden;
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius);
        background: var(--bg-card);
        list-style: none;
      }
      li {
        display: grid;
        grid-template-columns: 3.5rem minmax(0, 1fr) 7rem;
        align-items: baseline;
        gap: 2px var(--spacing-md);
        padding: 12px 20px;
        font-size: 0.9375rem;
      }
      ol[data-asset='true'] li {
        grid-template-columns: 3.5rem minmax(0, 14rem) minmax(0, 1fr) 7rem;
      }
      li + li {
        border-top: 1px solid var(--border-subtle);
      }
      time,
      .mono {
        font-family: var(--font-mono);
        font-size: 0.875rem;
      }
      time,
      .who {
        color: var(--text-muted);
      }
      .asset {
        overflow: hidden;
        font-weight: 500;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .what {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 0 12px;
        min-width: 0;
      }
      .what__detail {
        overflow-wrap: anywhere;
        color: var(--text-secondary);
      }
      /* Colour only for what monitoring finds: a change made by someone is not an alarm. */
      li[data-type='STOPPED_REPORTING'] .what__title {
        color: var(--metric-warning);
      }
      li[data-type='RESUMED_REPORTING'] .what__title {
        color: var(--status-active);
      }
      .who {
        overflow: hidden;
        font-size: 0.875rem;
        text-align: right;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      @media (max-width: 40rem) {
        li,
        ol[data-asset='true'] li {
          grid-template-columns: 3.25rem minmax(0, 1fr) auto;
          gap: 2px 12px;
          padding: 12px var(--spacing-md);
        }
        ol[data-asset='true'] .what {
          grid-row: 2;
          grid-column: 2 / -1;
        }
      }
    `,
  ],
})
export class ActivityListComponent {
  readonly entries = input.required<readonly ActivityEntry[]>();
  readonly showAsset = input(true);

  readonly days = computed(() => byDay(this.entries(), new Date()));

  readonly title = activityTitle;
  readonly value = activityValue;
  readonly actor = activityActor;
  readonly duration = duration;

  time(entry: ActivityEntry): string {
    return clockTime(Date.parse(entry.occurredAt));
  }
}
