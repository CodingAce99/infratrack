import { inject, Injectable, OnDestroy, signal } from '@angular/core';
import { Subscription } from 'rxjs';

import { MetricService } from '../core/metric.service';
import { MetricSnapshot } from '../core/models';

/** What the dashboard knows about the metrics of one asset. */
export interface AssetReadings {
  /** Oldest first; `null` until the first response arrives. */
  readonly snapshots: readonly MetricSnapshot[] | null;
  /** The last request to the API failed, which says nothing about the host. */
  readonly failed: boolean;
  /** When the last response arrived, on the server clock (epoch milliseconds). */
  readonly checkedAt: number;
}

export const NO_READINGS: AssetReadings = { snapshots: null, failed: false, checkedAt: 0 };

/**
 * Holds the readings of every asset in one place, so the summary, the cards and the
 * detail panel show the same data without asking the API twice.
 *
 * Each asset keeps its own polling subscription: a slow or failing one never blocks
 * the others. Provided by `DashboardComponent`, so polling stops when it is destroyed.
 */
@Injectable()
export class FleetReadings implements OnDestroy {
  private readonly metricService = inject(MetricService);
  private readonly polls = new Map<string, Subscription>();
  private readonly state = signal<ReadonlyMap<string, AssetReadings>>(new Map());

  /** Starts polling new assets and stops polling the ones that are gone. */
  track(assetIds: readonly string[]): void {
    const wanted = new Set(assetIds);
    for (const id of [...this.polls.keys()]) {
      if (!wanted.has(id)) this.stop(id);
    }
    for (const id of wanted) {
      if (!this.polls.has(id)) this.start(id);
    }
  }

  of(assetId: string): AssetReadings {
    return this.state().get(assetId) ?? NO_READINGS;
  }

  ngOnDestroy(): void {
    this.polls.forEach((poll) => poll.unsubscribe());
    this.polls.clear();
  }

  private start(id: string): void {
    const poll = new Subscription();
    this.polls.set(id, poll);
    poll.add(
      this.metricService.history$(id).subscribe((snapshots) =>
        this.update((all) =>
          all.set(id, {
            // Keep the last good readings when a request fails.
            snapshots: snapshots ?? this.of(id).snapshots,
            failed: snapshots === null,
            checkedAt: this.metricService.now(),
          }),
        ),
      ),
    );
  }

  private stop(id: string): void {
    this.polls.get(id)?.unsubscribe();
    this.polls.delete(id);
    this.update((all) => all.delete(id));
  }

  private update(change: (all: Map<string, AssetReadings>) => void): void {
    const next = new Map(this.state());
    change(next);
    this.state.set(next);
  }
}
