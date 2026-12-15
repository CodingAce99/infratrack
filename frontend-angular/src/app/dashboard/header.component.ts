import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { RouterLink, RouterLinkActive } from '@angular/router';

import { AuthUser } from '../core/models';
import { BrandMarkComponent } from '../shared/brand-mark.component';

/**
 * Top bar: brand, pages, connection with the API, and the current session. Presentational: it
 * receives the session through inputs and never reads `AuthService`.
 */
@Component({
  selector: 'app-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BrandMarkComponent, RouterLink, RouterLinkActive],
  template: `
    <header class="header" data-testid="dashboard-header">
      <div class="header__inner">
        <app-brand-mark />
        <nav class="header__nav" aria-label="Main">
          <a
            routerLink="/"
            routerLinkActive="is-current"
            ariaCurrentWhenActive="page"
            [routerLinkActiveOptions]="{ exact: true }"
            data-testid="nav-infrastructure"
          >Infrastructure</a>
          <a
            routerLink="/activity"
            routerLinkActive="is-current"
            ariaCurrentWhenActive="page"
            data-testid="nav-activity"
          >Activity</a>
        </nav>
        <span
          class="header__connection"
          role="status"
          data-testid="connection-indicator"
          [attr.data-connected]="isConnected()"
        ><span class="header__connection-text">{{ isConnected() ? 'Connected' : 'Connection lost' }}</span></span>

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
      .header__nav {
        display: flex;
        align-self: stretch;
        gap: 22px;
        margin-right: auto;
        margin-left: 12px;
      }
      .header__nav a {
        display: flex;
        align-items: center;
        border-bottom: 2px solid transparent;
        border-top: 2px solid transparent;
        color: var(--text-muted);
        font-size: 0.875rem;
        text-decoration: none;
      }
      .header__nav a:hover {
        color: var(--text-primary);
      }
      .header__nav a.is-current {
        border-bottom-color: var(--accent);
        color: var(--text-primary);
      }
      .header__connection {
        display: inline-flex;
        align-items: center;
        gap: 7px;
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
        .header__nav {
          gap: 16px;
          margin-left: 0;
        }
        .header__user {
          display: none;
        }
        /* The dot stays; the words are still read by screen readers */
        .header__connection-text {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
        }
      }
      @media (max-width: 26rem) {
        app-brand-mark {
          width: 18px;
          overflow: hidden;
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
