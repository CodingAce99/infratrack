import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';

import { AuthUser } from '../core/models';
import { HeaderComponent } from './header.component';

describe('HeaderComponent', () => {
  function setup(inputs: { isConnected?: boolean; user?: AuthUser | null } = {}) {
    const fixture = TestBed.createComponent(HeaderComponent);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [provideRouter([{ path: 'activity', children: [] }])],
    }).compileComponents();
  });

  it('renders the brand', () => {
    expect(setup().nativeElement.textContent).toContain('Infratrack');
  });

  it('shows a connected indicator when isConnected is true', () => {
    const fixture = setup({ isConnected: true });
    const dot = fixture.debugElement.query(By.css('[data-testid="connection-indicator"]'));

    expect(dot).not.toBeNull();
    expect(dot.nativeElement.getAttribute('data-connected')).toBe('true');
  });

  it('shows a disconnected indicator when isConnected is false', () => {
    const fixture = setup({ isConnected: false });
    const dot = fixture.debugElement.query(By.css('[data-testid="connection-indicator"]'));

    expect(dot.nativeElement.getAttribute('data-connected')).toBe('false');
  });

  it('defaults to disconnected when isConnected is not provided', () => {
    const fixture = setup();
    const dot = fixture.debugElement.query(By.css('[data-testid="connection-indicator"]'));

    expect(dot.nativeElement.getAttribute('data-connected')).toBe('false');
  });

  it('renders the current username and logout button when username is provided', () => {
    const fixture = setup({ user: { username: 'admin', role: 'ADMIN' } });

    const user = fixture.debugElement.query(By.css('[data-testid="current-user"]'));
    const logout = fixture.debugElement.query(By.css('[data-testid="logout-button"]'));

    expect(user).not.toBeNull();
    expect(user.nativeElement.textContent).toContain('admin');
    expect(user.nativeElement.textContent).toContain('Administrator');
    expect(logout).not.toBeNull();
  });

  it('hides the current user and logout button when username is not provided', () => {
    const fixture = setup({ user: null });

    expect(fixture.debugElement.query(By.css('[data-testid="current-user"]'))).toBeNull();
    expect(fixture.debugElement.query(By.css('[data-testid="logout-button"]'))).toBeNull();
  });

  it('marks the current page', async () => {
    const fixture = setup();
    await TestBed.inject(Router).navigateByUrl('/activity');
    fixture.detectChanges();
    const current = (id: string) =>
      fixture.nativeElement.querySelector(`[data-testid="${id}"]`).getAttribute('aria-current');

    expect(current('nav-activity')).toBe('page');
    expect(current('nav-infrastructure')).toBeNull();
  });

  it('emits logout when the logout button is clicked', () => {
    const fixture = setup({ user: { username: 'viewer', role: 'VIEWER' } });
    let emitted = 0;
    fixture.componentInstance.logout.subscribe(() => (emitted += 1));

    fixture.debugElement.query(By.css('[data-testid="logout-button"]')).nativeElement.click();
    fixture.detectChanges();

    expect(emitted).toBe(1);
  });

});
