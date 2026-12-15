import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { AuthService } from '../core/auth.service';
import { BrandMarkComponent } from '../shared/brand-mark.component';

/**
 * Login page. Owns the two-field credentials form and delegates session
 * creation to `AuthService`; successful authentication navigates to the
 * dashboard, while failures stay local as an inline form error.
 */
@Component({
  selector: 'app-login',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BrandMarkComponent, ReactiveFormsModule],
  template: `
    <main class="login">
      <section class="login__intro" aria-hidden="true">
        <p class="login__statement">Your servers, routers and sensors, checked once a minute.</p>
        <div class="login__strip">
          @for (tick of marks; track tick) {
            <span [style.animation-delay.ms]="tick * 40"></span>
          }
        </div>
      </section>

      <section class="login__panel">
        <app-brand-mark />
        <h1 class="login__title">Sign in</h1>

        <form
          [formGroup]="form"
          data-testid="login-form"
          (ngSubmit)="submit()"
          class="login__form"
        >
          <label class="field">
            <span class="field__label">Username</span>
            <input
              class="control"
              type="text"
              autocomplete="username"
              data-testid="login-username"
              formControlName="username"
            />
          </label>

          <label class="field">
            <span class="field__label">Password</span>
            <input
              class="control"
              type="password"
              autocomplete="current-password"
              data-testid="login-password"
              formControlName="password"
            />
          </label>

          @if (errorMessage) {
            <p class="field__error" data-testid="login-error" role="alert">
              {{ errorMessage }}
            </p>
          }

          <button
            type="submit"
            class="btn btn--primary login__submit"
            data-testid="login-submit"
            [disabled]="form.invalid || submitting"
          >
            {{ submitting ? 'Signing in…' : 'Sign in' }}
          </button>
        </form>
      </section>
    </main>
  `,
  styles: [
    `
      .login {
        display: grid;
        grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
        min-height: 100vh;
      }
      .login__intro {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 48px;
        padding: 64px;
      }
      .login__statement {
        max-width: 15ch;
        margin: 0;
        font-size: clamp(2.25rem, 4.2vw, 3.75rem);
        font-weight: 500;
        line-height: 1.08;
        letter-spacing: -0.03em;
      }
      .login__strip {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        height: 72px;
      }
      .login__strip span {
        width: 4px;
        height: 100%;
        border-radius: 2px;
        background: var(--text-secondary);
        transform-origin: bottom;
        animation: arrive 0.45s cubic-bezier(0.2, 0.8, 0.3, 1) backwards;
      }
      .login__strip span:last-child {
        background: var(--accent);
      }
      @keyframes arrive {
        from {
          transform: scaleY(0.08);
          opacity: 0.3;
        }
      }
      .login__panel {
        display: flex;
        flex-direction: column;
        justify-content: center;
        padding: 48px clamp(24px, 5vw, 72px);
        border-left: 1px solid var(--border-subtle);
        background: var(--bg-card);
      }
      .login__title {
        margin: 28px 0 20px;
        font-size: 1.5rem;
        font-weight: 600;
        letter-spacing: -0.01em;
      }
      .login__form {
        display: grid;
        gap: 18px;
        max-width: 24rem;
      }
      .login__submit {
        height: 42px;
        margin-top: 6px;
      }
      @media (max-width: 56rem) {
        .login {
          grid-template-columns: minmax(0, 1fr);
        }
        .login__intro {
          display: none;
        }
        .login__panel {
          border-left: 0;
        }
        .login__form {
          max-width: none;
        }
      }
    `,
  ],
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });

  /** Marks of the reading strip, one per minute of an hour. */
  readonly marks = Array.from({ length: 60 }, (_, i) => i);

  submitting = false;
  errorMessage: string | null = null;

  submit(): void {
    if (this.form.invalid || this.submitting) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting = true;
    this.errorMessage = null;

    const request = this.form.getRawValue();

    this.authService
      .login(request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.submitting = false;
          this.router.navigateByUrl('/');
        },
        error: (error: HttpErrorResponse) => {
          this.submitting = false;
          this.errorMessage =
            error.status === 401
              ? 'Invalid username or password.'
              : 'Unable to sign in. Please try again.';
        },
      });
  }
}
