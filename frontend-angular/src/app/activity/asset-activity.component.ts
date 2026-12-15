import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { ActivityService } from '../core/activity.service';
import { ActivityEntry } from '../core/models';
import { ActivityListComponent } from './activity-list.component';

/** History of one asset, inside its panel. */
@Component({
  selector: 'app-asset-activity',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ActivityListComponent],
  template: `
    @if (failed()) {
      <p role="alert" data-testid="asset-activity-failed">The activity could not be loaded. Trying again shortly.</p>
    }
    @if (entries(); as list) {
      @if (list.length > 0) {
        <app-activity-list [entries]="list" [showAsset]="false" />
      } @else {
        <p data-testid="asset-activity-empty">Nothing recorded for this asset yet.</p>
      }
    } @else if (!failed()) {
      <p role="status">Loading activity…</p>
    }
  `,
  styles: [
    `
      p {
        margin: 0;
        font-size: 0.9375rem;
        color: var(--text-secondary);
      }
    `,
  ],
})
export class AssetActivityComponent implements OnInit {
  readonly assetId = input.required<string>();

  readonly entries = signal<ActivityEntry[] | null>(null);
  readonly failed = signal(false);

  private readonly activity = inject(ActivityService);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    this.activity
      .latest$(this.assetId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((entries) => {
        this.failed.set(entries === null);
        if (entries) this.entries.set(entries);
      });
  }
}
