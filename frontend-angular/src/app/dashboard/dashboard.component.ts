import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { filter, skipWhile, Subscription, take } from 'rxjs';

import { environment } from '../../environments/environment';
import { AssetCardComponent } from '../assets/asset-card.component';
import { AssetPanelComponent, PanelTab } from '../assets/asset-panel.component';
import { CreateAssetModalComponent } from '../assets/create-asset-modal.component';
import { ApiError } from '../core/api-error';
import { AssetService } from '../core/asset.service';
import { AuthService } from '../core/auth.service';
import { ASSET_TYPE_LABELS, ASSET_TYPES, Asset, AssetType, AuthUser } from '../core/models';
import { assetHealth, byUrgency, fleetSentence } from '../fleet/asset-health';
import { FleetFilter, matchesFilter, NO_FILTER } from '../fleet/fleet-filter';
import { FleetReadings } from '../fleet/fleet-readings';
import { FleetSummaryComponent } from '../fleet/fleet-summary.component';
import { HeaderComponent } from './header.component';

/** Asset-list refresh cadence (milliseconds). Suppressed while a form is open. */
const REFRESH_INTERVAL_MS = 60_000;
const CONFIRMATION_MS = 5_000;

export function canManageAssets(user: AuthUser | null, authRequired: boolean): boolean {
  return !authRequired || user?.role === 'ADMIN';
}

/**
 * Composition root of the dashboard. It owns the asset list, the filters, which asset is
 * open and in which tab, and the messages. Readings live in `FleetReadings`.
 *
 * The list is refreshed every minute except while a form is open, so a refresh never
 * overwrites what the user is typing. ADMIN users can manage assets; VIEWER users only read.
 */
@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AssetCardComponent,
    AssetPanelComponent,
    CreateAssetModalComponent,
    FleetSummaryComponent,
    HeaderComponent,
  ],
  providers: [FleetReadings],
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <app-header [isConnected]="isConnected()" [user]="user()" (logout)="onLogout()" />

    <main class="page">
      <div class="page__title">
        <div>
          <h1>Infrastructure</h1>
          @if (assets().length > 0) {
            <p data-testid="fleet-sentence">{{ sentence() }}</p>
          }
        </div>
        @if (canManage()) {
          <button type="button" class="btn btn--primary" data-testid="add-asset-button" (click)="openCreateModal()">
            <svg viewBox="0 0 16 16" width="14" height="14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
              <path d="M8 2v12M2 8h12" />
            </svg>
            Add asset
          </button>
        }
      </div>

      @if (dashboardError() && (isConnected() || assets().length > 0)) {
        <p class="notice" data-testid="dashboard-error" role="alert">{{ dashboardError() }}</p>
      }

      @if (assets().length > 0) {
        <app-fleet-summary
          [levels]="levels()"
          [selected]="filter().level"
          (selectedChange)="patchFilter({ level: $event })"
        />

        <div class="filters">
          <label class="filters__search">
            <span class="visually-hidden">Search by name or address</span>
            <input
              #search
              type="search"
              class="control"
              placeholder="Search by name or address"
              data-testid="search-input"
              [value]="filter().text"
              (input)="patchFilter({ text: search.value })"
            />
            <kbd aria-hidden="true">/</kbd>
          </label>
          <div class="filters__types" role="group" aria-label="Filter by type">
            @for (option of typeOptions; track option.type) {
              <button
                type="button"
                [attr.data-testid]="'type-' + option.type"
                [attr.aria-pressed]="filter().type === option.type"
                (click)="patchFilter({ type: option.type })"
              >{{ option.label }}</button>
            }
          </div>
        </div>

        <div #fleet class="fleet" [attr.data-open]="selected() !== null">
          @if (visible().length > 0) {
            <div class="fleet__list">
              @for (item of visible(); track item.asset.id) {
                <app-asset-card
                  [asset]="item.asset"
                  [readings]="readings.of(item.asset.id)"
                  [isSelected]="item.asset.id === selection()?.assetId"
                  [canManage]="canManage()"
                  (open)="openAsset(item.asset.id, 'metrics')"
                  (edit)="openAsset(item.asset.id, 'settings')"
                />
              }
            </div>
          } @else {
            <div class="empty" data-testid="no-matches">
              <p>No asset matches these filters.</p>
              <button type="button" class="btn" data-testid="clear-filters" (click)="clearFilters()">
                Clear filters
              </button>
            </div>
          }

          <!-- One panel instance per asset: see AssetPanelComponent. -->
          @for (asset of selected() ? [selected()!] : []; track asset.id) {
            <div class="fleet__backdrop" (click)="closePanel()"></div>
            <app-asset-panel
              class="fleet__panel"
              [asset]="asset"
              [readings]="readings.of(asset.id)"
              [tab]="selection()!.tab"
              [canManage]="canManage()"
              (tabChange)="openAsset(asset.id, $event)"
              (updated)="onUpdated(asset)"
              (deleted)="onDeleted(asset)"
              (close)="closePanel()"
            />
          }
        </div>
      } @else if (!isLoaded()) {
        <div class="fleet__list" data-testid="loading-state" aria-busy="true">
          <span class="visually-hidden" role="status">Loading assets…</span>
          @for (i of [1, 2, 3, 4]; track i) {
            <div class="skeleton"></div>
          }
        </div>
      } @else if (isConnected()) {
        <div class="empty" data-testid="empty-state">
          @if (canManage()) {
            <p>No assets yet. Add the first one to start monitoring it.</p>
            <button type="button" class="btn" (click)="openCreateModal()">Add asset</button>
          } @else {
            <p>No assets are currently available.</p>
          }
        </div>
      } @else {
        <div class="empty" data-testid="load-failed">
          <p>The server is not answering, so the asset list could not be loaded.</p>
          <button type="button" class="btn" data-testid="retry-button" (click)="retry()">Try again</button>
        </div>
      }
    </main>

    <div class="toast-area" role="status">
      @if (confirmation()) {
        <p class="toast" data-testid="confirmation">{{ confirmation() }}</p>
      }
    </div>

    <app-create-asset-modal
      [isOpen]="isCreateModalOpen()"
      (close)="closeCreateModal()"
      (created)="onCreated($event)"
    />
  `,
  styleUrls: ['../shared/page.css', './dashboard.component.css'],
})
export class DashboardComponent implements OnInit, OnDestroy {
  private readonly assetService = inject(AssetService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  readonly readings = inject(FleetReadings);

  readonly assets = signal<Asset[]>([]);
  readonly isLoaded = signal(false);
  readonly isConnected = signal(true);
  readonly isCreateModalOpen = signal(false);
  readonly selection = signal<{ assetId: string; tab: PanelTab } | null>(null);
  readonly filter = signal<FleetFilter>(NO_FILTER);
  readonly confirmation = signal<string | null>(null);
  readonly dashboardError = signal<string | null>(null);
  readonly user = signal<AuthUser | null>(null);
  readonly canManage = signal(false);

  readonly items = computed(() =>
    this.assets()
      .map((asset) => ({ asset, health: assetHealth(asset, this.readings.of(asset.id)) }))
      .sort(byUrgency),
  );
  readonly visible = computed(() => this.items().filter((item) => matchesFilter(item, this.filter())));
  readonly levels = computed(() => this.items().map((item) => item.health.level));
  readonly sentence = computed(() => fleetSentence(this.levels()));
  /** The open asset, if it still exists after the last refresh. */
  readonly selected = computed(
    () => this.assets().find((asset) => asset.id === this.selection()?.assetId) ?? null,
  );

  readonly typeOptions: readonly { type: AssetType | 'all'; label: string }[] = [
    { type: 'all', label: 'All types' },
    ...ASSET_TYPES.map((type) => ({ type, label: `${ASSET_TYPE_LABELS[type]}s` })),
  ];

  private readonly search = viewChild<ElementRef<HTMLInputElement>>('search');
  private readonly fleet = viewChild<ElementRef<HTMLElement>>('fleet');
  private readonly subscriptions = new Subscription();
  private intervalId?: ReturnType<typeof setInterval>;
  private confirmationTimer?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    this.subscriptions.add(
      this.assetService.assets$.subscribe((list) => {
        this.assets.set(list ?? []);
        this.readings.track((list ?? []).map((asset) => asset.id));
        this.isConnected.set(true);
        this.dashboardError.set(null);
      }),
    );

    // The list starts empty, so "no assets" is only true after the first request ends.
    this.subscriptions.add(
      this.assetService.loading$
        .pipe(
          skipWhile((loading) => !loading),
          filter((loading) => !loading),
          take(1),
        )
        .subscribe(() => this.isLoaded.set(true)),
    );

    this.subscriptions.add(
      this.authService.user$.subscribe((user) => {
        this.canManage.set(canManageAssets(user, environment.authRequired));
        this.user.set(user);
      }),
    );

    this.subscriptions.add(this.assetService.error$.subscribe((err) => this.onApiError(err)));

    this.assetService.refresh();
    this.intervalId = setInterval(() => this.maybeRefresh(), REFRESH_INTERVAL_MS);
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    clearInterval(this.intervalId);
    clearTimeout(this.confirmationTimer);
  }

  openCreateModal(): void {
    this.isCreateModalOpen.set(true);
  }

  closeCreateModal(): void {
    this.isCreateModalOpen.set(false);
  }

  onCreated(message: string): void {
    this.isCreateModalOpen.set(false);
    this.confirm(message);
  }

  /** Only one asset can be open, so there is never more than one form. */
  openAsset(assetId: string, tab: PanelTab): void {
    const wasOpen = this.selection() !== null;
    this.selection.set({ assetId, tab });
    if (!wasOpen) this.showFleet();
  }

  closePanel(): void {
    const id = this.selection()?.assetId;
    this.selection.set(null);
    // Returns the focus to the card that opened the panel.
    if (id) document.getElementById(`asset-${id}`)?.focus({ preventScroll: true });
  }

  /** Stays in the settings: each section is saved on its own, and others may be half-written. */
  onUpdated(asset: Asset): void {
    this.confirm(`${asset.name} updated`);
  }

  onDeleted(asset: Asset): void {
    this.selection.set(null);
    this.confirm(`${asset.name} deleted`);
  }

  patchFilter(change: Partial<FleetFilter>): void {
    this.filter.update((current) => ({ ...current, ...change }));
  }

  clearFilters(): void {
    this.filter.set(NO_FILTER);
  }

  retry(): void {
    this.assetService.refresh();
  }

  onLogout(): void {
    this.authService.logout();
    this.router.navigateByUrl('/login');
  }

  /** "/" goes to the search box and Escape closes the panel. */
  onKey(event: KeyboardEvent): void {
    if (this.isCreateModalOpen()) return;
    const typing = (event.target as HTMLElement | null)?.matches?.('input, select, textarea');
    if (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey) {
      const search = this.search();
      if (!search) return;
      event.preventDefault();
      search.nativeElement.focus();
    }
    if (event.key === 'Escape' && !typing && this.selection()?.tab !== 'settings') this.closePanel();
  }

  private onApiError(err: ApiError): void {
    // A rejected request (a duplicate address, for example) does not mean the server is down.
    const unreachable = err.status === 0 || err.status >= 500;
    if (unreachable) this.isConnected.set(false);
    this.dashboardError.set(
      unreachable ? 'The server is not answering. You are seeing the last data received.' : err.message,
    );
  }

  /** Scrolls past the summary, so the panel has the whole height of the window. */
  private showFleet(): void {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.fleet()?.nativeElement.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  }

  private confirm(message: string): void {
    this.confirmation.set(message);
    clearTimeout(this.confirmationTimer);
    this.confirmationTimer = setTimeout(() => this.confirmation.set(null), CONFIRMATION_MS);
  }

  private isFormOpen(): boolean {
    return this.isCreateModalOpen() || (this.selected() !== null && this.selection()?.tab === 'settings');
  }

  private maybeRefresh(): void {
    if (!this.isFormOpen()) this.assetService.refresh();
  }
}
