import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { AuthUser } from '../core/models';
import { BrandMarkComponent } from '../shared/brand-mark.component';

/**
 * Top bar: brand, connection with the API, and the current session. Presentational: it
 * receives the session through inputs and never reads `AuthService`.
 */
@Component({
  selector: 'app-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BrandMarkComponent],
  template: `
    <header class="header" data-testid="dashboard-header">
      <div class="header__inner">
        <app-brand-mark />
        <span
          class="header__connection"
          role="status"
          data-testid="connection-indicator"
          [attr.data-connected]="isConnected()"
        >{{ isConnected() ? 'Connected' : 'Connection lost' }}</span>

        @if (user(); as u) {
          <span class="header__user" data-testid="current-user">
            {{ u.username }} <span class="header__role">{{ roleLabel() }}</span>
          </span>
          <button type="button" class="btn btn--quiet" data-testid="logout-button" (click)="logout.emit()">
            Log out
          </button>
        }
      </div>
    </header>
  `,
  styles: [
    `
      :host {
        position: sticky;
        top: 0;
        z-index: 20;
        display: block;
      }
      .header {
        border-bottom: 1px solid var(--border-subtle);
        background: var(--bg-card);
      }
      .header__inner {
        display: flex;
        align-items: center;
        gap: 20px;
        max-width: 1360px;
        height: var(--topbar-height);
        margin: 0 auto;
        padding: 0 var(--spacing-xl);
      }
      .header__connection {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        margin-right: auto;
        font-size: 0.8125rem;
        color: var(--text-muted);
      }
      .header__connection::before {
        content: '';
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--status-active);
      }
      .header__connection[data-connected='false'] {
        color: var(--metric-warning);
      }
      .header__connection[data-connected='false']::before {
        background: var(--metric-warning);
      }
      .header__user {
        font-size: 0.875rem;
      }
      .header__role {
        margin-left: 4px;
        color: var(--text-muted);
      }
      .btn {
        margin-right: -14px;
      }
      @media (max-width: 40rem) {
        .header__inner {
          gap: 12px;
          padding: 0 var(--spacing-md);
        }
        .header__role {
          display: none;
        }
      }
      @media (max-width: 23rem) {
        .header__user {
          display: none;
        }
      }
    `,
  ],
})
export class HeaderComponent {
  readonly isConnected = input(false);
  readonly user = input<AuthUser | null>(null);
  readonly logout = output<void>();

  readonly roleLabel = computed(() => (this.user()?.role === 'ADMIN' ? 'Administrator' : 'Read only'));
}
