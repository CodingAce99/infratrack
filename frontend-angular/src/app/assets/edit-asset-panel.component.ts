import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  OnInit,
  output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';

import { AssetService } from '../core/asset.service';
import { ApiError } from '../core/api-error';
import { ASSET_STATUS_LABELS, ASSET_STATUSES, Asset, AssetStatus } from '../core/models';
import { ConfirmDialogComponent } from '../shared/confirm-dialog.component';
import { HOST_ERROR, hostValidators } from './host-pattern';

/**
 * Settings of a single asset. The panel owns three INDEPENDENT
 * ReactiveForms groups — status, IP, and credentials — each with its own Save
 * action mapped 1:1 to the matching `AssetService.update*()` method (no "save
 * all", matching the backend's separate endpoints). Delete is gated behind a
 * `ConfirmDialog` so a cancelled confirmation leaves the asset unchanged.
 *
 * The panel never owns edit coordination across siblings; it only reports
 * outcomes upward via `updated` / `deleted` / `cancel` outputs.
 */
@Component({
  selector: 'app-edit-asset-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, ConfirmDialogComponent],
  template: `
    <div class="edit" data-testid="edit-panel">
      <section class="edit__section" data-testid="section-status">
        <div class="edit__row">
          <label class="field">
            <span class="field__label">Status</span>
            <select class="control" data-testid="status-select" [formControl]="statusControl">
              @for (s of statuses; track s) {
                <option [value]="s">{{ statusLabels[s] }}</option>
              }
            </select>
          </label>
          <button type="button" class="btn" data-testid="status-save" (click)="saveStatus()">Save status</button>
        </div>
        <p class="edit__hint">Only active assets are monitored.</p>
        @if (statusError) {
          <p class="field__error" data-testid="status-error" role="alert">{{ statusError }}</p>
        }
      </section>

      <section class="edit__section" data-testid="section-ip">
        <div class="edit__row">
          <label class="field">
            <span class="field__label">IP address or hostname</span>
            <input type="text" class="control" data-testid="ip-input" [formControl]="ipControl" />
          </label>
          <button type="button" class="btn" data-testid="ip-save" (click)="saveIp()">Save address</button>
        </div>
        @if (ipError) {
          <p class="field__error" data-testid="ip-error" role="alert">{{ ipError }}</p>
        }
      </section>

      <section class="edit__section" data-testid="section-credentials">
        <div class="edit__row">
          <label class="field">
            <span class="field__label">SSH username</span>
            <input type="text" class="control" autocomplete="off" data-testid="cred-username" [formControl]="usernameControl" />
          </label>
          <label class="field">
            <span class="field__label">New SSH password</span>
            <input type="password" class="control" autocomplete="new-password" data-testid="cred-password" [formControl]="passwordControl" />
          </label>
        </div>
        <button type="button" class="btn" data-testid="cred-save" (click)="saveCredentials()">Save credentials</button>
        <p class="edit__hint">The current password is encrypted and is never shown.</p>
        @if (credError) {
          <p class="field__error" data-testid="cred-error" role="alert">{{ credError }}</p>
        }
      </section>

      <footer class="edit__foot">
        <button type="button" class="btn btn--danger" data-testid="delete-button" (click)="confirmDelete = true">
          Delete asset
        </button>
        <button type="button" class="btn btn--quiet" data-testid="panel-cancel" (click)="cancel.emit()">
          Back to metrics
        </button>
      </footer>

      @if (confirmDelete) {
        <app-confirm-dialog
          [message]="'Delete ' + asset().name + '? Its readings are deleted too. This cannot be undone.'"
          (confirm)="confirmDeleteAsset()"
          (cancel)="confirmDelete = false"
        />
      }
    </div>
  `,
  styles: [
    `
      .edit {
        display: flex;
        flex-direction: column;
        gap: 22px;
      }
      .edit__section {
        display: grid;
        gap: 12px;
        justify-items: start;
        padding-bottom: 22px;
        border-bottom: 1px solid var(--border-subtle);
      }
      .edit__row {
        display: flex;
        align-items: flex-end;
        gap: 12px;
        width: 100%;
      }
      .edit__row .field {
        flex: 1;
      }
      .edit__row .btn {
        width: 8.5rem;
        height: 40px;
      }
      .edit__hint {
        margin: 0;
        font-size: 0.8125rem;
        color: var(--text-muted);
      }
      .edit__foot {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 12px;
      }
    `,
  ],
})
export class EditAssetPanelComponent implements OnInit {
  readonly asset = input.required<Asset>();
  readonly updated = output<void>();
  readonly deleted = output<void>();
  readonly cancel = output<void>();

  private readonly assetService = inject(AssetService);
  private readonly fb = inject(FormBuilder);

  readonly statuses: readonly AssetStatus[] = ASSET_STATUSES;
  readonly statusLabels = ASSET_STATUS_LABELS;

  // Built in ngOnInit so the required `asset` input is available (signal inputs
  // are not readable in field initializers — see Angular error NG0950).
  statusControl!: FormControl<AssetStatus>;
  ipControl!: FormControl<string>;
  usernameControl!: FormControl<string>;
  passwordControl!: FormControl<string>;

  ngOnInit(): void {
    const asset = this.asset();
    this.statusControl = this.fb.nonNullable.control(asset.status, {
      validators: [Validators.required],
    }) as FormControl<AssetStatus>;
    this.ipControl = this.fb.nonNullable.control(asset.ipAddress, {
      validators: hostValidators,
    }) as FormControl<string>;
    this.usernameControl = this.fb.nonNullable.control(asset.username, {
      validators: [Validators.required],
    }) as FormControl<string>;
    this.passwordControl = this.fb.nonNullable.control('', {
      validators: [Validators.required],
    }) as FormControl<string>;
  }

  statusError: string | null = null;
  ipError: string | null = null;
  credError: string | null = null;
  confirmDelete = false;

  saveStatus(): void {
    if (this.statusControl.invalid) {
      return;
    }
    this.statusError = null;
    this.assetService
      .updateStatus(this.asset().id, { status: this.statusControl.value })
      .subscribe({
        next: () => this.updated.emit(),
        error: (err: unknown) => {
          this.statusError = err instanceof ApiError ? err.message : 'Failed to update status';
        },
      });
  }

  saveIp(): void {
    if (this.ipControl.invalid) {
      this.ipError = HOST_ERROR;
      return;
    }
    this.ipError = null;
    this.assetService
      .updateIp(this.asset().id, { ipAddress: this.ipControl.value })
      .subscribe({
        next: () => this.updated.emit(),
        error: (err: unknown) => {
          this.ipError = err instanceof ApiError ? err.message : 'Failed to update IP';
        },
      });
  }

  saveCredentials(): void {
    if (this.usernameControl.invalid || this.passwordControl.invalid) {
      this.credError = 'Enter both the username and the new password.';
      return;
    }
    this.credError = null;
    this.assetService
      .updateCredentials(this.asset().id, {
        username: this.usernameControl.value,
        password: this.passwordControl.value,
      })
      .subscribe({
        next: () => {
          this.passwordControl.reset();
          this.updated.emit();
        },
        error: (err: unknown) => {
          this.credError =
            err instanceof ApiError ? err.message : 'Failed to update credentials';
        },
      });
  }

  confirmDeleteAsset(): void {
    this.confirmDelete = false;
    this.assetService.deleteAsset(this.asset().id).subscribe({
      next: () => this.deleted.emit(),
      error: () => {
        // Even on error we keep the panel usable; the dashboard still owns
        // list revalidation via the service. We do NOT emit deleted on failure.
      },
    });
  }
}