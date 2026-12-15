import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { ASSET_STATUS_LABELS, AssetStatus } from '../core/models';

/**
 * Configured status of an asset. The dot differs in shape as well as colour
 * (full, half, empty), so the status never depends on colour alone.
 */
@Component({
  selector: 'app-status-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="status-badge" [attr.data-status]="status()" data-testid="status-badge">
      <span class="status-badge__dot" aria-hidden="true"></span>{{ label() }}
    </span>
  `,
  styles: [
    `
      .status-badge {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        font-size: 0.8125rem;
        white-space: nowrap;
        color: var(--text-secondary);
      }
      .status-badge__dot {
        width: 9px;
        height: 9px;
        border: 1.5px solid var(--status-neutral);
        border-radius: 50%;
      }
      [data-status='ACTIVE'] .status-badge__dot {
        border-color: var(--status-active);
        background: var(--status-active);
      }
      [data-status='MAINTENANCE'] .status-badge__dot {
        background: linear-gradient(90deg, var(--status-neutral) 50%, transparent 50%);
      }
    `,
  ],
})
export class StatusBadgeComponent {
  readonly status = input.required<AssetStatus>();
  readonly label = computed(() => ASSET_STATUS_LABELS[this.status()]);
}
