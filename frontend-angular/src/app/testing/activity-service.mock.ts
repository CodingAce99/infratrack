import { Observable, of } from 'rxjs';

import { ActivityService } from '../core/activity.service';
import { ActivityEntry } from '../core/models';

export class ActivityServiceMock {
  latest$ = (_assetId?: string): Observable<ActivityEntry[] | null> => of([]);
}

export const ACTIVITY_SERVICE_PROVIDER = { provide: ActivityService, useClass: ActivityServiceMock };

export function activityEntry(change: Partial<ActivityEntry> = {}): ActivityEntry {
  return {
    assetId: 'a-1',
    assetName: 'web-server-01',
    type: 'CREATED',
    previousValue: null,
    newValue: null,
    downtimeSeconds: null,
    actor: 'admin',
    occurredAt: '2026-12-15T10:00:00Z',
    ...change,
  };
}
