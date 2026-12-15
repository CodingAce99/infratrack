import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';

import { ACTIVITY_LIMIT, ActivityService } from '../core/activity.service';
import { AuthService } from '../core/auth.service';
import { ActivityEntry } from '../core/models';
import { HeaderComponent } from '../dashboard/header.component';
import { ActivityListComponent } from './activity-list.component';
import { ActivityKind, activityKind } from './activity-text';

/** What happened to the infrastructure: changes made by people and what monitoring found. */
@Component({
  selector: 'app-activity',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ActivityListComponent, HeaderComponent],
  template: `
    <app-header [isConnected]="!failed()" [user]="user()" (logout)="onLogout()" />

    <main class="page">
      <div class="page__title">
        <div>
          <h1>Activity</h1>
          <p>Changes made by users, and the interruptions found by monitoring.</p>
        </div>
      </div>

      @if (failed() && entries()) {
        <p class="notice" role="alert" data-testid="activity-stale">
          The server is not answering. You are seeing the last data received.
        </p>
      }

      @if (entries(); as all) {
        @if (all.length > 0) {
          <div class="filters">
            <label class="filters__search">
              <span class="visually-hidden">Search by asset name</span>
              <input
                #search
                type="search"
                class="control"
                placeholder="Search by asset name"
                data-testid="activity-search"
                [value]="text()"
                (input)="text.set(search.value)"
              />
            </label>
            <div class="filters__types" role="group" aria-label="Filter by kind of activity">
              @for (option of kinds; track option.kind) {
                <button
                  type="button"
                  [attr.data-testid]="'kind-' + option.kind"
                  [attr.aria-pressed]="kind() === option.kind"
                  (click)="kind.set(option.kind)"
                >{{ option.label }}</button>
              }
            </div>
          </div>

          @if (visible().length > 0) {
            <app-activity-list [entries]="visible()" />
          } @else {
            <div class="empty" data-testid="no-activity-matches">
              <p>No activity matches these filters.</p>
              <button type="button" class="btn" data-testid="clear-activity-filters" (click)="clearFilters()">
                Clear filters
              </button>
            </div>
          }
          @if (all.length >= limit) {
            <p class="page__note" data-testid="activity-limit">Only the last {{ limit }} entries are available here.</p>
          }
        } @else {
          <div class="empty" data-testid="activity-empty">
            <p>Nothing has happened yet. Changes and interruptions will appear here.</p>
          </div>
        }
      } @else if (failed()) {
        <div class="empty" role="alert" data-testid="activity-failed">
          <p>The server is not answering, so the activity could not be loaded. Trying again shortly.</p>
        </div>
      } @else {
        <p class="page__note" role="status" data-testid="activity-loading">Loading activity…</p>
      }
    </main>
  `,
  styleUrl: '../shared/page.css',
})
export class ActivityComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly limit = ACTIVITY_LIMIT;
  readonly kinds: readonly { kind: ActivityKind | 'all'; label: string }[] = [
    { kind: 'all', label: 'All activity' },
    { kind: 'change', label: 'Changes' },
    { kind: 'availability', label: 'Availability' },
  ];

  readonly user = toSignal(this.authService.user$, { initialValue: null });
  /** The last entries received, or null until the first answer. */
  readonly entries = signal<ActivityEntry[] | null>(null);
  readonly failed = signal(false);
  readonly kind = signal<ActivityKind | 'all'>('all');
  readonly text = signal('');

  readonly visible = computed(() => {
    const text = this.text().trim().toLowerCase();
    return (this.entries() ?? []).filter(
      (entry) =>
        (this.kind() === 'all' || activityKind(entry) === this.kind()) &&
        entry.assetName.toLowerCase().includes(text),
    );
  });

  constructor() {
    inject(ActivityService)
      .latest$()
      .pipe(takeUntilDestroyed())
      .subscribe((entries) => {
        this.failed.set(entries === null);
        if (entries) this.entries.set(entries);
      });
  }

  clearFilters(): void {
    this.kind.set('all');
    this.text.set('');
  }

  onLogout(): void {
    this.authService.logout();
    this.router.navigateByUrl('/login');
  }
}
