import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { AssetType } from '../core/models';

/** Line icon for an asset type. Decorative: the type is always written next to it. */
@Component({
  selector: 'app-asset-type-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
      @switch (type()) {
        @case ('SERVER') {
          <rect x="3.5" y="4" width="17" height="7" rx="1.5" />
          <rect x="3.5" y="13" width="17" height="7" rx="1.5" />
          <path d="M7 7.5h.01M7 16.5h.01M11 7.5h6M11 16.5h6" />
        }
        @case ('ROUTER') {
          <rect x="3" y="13" width="18" height="7" rx="1.5" />
          <path d="M7 16.5h.01M10.5 16.5h.01M16 13V9.5M12.8 7.2a4.5 4.5 0 0 1 6.4 0M10.5 4.8a7.8 7.8 0 0 1 11 0" />
        }
        @case ('IOT_DEVICE') {
          <rect x="7" y="7" width="10" height="10" rx="1.5" />
          <path d="M10 7V3.5M14 7V3.5M10 20.5V17M14 20.5V17M7 10H3.5M7 14H3.5M20.5 10H17M20.5 14H17" />
        }
      }
    </svg>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        flex: none;
        color: var(--text-secondary);
      }
      svg {
        width: 22px;
        height: 22px;
        stroke-width: 1.5;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
    `,
  ],
})
export class AssetTypeIconComponent {
  readonly type = input.required<AssetType>();
}
