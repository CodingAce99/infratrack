import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Logo: three marks of the reading strip, next to the product name. */
@Component({
  selector: 'app-brand-mark',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 18 18" width="18" height="18" fill="var(--accent)" aria-hidden="true">
      <rect x="1" y="5.5" width="3.5" height="7" rx="1" />
      <rect x="7.25" y="1" width="3.5" height="16" rx="1" />
      <rect x="13.5" y="5.5" width="3.5" height="7" rx="1" />
    </svg>
    <span data-testid="brand">Infratrack</span>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        font-size: 1rem;
        font-weight: 600;
      }
      svg {
        flex: none;
      }
    `,
  ],
})
export class BrandMarkComponent {}
