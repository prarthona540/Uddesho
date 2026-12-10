import { describe, expect, it, vi } from 'vitest';
import { getPostLoginPath, getProtectedRouteState, getRoleLandingPath, submitSignIn, validateSignIn } from './auth';

describe('sign-in validation and routing', () => {
  it('validates required credentials and email shape', () => {
    expect(validateSignIn('', '')).toBe('email-required');
    expect(validateSignIn('not-an-email', 'secret')).toBe('email-invalid');
    expect(validateSignIn('learner@example.com', '')).toBe('password-required');
    expect(validateSignIn(' learner@example.com ', 'secret')).toBeNull();
  });

  it('calls the real login handler only for valid input and preserves its success or failure result', async () => {
    const login = vi.fn().mockResolvedValue({ ok: true, user: { role: 'user' } });
    await expect(submitSignIn(' learner@example.com ', 'secret', login)).resolves.toEqual({
      ok: true, user: { role: 'user' },
    });
    expect(login).toHaveBeenCalledWith('learner@example.com', 'secret');
    expect(login).toHaveBeenCalledTimes(1);

    const invalidLogin = vi.fn();
    await expect(submitSignIn('', '', invalidLogin)).resolves.toEqual({ validationError: 'email-required' });
    expect(invalidLogin).not.toHaveBeenCalled();

    await expect(submitSignIn('learner@example.com', 'bad', async () => ({
      ok: false, errorCode: 'INVALID_CREDENTIALS',
    }))).resolves.toEqual({ ok: false, errorCode: 'INVALID_CREDENTIALS' });
  });

  it('returns only local destinations authorized for the verified role', () => {
    expect(getPostLoginPath('/app/path?tab=1#top', 'user')).toBe('/app/path?tab=1#top');
    expect(getPostLoginPath('https://evil.example/steal', 'user')).toBe('/app');
    expect(getPostLoginPath('//evil.example/steal', 'user')).toBe('/app');
    expect(getPostLoginPath('/admin', 'user')).toBe('/app');
    expect(getPostLoginPath('/expert/queue', 'expert')).toBe('/expert/queue');
    expect(getPostLoginPath('/sign-in', 'admin')).toBe('/admin');
    expect(getRoleLandingPath('admin')).toBe('/admin');
  });

  it('never treats an unauthenticated preview role as protected-route access', () => {
    expect(getProtectedRouteState(false, null, 'user')).toBe('sign-in');
    expect(getProtectedRouteState(true, null, 'user')).toBe('loading');
    expect(getProtectedRouteState(false, 'expert', 'user')).toBe('forbidden');
    expect(getProtectedRouteState(false, 'user', 'user')).toBe('allowed');
  });
});
