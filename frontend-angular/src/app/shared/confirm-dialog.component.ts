import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';

/**
 * Pure presentational confirmation dialog. Receives a `message` input and
 * emits `confirm` / `cancel` outputs. Clicking the backdrop emits `cancel`
 * (clicking inside the dialog body does not), so a cancelled confirmation
 * leaves the underlying asset unchanged. Has no API access and no service
 * dependencies — the owning component decides what a confirm/cancel means.
 */
@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  host: { '(document:keydown.escape)': 'cancel.emit()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="confirm-dialog__backdrop"
      data-testid="confirm-backdrop"
      (click)="onBackdropClick($event)"
    >
      <div
        class="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-label="Confirm deletion"
        data-testid="confirm-dialog"
        (click)="onBodyClick($event)"
      >
        <p class="confirm-dialog__message" data-testid="confirm-message">{{ message() }}</p>
        <div class="confirm-dialog__actions">
          <button
            #cancelButton
            type="button"
            class="btn btn--quiet"
            data-testid="cancel-button"
            (click)="cancel.emit()"
          >
            Cancel
          </button>
          <button
            type="button"
            class="btn btn--danger"
            data-testid="confirm-button"
            (click)="confirm.emit()"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .confirm-dialog__backdrop {
        position: fixed;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 50;
        padding: var(--spacing-md);
        background: rgb(5 7 10 / 0.72);
      }
      .confirm-dialog {
        background: var(--bg-card);
        border: 1px solid var(--border-strong);
        border-radius: var(--radius);
        padding: var(--spacing-lg);
        width: 100%;
        max-width: 24rem;
      }
      .confirm-dialog__message {
        margin: 0 0 var(--spacing-md);
        color: var(--text-primary);
        font-size: 0.9375rem;
      }
      .confirm-dialog__actions {
        display: flex;
        justify-content: flex-end;
        gap: var(--spacing-md);
      }
    `,
  ],
})
export class ConfirmDialogComponent {
  readonly message = input.required<string>();
  readonly confirm = output<void>();
  readonly cancel = output<void>();

  private readonly cancelButton = viewChild.required<ElementRef<HTMLElement>>('cancelButton');

  constructor() {
    // The safe option has the focus, so pressing Enter twice does not delete.
    afterNextRender(() => this.cancelButton().nativeElement.focus());
  }

  /** Backdrop click closes the dialog as a cancel. */
  onBackdropClick(_event: MouseEvent): void {
    this.cancel.emit();
  }

  /** Stops propagation so a click inside the body does not bubble to the backdrop. */
  onBodyClick(event: MouseEvent): void {
    event.stopPropagation();
  }
}
