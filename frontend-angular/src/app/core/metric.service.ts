import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Observable, of, Subject, timer } from 'rxjs';
import { catchError, map, switchMap, tap } from 'rxjs/operators';

import { ApiError } from './api-error';
import { MetricSnapshot } from './models';

/** Polling interval (milliseconds) for each per-asset metric history stream. */
export const METRIC_POLL_INTERVAL_MS = 60_000;

/** Snapshots per asset: the last hour, at one reading per minute. */
export const METRIC_HISTORY_LIMIT = 60;

/**
 * Provides independent per-asset metric history streams.
 *
 * Each call to `history$(assetId)` returns a freshly scheduled 60-second polling
 * observable that drives its own HTTP request, so a slow or failing asset never
 * blocks collection for another card. A failed poll emits `null`, which is not the
 * same as an empty list: the request failed, so nothing is known about the asset.
 */
@Injectable({ providedIn: 'root' })
export class MetricService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/assets';
  private readonly errorSubject = new Subject<ApiError>();

  readonly error$: Observable<ApiError> = this.errorSubject.asObservable();

  /** How far the server clock is ahead of this browser (milliseconds). */
  private clockOffset = 0;

  /**
   * Current time on the server. Readings carry server times, so comparing them with the
   * browser clock would report false gaps whenever the two clocks differ.
   */
  now(): number {
    return Date.now() + this.clockOffset;
  }

  /**
   * @param assetId The asset whose history should be polled.
   * @returns A hot observable that starts with an immediate fetch and re-fetches
   *          every `METRIC_POLL_INTERVAL_MS`. Each subscription schedules its own
   *          timer — independent streams guarantee per-asset fault isolation.
   */
  history$(assetId: string): Observable<MetricSnapshot[] | null> {
    return timer(0, METRIC_POLL_INTERVAL_MS).pipe(
      switchMap(() =>
        this.http.get<MetricSnapshot[]>(this.historyUrl(assetId), { observe: 'response' }).pipe(
          tap((response) => this.readClock(response.headers)),
          // The API returns the newest snapshot first. Charts read
          // left to right, with the current value last.
          map(({ body }) => [...(body ?? [])].reverse()),
          catchError((err: HttpErrorResponse) => {
            this.errorSubject.next(this.toApiError(err));
            return of(null);
          }),
        ),
      ),
    );
  }

  private readClock(headers: HttpHeaders): void {
    const serverTime = Date.parse(headers.get('Date') ?? '');
    if (!Number.isNaN(serverTime)) this.clockOffset = serverTime - Date.now();
  }

  private historyUrl(assetId: string): string {
    return `${this.baseUrl}/${encodeURIComponent(assetId)}/metrics/history?limit=${METRIC_HISTORY_LIMIT}`;
  }

  private toApiError(err: HttpErrorResponse): ApiError {
    const record = err.error as Record<string, unknown> | null;
    const message =
      record && typeof record['error'] === 'string'
        ? record['error']
        : `API error: ${err.status}`;
    return new ApiError(err.status, message);
  }
}