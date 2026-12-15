import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { By } from '@angular/platform-browser';

import { routes } from './app.routes';
import { provideRouter } from '@angular/router';
import { AssetService } from './core/asset.service';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { ApiError } from './core/api-error';
import { MetricService } from './core/metric.service';
import { AuthService } from './core/auth.service';
import { ACTIVITY_SERVICE_PROVIDER } from './testing/activity-service.mock';

describe('app.routes', () => {
  async function setup(isAuthenticated = true) {
    const err$ = new Subject<ApiError>();
    const authenticated$ = new BehaviorSubject<boolean>(isAuthenticated);
    const user$ = new BehaviorSubject(
      isAuthenticated ? { username: 'admin', role: 'ADMIN' as const } : null,
    );
    await TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated$: authenticated$.asObservable(),
            user$: user$.asObservable(),
            login: jasmine.createSpy('login'),
            logout: jasmine.createSpy('logout'),
          },
        },
        {
          provide: AssetService,
          useValue: {
            assets$: of([]),
            loading$: of(false),
            error$: err$,
            refresh: () => {},
            createAsset: () => of({}),
            deleteAsset: () => of({}),
            updateStatus: () => of({}),
            updateIp: () => of({}),
            updateCredentials: () => of({}),
          },
        },
        ACTIVITY_SERVICE_PROVIDER,
        {
          provide: MetricService,
          useValue: { history$: () => of([]), error$: of() },
        },
      ],
    }).compileComponents();
    const harness = await RouterTestingHarness.create();
    const router = TestBed.inject(Router);
    return { harness, router };
  }

  it('renders the real DashboardComponent at "/" for an authenticated session', async () => {
    const { harness } = await setup(true);
    await harness.navigateByUrl('/');

    const dashboard = harness.fixture.debugElement.query(
      By.css('[data-testid="dashboard-header"]'),
    );
    expect(dashboard).not.toBeNull();
  });

  it('redirects unauthenticated dashboard navigation to /login', async () => {
    const { harness, router } = await setup(false);

    await harness.navigateByUrl('/');

    expect(router.url).toBe('/login');
    expect(
      harness.fixture.debugElement.query(By.css('[data-testid="login-form"]')),
    ).not.toBeNull();
  });

  it('renders the activity page only with a session', async () => {
    const { harness } = await setup(true);
    await harness.navigateByUrl('/activity');
    expect(harness.fixture.debugElement.query(By.css('app-activity'))).not.toBeNull();

    TestBed.resetTestingModule();
    const anonymous = await setup(false);
    await anonymous.harness.navigateByUrl('/activity');
    expect(anonymous.router.url).toBe('/login');
  });

  it('allows direct navigation to the public login route', async () => {
    const { harness, router } = await setup(false);

    await harness.navigateByUrl('/login');

    expect(router.url).toBe('/login');
    expect(
      harness.fixture.debugElement.query(By.css('[data-testid="login-form"]')),
    ).not.toBeNull();
  });
});
