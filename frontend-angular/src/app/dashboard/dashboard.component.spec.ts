import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { BehaviorSubject, of, Subject } from 'rxjs';

import { canManageAssets, DashboardComponent } from './dashboard.component';
import { AuthService } from '../core/auth.service';
import { AssetService } from '../core/asset.service';
import { ApiError } from '../core/api-error';
import { AuthUser } from '../core/models';
import { Asset, AssetServiceMock } from '../testing/asset-service.mock';
import { MetricService } from '../core/metric.service';
import { ACTIVITY_SERVICE_PROVIDER } from '../testing/activity-service.mock';
import { MetricServiceMock } from '../testing/metric-service.mock';

describe('DashboardComponent', () => {
  let assetService: AssetServiceMock;
  let authService: { logout: jasmine.Spy };
  let router: { navigateByUrl: jasmine.Spy };
  let metricService: MetricServiceMock;
  let assetsSubject: Subject<Asset[]>;
  let errorSubject: Subject<ApiError>;
  let userSubject: BehaviorSubject<AuthUser | null>;

  function setup() {
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(async () => {
    assetsSubject = new Subject<Asset[]>();
    errorSubject = new Subject<ApiError>();
    userSubject = new BehaviorSubject<AuthUser | null>({
      username: 'admin',
      role: 'ADMIN',
    });
    authService = {
      logout: jasmine.createSpy('logout'),
    };

    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        { provide: AssetService, useClass: AssetServiceMock },
        { provide: MetricService, useClass: MetricServiceMock },
        {
          provide: AuthService,
          useValue: {
            user$: userSubject.asObservable(),
            logout: authService.logout,
          },
        },
        provideRouter([]),
        ACTIVITY_SERVICE_PROVIDER,
      ],
    }).compileComponents();

    router = { navigateByUrl: spyOn(TestBed.inject(Router), 'navigateByUrl') };
    assetService = TestBed.inject(AssetService) as unknown as AssetServiceMock;
    metricService = TestBed.inject(MetricService) as unknown as MetricServiceMock;

    // Wire the service streams the dashboard subscribes to.
    (assetService as unknown as Record<string, unknown>)['assets$'] =
      assetsSubject.asObservable();
    (assetService as unknown as Record<string, unknown>)['error$'] =
      errorSubject.asObservable();
  });

  function emitAssets(list: Asset[]): void {
    assetsSubject.next(list);
  }

  it('renders the Header and an empty state when there are no assets', () => {
    const fixture = setup();
    emitAssets([]);
    fixture.detectChanges();

    expect(
      fixture.debugElement.query(By.css('[data-testid="dashboard-header"]')),
    ).not.toBeNull();
    expect(
      fixture.debugElement.query(By.css('[data-testid="empty-state"]')),
    ).not.toBeNull();
  });

  it('renders an asset card for each emitted asset', () => {
    const fixture = setup();
    emitAssets([
      {
        id: 'a-1',
        name: 'web-01',
        type: 'SERVER',
        ipAddress: '1.1.1.1',
        status: 'ACTIVE',
        username: 'u',
      },
      {
        id: 'a-2',
        name: 'web-02',
        type: 'SERVER',
        ipAddress: '2.2.2.2',
        status: 'INACTIVE',
        username: 'u',
      },
    ]);
    fixture.detectChanges();

    const cards = fixture.debugElement.queryAll(
      By.css('[data-testid="asset-card"]'),
    );
    expect(cards.length).toBe(2);
  });

  it('opens the create modal when the header add button is clicked', () => {
    const fixture = setup();
    emitAssets([]);
    fixture.detectChanges();

    fixture.debugElement
      .query(By.css('[data-testid="add-asset-button"]'))
      .nativeElement.click();
    fixture.detectChanges();

    expect(
      fixture.debugElement.query(By.css('[data-testid="create-modal"]')),
    ).not.toBeNull();
  });

  it('closes the modal and shows a visible confirmation on a successful create', () => {
    const fixture = setup();
    emitAssets([]);
    fixture.detectChanges();

    assetService.createAsset.and.callFake(() => {
      // Simulate the service refreshing + emitting the new list.
      const created: Asset = {
        id: 'a-9',
        name: 'new',
        type: 'SERVER',
        ipAddress: '9.9.9.9',
        status: 'ACTIVE',
        username: 'u',
      };
      emitAssets([created]);
      return of(created);
    });

    fixture.debugElement
      .query(By.css('[data-testid="add-asset-button"]'))
      .nativeElement.click();
    fixture.detectChanges();

    // Fill a valid form and submit (delegates to modal).
    const name = fixture.debugElement.query(
      By.css('[data-testid="form-name"]'),
    ).nativeElement as HTMLInputElement;
    name.value = 'new';
    name.dispatchEvent(new Event('input'));

    const type = fixture.debugElement.query(
      By.css('[data-testid="form-type"]'),
    ).nativeElement as HTMLSelectElement;
    type.value = 'SERVER';
    type.dispatchEvent(new Event('change'));

    const ip = fixture.debugElement.query(
      By.css('[data-testid="form-ip"]'),
    ).nativeElement as HTMLInputElement;
    ip.value = '9.9.9.9';
    ip.dispatchEvent(new Event('input'));

    const user = fixture.debugElement.query(
      By.css('[data-testid="form-username"]'),
    ).nativeElement as HTMLInputElement;
    user.value = 'u';
    user.dispatchEvent(new Event('input'));

    const pw = fixture.debugElement.query(
      By.css('[data-testid="form-password"]'),
    ).nativeElement as HTMLInputElement;
    pw.value = 'p';
    pw.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    fixture.debugElement.query(
      By.css('[data-testid="modal-submit"]'),
    ).nativeElement.click();
    fixture.detectChanges();

    // Modal must close.
    expect(
      fixture.debugElement.query(By.css('[data-testid="create-modal"]')),
    ).toBeNull();
    // Visible confirmation must appear.
    const confirm = fixture.debugElement.query(
      By.css('[data-testid="confirmation"]'),
    );
    expect(confirm).not.toBeNull();
    expect(confirm.nativeElement.textContent.length).toBeGreaterThan(0);
  });

  it('enforces the single-edit-card invariant: opening edit on one card clears the previous', () => {
    const fixture = setup();
    emitAssets([
      {
        id: 'a-1',
        name: 'web-01',
        type: 'SERVER',
        ipAddress: '1.1.1.1',
        status: 'ACTIVE',
        username: 'u',
      },
      {
        id: 'a-2',
        name: 'web-02',
        type: 'SERVER',
        ipAddress: '2.2.2.2',
        status: 'ACTIVE',
        username: 'u',
      },
    ]);
    fixture.detectChanges();

    const editButtons = fixture.debugElement.queryAll(
      By.css('[data-testid="edit-button"]'),
    );
    expect(editButtons.length).toBe(2);

    const address = () =>
      fixture.debugElement.queryAll(By.css('[data-testid="ip-input"]')).map((i) => i.nativeElement);

    editButtons[0].nativeElement.click();
    fixture.detectChanges();
    expect(address().map((i) => i.value)).toEqual(['1.1.1.1']);

    // Half-typed text must not travel to the next asset.
    address()[0].value = '7.7.7.7';
    address()[0].dispatchEvent(new Event('input'));

    editButtons[1].nativeElement.click();
    fixture.detectChanges();
    expect(address().map((i) => i.value)).toEqual(['2.2.2.2']);

    fixture.debugElement.query(By.css('[data-testid="ip-save"]')).nativeElement.click();
    expect(assetService.updateIp).toHaveBeenCalledOnceWith('a-2', { ipAddress: '2.2.2.2' });
  });

  it('60s refresh preserves an open modal and does not close it', fakeAsync(() => {
    const fixture = setup();
    emitAssets([]);
    fixture.detectChanges();

    fixture.debugElement
      .query(By.css('[data-testid="add-asset-button"]'))
      .nativeElement.click();
    fixture.detectChanges();

    expect(
      fixture.debugElement.query(By.css('[data-testid="create-modal"]')),
    ).not.toBeNull();

    // Advance the 60s timer.
    tick(60_000);
    fixture.detectChanges();

    // Modal MUST remain open — interaction-safe refresh does not close it.
    expect(
      fixture.debugElement.query(By.css('[data-testid="create-modal"]')),
    ).not.toBeNull();
  }));

  it('suppresses refresh while a card is editing', fakeAsync(() => {
    const fixture = setup();
    emitAssets([
      {
        id: 'a-1',
        name: 'web-01',
        type: 'SERVER',
        ipAddress: '1.1.1.1',
        status: 'ACTIVE',
        username: 'u',
      },
    ]);
    fixture.detectChanges();

    assetService.refresh.calls.reset();

    fixture.debugElement
      .query(By.css('[data-testid="edit-button"]'))
      .nativeElement.click();
    fixture.detectChanges();

    tick(60_000);

    // With a card editing, the timer gate MUST NOT trigger refresh.
    expect(assetService.refresh).not.toHaveBeenCalled();
  }));

  it('triggers refresh on the 60s cadence when no interaction is active', fakeAsync(() => {
    const fixture = setup();
    emitAssets([
      {
        id: 'a-1',
        name: 'web-01',
        type: 'SERVER',
        ipAddress: '1.1.1.1',
        status: 'ACTIVE',
        username: 'u',
      },
    ]);
    fixture.detectChanges();

    assetService.refresh.calls.reset();
    tick(60_000);
    expect(assetService.refresh).toHaveBeenCalledTimes(1);
  }));

  it('reflects a connected header after a successful list load', () => {
    const fixture = setup();
    emitAssets([]);
    fixture.detectChanges();

    const dot = fixture.debugElement.query(
      By.css('[data-testid="connection-indicator"]'),
    );
    expect(dot.nativeElement.getAttribute('data-connected')).toBe('true');
  });

  it('passes the authenticated username to the header', () => {
    const fixture = setup();
    emitAssets([]);
    fixture.detectChanges();

    const currentUser = fixture.debugElement.query(By.css('[data-testid="current-user"]'));

    expect(currentUser).not.toBeNull();
    expect(currentUser.nativeElement.textContent).toContain('admin');
  });

  it('allows ADMIN users to access management affordances', () => {
    const fixture = setup();
    emitAssets([
      {
        id: 'a-1',
        name: 'web-01',
        type: 'SERVER',
        ipAddress: '1.1.1.1',
        status: 'ACTIVE',
        username: 'u',
      },
    ]);
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('[data-testid="add-asset-button"]'))).not.toBeNull();
    expect(fixture.debugElement.query(By.css('[data-testid="edit-button"]'))).not.toBeNull();
  });

  it('allows management without a user only when auth is disabled', () => {
    expect(canManageAssets(null, false)).toBe(true);
    expect(canManageAssets(null, true)).toBe(false);
    expect(canManageAssets({ username: 'admin', role: 'ADMIN' }, true)).toBe(true);
    expect(canManageAssets({ username: 'viewer', role: 'VIEWER' }, true)).toBe(false);
  });

  it('hides management affordances for VIEWER users', () => {
    userSubject.next({ username: 'viewer', role: 'VIEWER' });
    const fixture = setup();
    emitAssets([
      {
        id: 'a-1',
        name: 'web-01',
        type: 'SERVER',
        ipAddress: '1.1.1.1',
        status: 'ACTIVE',
        username: 'u',
      },
    ]);
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('[data-testid="add-asset-button"]'))).toBeNull();
    expect(fixture.debugElement.query(By.css('[data-testid="edit-button"]'))).toBeNull();
  });

  it('shows a read-only empty state for VIEWER users', () => {
    userSubject.next({ username: 'viewer', role: 'VIEWER' });
    const fixture = setup();
    emitAssets([]);
    fixture.detectChanges();

    const emptyState = fixture.debugElement.query(By.css('[data-testid="empty-state"]'));
    expect(emptyState.nativeElement.textContent).toContain(
      'No assets are currently available.',
    );
    expect(emptyState.nativeElement.textContent).not.toContain('Add the first one');
  });

  it('logs out and navigates to login when the header emits logout', () => {
    const fixture = setup();
    emitAssets([]);
    fixture.detectChanges();

    fixture.debugElement.query(By.css('[data-testid="logout-button"]')).nativeElement.click();

    expect(authService.logout).toHaveBeenCalledTimes(1);
    expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/login');
  });

  it('reflects a disconnected header when an API error is emitted', () => {
    const fixture = setup();
    emitAssets([]);
    fixture.detectChanges();

    errorSubject.next(new ApiError(500, 'backend down'));
    fixture.detectChanges();

    const dot = fixture.debugElement.query(
      By.css('[data-testid="connection-indicator"]'),
    );
    expect(dot.nativeElement.getAttribute('data-connected')).toBe('false');
  });

  it('reconnects after a subsequent successful refresh', () => {
    const fixture = setup();
    emitAssets([]);
    fixture.detectChanges();

    errorSubject.next(new ApiError(500, 'backend down'));
    fixture.detectChanges();

    // Successful refresh re-emits assets (mocked) → reconnect.
    assetService.refresh.and.callFake(() => {
      emitAssets([]);
    });
    assetService.refresh();
    fixture.detectChanges();

    const dot = fixture.debugElement.query(
      By.css('[data-testid="connection-indicator"]'),
    );
    expect(dot.nativeElement.getAttribute('data-connected')).toBe('true');
  });

  describe('fleet overview', () => {
    const base = { type: 'SERVER' as const, username: 'u' };
    const fleet: Asset[] = [
      { ...base, id: 'ok', name: 'alpha', ipAddress: '10.0.0.1', status: 'ACTIVE' },
      { ...base, id: 'off', name: 'beta', ipAddress: '10.0.0.2', status: 'INACTIVE' },
      { ...base, id: 'down', name: 'gamma', ipAddress: '10.0.0.3', status: 'ACTIVE', type: 'ROUTER' },
    ];

    function setupFleet() {
      metricService.history$ = (id) =>
        of(
          id === 'ok'
            ? [{ assetId: id, cpuUsage: 5, memoryUsage: 5, diskUsage: 5, collectedAt: new Date().toISOString() }]
            : [],
        );
      const fixture = setup();
      emitAssets(fleet);
      fixture.detectChanges();
      return fixture;
    }
    type Fixture = ReturnType<typeof setupFleet>;
    const names = (f: Fixture) =>
      f.debugElement.queryAll(By.css('[data-testid="asset-name"]')).map((n) => n.nativeElement.textContent.trim());
    const click = (f: Fixture, id: string) => {
      f.debugElement.query(By.css(`[data-testid="${id}"]`)).nativeElement.click();
      f.detectChanges();
    };
    const search = (f: Fixture, text: string) => {
      const box = f.debugElement.query(By.css('[data-testid="search-input"]')).nativeElement;
      box.value = text;
      box.dispatchEvent(new Event('input'));
      f.detectChanges();
    };
    const panel = (f: Fixture) => f.debugElement.query(By.css('[data-testid="asset-panel"]'));

    it('puts the assets that need attention first and says how many there are', () => {
      const fixture = setupFleet();
      expect(names(fixture)).toEqual(['gamma', 'alpha', 'beta']);
      expect(
        fixture.debugElement.query(By.css('[data-testid="fleet-sentence"]')).nativeElement.textContent,
      ).toContain('1 asset needs attention.');
    });

    it('filters by condition, type and text together', () => {
      const fixture = setupFleet();
      click(fixture, 'summary-healthy');
      expect(names(fixture)).toEqual(['alpha']);
      click(fixture, 'summary-all');
      click(fixture, 'type-ROUTER');
      expect(names(fixture)).toEqual(['gamma']);
      search(fixture, '10.0.0.1');
      expect(names(fixture)).toEqual([]);
      click(fixture, 'clear-filters');
      expect(names(fixture).length).toBe(3);
    });

    it('keeps counting every asset while a filter hides some', () => {
      const fixture = setupFleet();
      search(fixture, 'alpha');
      expect(
        fixture.debugElement.query(By.css('[data-testid="summary-all"]')).nativeElement.textContent,
      ).toContain('3');
    });

    it('opens the details of an asset and closes them with Escape', () => {
      const fixture = setupFleet();
      click(fixture, 'open-button');
      expect(panel(fixture).nativeElement.textContent).toContain('gamma');

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();
      expect(panel(fixture)).toBeNull();
    });

    it('closes the details when the asset disappears from the list', () => {
      const fixture = setupFleet();
      click(fixture, 'open-button');
      emitAssets(fleet.filter((a) => a.id !== 'down'));
      fixture.detectChanges();
      expect(panel(fixture)).toBeNull();
    });

    it('keeps what is half-written in other sections when one is saved', () => {
      const fixture = setupFleet();
      click(fixture, 'edit-button');
      const address = () =>
        fixture.debugElement.query(By.css('[data-testid="ip-input"]'))?.nativeElement as HTMLInputElement;
      address().value = '10.9.9.9';
      address().dispatchEvent(new Event('input'));

      click(fixture, 'status-save');

      expect(assetService.updateStatus).toHaveBeenCalledTimes(1);
      expect(address()?.value).toBe('10.9.9.9');
      expect(
        fixture.debugElement.query(By.css('[data-testid="confirmation"]')).nativeElement.textContent,
      ).toContain('gamma updated');
    });

    it('refreshes again when the asset being edited disappears', fakeAsync(() => {
      const fixture = setupFleet();
      click(fixture, 'edit-button');
      emitAssets(fleet.filter((a) => a.id !== 'down'));
      assetService.refresh.calls.reset();
      tick(60_000);
      expect(assetService.refresh).toHaveBeenCalledTimes(1);
    }));

    it('does not offer settings to VIEWER users', () => {
      userSubject.next({ username: 'viewer', role: 'VIEWER' });
      const fixture = setupFleet();
      click(fixture, 'open-button');
      expect(panel(fixture)).not.toBeNull();
      expect(fixture.debugElement.query(By.css('[data-testid="tab-settings"]'))).toBeNull();
    });

    it('keeps refreshing while only the metrics are open', fakeAsync(() => {
      const fixture = setupFleet();
      click(fixture, 'open-button');
      assetService.refresh.calls.reset();
      tick(60_000);
      expect(assetService.refresh).toHaveBeenCalledTimes(1);
    }));
  });

  it('does not say there are no assets before the first answer', () => {
    assetService.loading$ = of(true);
    const fixture = setup();
    emitAssets([]);
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('[data-testid="loading-state"]'))).not.toBeNull();
    expect(fixture.debugElement.query(By.css('[data-testid="empty-state"]'))).toBeNull();
  });

  it('offers to try again when the list cannot be loaded', () => {
    const fixture = setup();
    errorSubject.next(new ApiError(0, 'API error: 0'));
    fixture.detectChanges();
    assetService.refresh.calls.reset();

    expect(fixture.debugElement.query(By.css('[data-testid="empty-state"]'))).toBeNull();
    fixture.debugElement.query(By.css('[data-testid="retry-button"]')).nativeElement.click();
    expect(assetService.refresh).toHaveBeenCalledTimes(1);
  });

  it('stays connected when the server only rejects a request', () => {
    const fixture = setup();
    emitAssets([]);
    errorSubject.next(new ApiError(409, 'IP address already in use'));
    fixture.detectChanges();

    expect(
      fixture.debugElement
        .query(By.css('[data-testid="connection-indicator"]'))
        .nativeElement.getAttribute('data-connected'),
    ).toBe('true');
    expect(
      fixture.debugElement.query(By.css('[data-testid="dashboard-error"]')).nativeElement.textContent,
    ).toContain('already in use');
  });
});
