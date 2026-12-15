import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { of, Subject } from 'rxjs';

import { ActivityService } from '../core/activity.service';
import { AuthService } from '../core/auth.service';
import { ActivityEntry } from '../core/models';
import { activityEntry } from '../testing/activity-service.mock';
import { ActivityComponent } from './activity.component';

describe('ActivityComponent', () => {
  let answers: Subject<ActivityEntry[] | null>;
  let logout: jasmine.Spy;

  const log = [
    activityEntry({ type: 'RESUMED_REPORTING', downtimeSeconds: 360, actor: null }),
    activityEntry({ type: 'STOPPED_REPORTING', actor: null }),
    activityEntry({ assetName: 'db-server-01', type: 'STATUS_CHANGED', previousValue: 'ACTIVE', newValue: 'MAINTENANCE' }),
  ];

  function setup() {
    answers = new Subject();
    logout = jasmine.createSpy('logout');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivityService, useValue: { latest$: () => answers } },
        { provide: AuthService, useValue: { user$: of({ username: 'viewer', role: 'VIEWER' }), logout } },
      ],
    });
    const fixture = TestBed.createComponent(ActivityComponent);
    fixture.detectChanges();
    const find = (id: string) => fixture.debugElement.query(By.css(`[data-testid="${id}"]`))?.nativeElement;
    const rows = () =>
      fixture.debugElement
        .queryAll(By.css('[data-testid="activity-entry"]'))
        .map((row) =>
          [...row.nativeElement.querySelectorAll('.asset, .what__title, .what__detail, .who')]
            .map((part) => part.textContent.replace(/\s+/g, ' ').trim())
            .join(' | '),
        );
    const answer = (list: ActivityEntry[] | null) => {
      answers.next(list);
      fixture.detectChanges();
    };
    return { fixture, find, rows, answer };
  }

  it('says what happened, to which asset and who did it', () => {
    const { rows, answer } = setup();
    answer(log);
    expect(rows()[0]).toBe('web-server-01 | Reporting again | after 6 min without readings | Monitoring');
    expect(rows()[1]).toBe('web-server-01 | Stopped reporting | Monitoring');
    expect(rows()[2]).toMatch(/^db-server-01 \| Status changed \| Active →\s?to Maintenance \| admin$/);
  });

  it('filters by kind and by name, and clears the filters', () => {
    const { fixture, find, rows, answer } = setup();
    answer(log);

    find('kind-change').click();
    fixture.detectChanges();
    expect(rows().length).toBe(1);

    find('activity-search').value = 'WEB';
    find('activity-search').dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(find('no-activity-matches')).toBeTruthy();

    find('clear-activity-filters').click();
    fixture.detectChanges();
    expect(rows().length).toBe(3);
  });

  it('tells loading, an empty log and a failure apart', () => {
    const { find, answer } = setup();
    expect(find('activity-loading')).toBeTruthy();
    answer(null);
    expect(find('activity-failed')).toBeTruthy();
    expect(find('activity-empty')).toBeUndefined();
    answer([]);
    expect(find('activity-empty')).toBeTruthy();
  });

  it('keeps the last entries when a later request fails', () => {
    const { find, rows, answer } = setup();
    answer(log);
    answer(null);
    expect(rows().length).toBe(3);
    expect(find('activity-stale')).toBeTruthy();
    expect(find('connection-indicator').getAttribute('data-connected')).toBe('false');
  });

  it('logs out', () => {
    const { find } = setup();
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl');
    find('logout-button').click();
    expect(logout).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
