import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { MetricService } from '../core/metric.service';
import { MetricSnapshot } from '../core/models';
import { FleetReadings, NO_READINGS } from './fleet-readings';

describe('FleetReadings', () => {
  let streams: Record<string, Subject<MetricSnapshot[] | null>>;
  let fleet: FleetReadings;
  const snapshot = { cpuUsage: 1 } as MetricSnapshot;

  beforeEach(() => {
    streams = {};
    const history$ = jasmine.createSpy('history$').and.callFake((id: string) => (streams[id] = new Subject()));
    TestBed.configureTestingModule({
      providers: [FleetReadings, { provide: MetricService, useValue: { history$, now: () => 1234 } }],
    });
    fleet = TestBed.inject(FleetReadings);
  });

  it('polls each asset once, however many times the list is refreshed', () => {
    fleet.track(['a', 'b']);
    const first = streams['a'];
    fleet.track(['a', 'b']);
    expect(streams['a']).toBe(first);
  });

  it('keeps the streams independent', () => {
    fleet.track(['a', 'b']);
    streams['a'].next(null);
    streams['b'].next([snapshot]);
    expect(fleet.of('a').failed).toBeTrue();
    expect(fleet.of('b')).toEqual(jasmine.objectContaining({ snapshots: [snapshot], failed: false }));
  });

  it('keeps the last readings when a request fails', () => {
    fleet.track(['a']);
    streams['a'].next([snapshot]);
    streams['a'].next(null);
    expect(fleet.of('a')).toEqual(jasmine.objectContaining({ snapshots: [snapshot], failed: true }));
  });

  it('dates each answer with the server clock', () => {
    fleet.track(['a']);
    streams['a'].next([snapshot]);
    expect(fleet.of('a').checkedAt).toBe(1234);
  });

  it('stops polling and forgets an asset that is gone', () => {
    fleet.track(['a', 'b']);
    streams['a'].next([snapshot]);
    fleet.track(['b']);
    expect(streams['a'].observed).toBeFalse();
    expect(streams['b'].observed).toBeTrue();
    expect(fleet.of('a')).toBe(NO_READINGS);
  });

  it('stops polling when it is destroyed', () => {
    fleet.track(['a']);
    TestBed.resetTestingModule();
    expect(streams['a'].observed).toBeFalse();
  });
});
