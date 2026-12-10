import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../index.js';
import { isProviderRateLimitError, loginSchema } from '../routes/auth.js';

describe('sign-in API validation and session boundaries', () => {
  it('accepts only a valid email and non-empty bounded password', () => {
    expect(loginSchema.safeParse({ email: 'learner@example.com', password: 'password' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'not-an-email', password: 'password' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'learner@example.com', password: '' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'learner@example.com', password: 'x'.repeat(129) }).success).toBe(false);
  });

  it('recognizes provider rate-limit details without exposing them to the client', () => {
    expect(isProviderRateLimitError({ status: 429, message: 'provider detail' })).toBe(true);
    expect(isProviderRateLimitError({ code: 'over_request_rate_limit' })).toBe(true);
    expect(isProviderRateLimitError({ message: 'Too many requests' })).toBe(true);
    expect(isProviderRateLimitError({ status: 400, message: 'Invalid login credentials' })).toBe(false);
    expect(isProviderRateLimitError(null)).toBe(false);
  });

  it('rejects malformed login payloads before attempting provider authentication', async () => {
    const response = await request(app).post('/api/auth/login').send({ email: 'invalid', password: '' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('does not allow logout endpoints to be called without an authenticated session', async () => {
    const [logout, logoutAll] = await Promise.all([
      request(app).post('/api/auth/logout'),
      request(app).post('/api/auth/logout-all'),
    ]);
    expect(logout.status).toBe(401);
    expect(logoutAll.status).toBe(401);
  });

  it('handles a missing refresh cookie without issuing an access token', async () => {
    const response = await request(app).post('/api/auth/refresh');
    expect([401, 503]).toContain(response.status);
    expect(response.body.session?.accessToken).toBeUndefined();
    expect(response.body.error.code).toMatch(/SESSION_EXPIRED|AUTH_UNAVAILABLE/);
  });

  it('does not count automatic refresh calls against the manual login-attempt limit', async () => {
    // A new browser session may call refresh during auth initialization before its first sign-in.
    for (let attempt = 0; attempt < 21; attempt += 1) {
      const refresh = await request(app).post('/api/auth/refresh');
      expect(refresh.status).not.toBe(429);
    }

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'learner@example.com', password: '' });
    expect(login.status).toBe(400);
    expect(login.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('keeps the credential-attempt protection scoped to the same normalized account', async () => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'Limit-Check@example.com', password: '' });
      expect(response.status).toBe(400);
    }

    const otherLearner = await request(app)
      .post('/api/auth/login')
      .send({ email: 'another-learner@example.com', password: '' });
    expect(otherLearner.status).toBe(400);

    const repeatedAccount = await request(app)
      .post('/api/auth/login')
      .send({ email: 'limit-check@example.com', password: '' });
    expect(repeatedAccount.status).toBe(429);
    expect(repeatedAccount.body.error.code).toBe('AUTH_RATE_LIMITED');
  });
});
