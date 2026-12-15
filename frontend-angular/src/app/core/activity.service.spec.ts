import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';

import { activityEntry } from '../testing/activity-service.mock';
import { ACTIVITY_POLL_INTERVAL_MS, ActivityService } from './activity.service';
import { ActivityEntry } from './models';

describe('ActivityService', () => {
  let http: HttpTestingController;
  let received: (ActivityEntry[] | null)[];

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    received = [];
  });
  afterEach(() => http.verify());

  function listen(assetId?: string) {
    const subscription = TestBed.inject(ActivityService).latest$(assetId).subscribe((list) => received.push(list));
    tick(0);
    return subscription;
  }

  it('asks for the last 100 entries of every asset', fakeAsync(() => {
    const subscription = listen();
    http.expectOne('/api/v1/activity?limit=100').flush([activityEntry()]);
    expect(received).toEqual([[activityEntry()]]);
    subscription.unsubscribe();
  }));

  it('asks for the entries of one asset', fakeAsync(() => {
    const subscription = listen('a-1');
    http.expectOne('/api/v1/activity?limit=100&assetId=a-1').flush([]);
    subscription.unsubscribe();
  }));

  it('reports a failure as null and keeps polling', fakeAsync(() => {
    const subscription = listen();
    http.expectOne('/api/v1/activity?limit=100').flush('', { status: 503, statusText: 'Unavailable' });
    tick(ACTIVITY_POLL_INTERVAL_MS);
    http.expectOne('/api/v1/activity?limit=100').flush([]);
    expect(received).toEqual([null, []]);
    subscription.unsubscribe();
  }));
});
