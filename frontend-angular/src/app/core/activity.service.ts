import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of, switchMap, timer } from 'rxjs';

import { ActivityEntry } from './models';

/** Shorter than the metrics interval, so an interruption shows up soon after it is found. */
export const ACTIVITY_POLL_INTERVAL_MS = 15_000;
export const ACTIVITY_LIMIT = 100;

@Injectable({ providedIn: 'root' })
export class ActivityService {
  private readonly http = inject(HttpClient);

  /**
   * Newest entries first, now and on every poll. With `assetId`, only those of that asset.
   * A failed request emits `null`: nothing is known, which is not the same as an empty log.
   */
  latest$(assetId?: string): Observable<ActivityEntry[] | null> {
    const params: Record<string, string | number> = { limit: ACTIVITY_LIMIT };
    if (assetId) params['assetId'] = assetId;
    return timer(0, ACTIVITY_POLL_INTERVAL_MS).pipe(
      switchMap(() =>
        this.http.get<ActivityEntry[]>('/api/v1/activity', { params }).pipe(catchError(() => of(null))),
      ),
    );
  }
}
