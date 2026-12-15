import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { HealthLevel } from './asset-health';

type Level = HealthLevel | 'all';

const CELLS: readonly { level: Level; label: string }[] = [
  { level: 'all', label: 'All assets' },
  { level: 'attention', label: 'Needs attention' },
  { level: 'healthy', label: 'Healthy' },
  { level: 'paused', label: 'Paused' },
];

/** How many assets are in each situation. Each figure is also the filter for that group. */
@Component({
  selector: 'app-fleet-summary',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="summary" role="group" aria-label="Filter by condition">
      @for (cell of cells(); track cell.level) {
        <button
          type="button"
          class="summary__cell"
          [attr.data-testid]="'summary-' + cell.level"
          [attr.data-alert]="cell.level === 'attention' && cell.count > 0"
          [attr.aria-pressed]="selected() === cell.level"
          (click)="selectedChange.emit(cell.level)"
        >
          <span class="summary__label">{{ cell.label }}</span>
          <span class="summary__count">{{ cell.count }}</span>
        </button>
      }
    </div>
  `,
  styles: [
    `
      .summary {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 1px;
        overflow: hidden;
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius);
        background: var(--border-subtle);
      }
      .summary__cell {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 2px;
        padding: 14px 20px 16px;
        border: 0;
        background: var(--bg-card);
        color: var(--text-primary);
        text-align: left;
      }
      .summary__cell:hover {
        background: var(--bg-card-hover);
      }
      .summary__cell:focus-visible {
        outline-offset: -3px;
        border-radius: var(--radius);
      }
      .summary__cell[aria-pressed='true']::after {
        content: '';
        position: absolute;
        right: 0;
        bottom: 0;
        left: 0;
        height: 2px;
        background: var(--accent);
      }
      .summary__label {
        font-size: 0.875rem;
        color: var(--text-secondary);
      }
      .summary__count {
        font-family: var(--font-mono);
        font-size: 1.75rem;
        line-height: 1.2;
        letter-spacing: -0.03em;
      }
      .summary__cell[data-alert='true'] .summary__count {
        color: var(--metric-warning);
      }
      @media (max-width: 40rem) {
        .summary {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .summary__cell {
          padding: 12px 16px;
        }
      }
    `,
  ],
})
export class FleetSummaryComponent {
  readonly levels = input.required<readonly HealthLevel[]>();
  readonly selected = input<Level>('all');
  readonly selectedChange = output<Level>();

  readonly cells = computed(() =>
    CELLS.map((cell) => ({
      ...cell,
      count:
        cell.level === 'all'
          ? this.levels().length
          : this.levels().filter((level) => level === cell.level).length,
    })),
  );
}
