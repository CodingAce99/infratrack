import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { MetricSnapshot } from '../core/models';
import { PULSE_MINUTES, readingPulse } from './reading-pulse';

/**
 * One mark per minute: did the reading arrive? Infratrack checks each active asset
 * once a minute, so a gap here is a minute in which the host did not answer.
 */
@Component({
  selector: 'app-reading-pulse',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pulse" role="img" [attr.aria-label]="summary()" [title]="summary()" data-testid="reading-pulse">
      @for (tick of ticks(); track $index) {
        <span class="pulse__tick" [attr.data-tick]="tick"></span>
      }
    </div>
  `,
  styles: [
    `
      .pulse {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        height: 16px;
      }
      .pulse__tick {
        width: 3px;
        height: 3px;
        border-radius: 1px;
        background: var(--border-strong);
      }
      .pulse__tick[data-tick='received'] {
        height: 16px;
        background: var(--text-secondary);
      }
      .pulse__tick[data-tick='missed'] {
        height: 7px;
        background: var(--metric-warning);
      }
      :host([data-paused='true']) .pulse__tick[data-tick='missed'] {
        height: 3px;
        background: var(--border-strong);
      }
    `,
  ],
  host: { '[attr.data-paused]': 'paused()' },
})
export class ReadingPulseComponent {
  readonly snapshots = input.required<readonly MetricSnapshot[]>();
  readonly now = input.required<number>();
  /** A paused asset is not expected to report, so its gaps are not a problem. */
  readonly paused = input(false);

  readonly ticks = computed(() => readingPulse(this.snapshots(), this.now()));
  readonly summary = computed(() => {
    const received = this.ticks().filter((t) => t === 'received').length;
    return `Readings received in ${received} of the last ${PULSE_MINUTES} minutes`;
  });
}
