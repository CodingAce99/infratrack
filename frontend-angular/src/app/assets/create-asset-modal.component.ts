import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { AssetService } from '../core/asset.service';
import { ApiError } from '../core/api-error';
import { ASSET_TYPE_LABELS, ASSET_TYPES, AssetType } from '../core/models';
import { HOST_ERROR, hostValidators } from './host-pattern';

/**
 * Create-asset modal. Owns a `ReactiveFormsModule` five-field form (name, type,
 * IP, username, password), submits to `AssetService.createAsset()`, and emits
 * `created(message)` on success or displays a form-level error on failure.
 *
 * The component does not decide list revalidation — `AssetService.createAsset`
 * already triggers `refresh()` internally on success. On a 409 duplicate IP the
 * previous asset list stays intact (service contract) and the modal stays open
 * with a visible inline error so the user can correct the form.
 */
@Component({
  selector: 'app-create-asset-modal',
  standalone: true,
  host: { '(document:keydown.escape)': 'onEscape()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    @if (isOpen()) {
      <div
        class="modal__backdrop"
        data-testid="create-modal"
        (click)="onBackdropClick($event)"
      >
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="create-title" (click)="$event.stopPropagation()">
          <div class="modal__head">
            <h2 id="create-title" class="modal__title">Add asset</h2>
            <button
              type="button"
              class="icon-btn"
              aria-label="Close"
              data-testid="modal-close"
              (click)="close.emit()"
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="submit()" class="modal__form">
            <label class="field">
              <span class="field__label">Name</span>
              <input
                class="control"
                type="text"
                #firstField
                data-testid="form-name"
                formControlName="name"
              />
            </label>

            <label class="field">
              <span class="field__label">Type</span>
              <select class="control" data-testid="form-type" formControlName="type">
                @for (t of assetTypes; track t) {
                  <option [value]="t">{{ typeLabels[t] }}</option>
                }
              </select>
            </label>

            <label class="field">
              <span class="field__label">IP address or hostname</span>
              <input
                class="control"
                type="text"
                data-testid="form-ip"
                formControlName="ipAddress"
              />
              @if (form.controls.ipAddress.dirty && form.controls.ipAddress.invalid) {
                <span class="field__error" data-testid="form-ip-error" role="alert">{{ hostError }}</span>
              }
            </label>

            <label class="field">
              <span class="field__label">SSH username</span>
              <input
                class="control"
                type="text"
                data-testid="form-username"
                formControlName="username"
              />
            </label>

            <label class="field">
              <span class="field__label">SSH password</span>
              <input
                class="control"
                type="password"
                data-testid="form-password"
                formControlName="password"
              />
            </label>

            @if (errorMessage) {
              <p class="field__error" data-testid="form-error" role="alert">
                {{ errorMessage }}
              </p>
            }

            <div class="modal__actions">
              <button
                type="button"
                class="btn btn--quiet"
                data-testid="modal-cancel"
                (click)="close.emit()"
              >
                Cancel
              </button>
              <button
                type="submit"
                class="btn btn--primary"
                data-testid="modal-submit"
                [disabled]="form.invalid || submitting"
              >
                {{ submitting ? 'Adding…' : 'Add asset' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .modal__backdrop {
        position: fixed;
        inset: 0;
        z-index: 40;
        display: grid;
        place-items: center;
        overflow-y: auto;
        padding: var(--spacing-md);
        background: rgb(5 7 10 / 0.72);
      }
      .modal {
        width: 100%;
        max-width: 32rem;
        padding: 20px 24px 24px;
        border: 1px solid var(--border-strong);
        border-radius: var(--radius);
        background: var(--bg-card);
      }
      .modal__head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin: 0 -10px 12px 0;
      }
      .modal__title {
        margin: 0;
        font-size: 1.125rem;
        font-weight: 600;
      }
      .modal__form {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px;
      }
      .modal__form > .field:nth-of-type(3),
      .modal__form > .field__error,
      .modal__actions {
        grid-column: 1 / -1;
      }
      .modal__actions {
        display: flex;
        justify-content: flex-end;
        gap: var(--spacing-sm);
        margin-top: var(--spacing-sm);
      }
      @media (max-width: 30rem) {
        .modal__form {
          grid-template-columns: minmax(0, 1fr);
        }
      }
    `,
  ],
})
export class CreateAssetModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly close = output<void>();
  readonly created = output<string>();

  private readonly assetService = inject(AssetService);
  private readonly fb = inject(FormBuilder);

  readonly assetTypes: readonly AssetType[] = ASSET_TYPES;
  readonly typeLabels = ASSET_TYPE_LABELS;
  readonly hostError = HOST_ERROR;

  private readonly firstField = viewChild<ElementRef<HTMLInputElement>>('firstField');

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    type: ['SERVER' as AssetType, [Validators.required]],
    ipAddress: ['', hostValidators],
    username: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });

  submitting = false;
  errorMessage: string | null = null;

  constructor() {
    // The first field exists only while the modal is open.
    effect(() => this.firstField()?.nativeElement.focus());
  }

  onEscape(): void {
    if (this.isOpen()) this.close.emit();
  }

  onBackdropClick(_event: MouseEvent): void {
    this.close.emit();
  }

  submit(): void {
    if (this.form.invalid || this.submitting) {
      return;
    }
    this.submitting = true;
    this.errorMessage = null;

    this.assetService.createAsset(this.form.getRawValue()).subscribe({
      next: () => {
        this.submitting = false;
        this.form.reset();
        this.created.emit('Asset added');
      },
      error: (err: unknown) => {
        this.submitting = false;
        this.errorMessage =
          err instanceof ApiError ? err.message : 'Failed to create asset';
      },
    });
  }
}