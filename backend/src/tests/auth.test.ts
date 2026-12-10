import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../index.js';
import { loginSchema } from '../routes/auth.js';

describe('sign-in API validation and session boundaries', () => {
  it('accepts only a valid email and non-empty bounded password', () => {
    expect(loginSchema.safeParse({ email: 'learner@example.com', password: 'password' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'not-an-email', password: 'password' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'learner@example.com', password: '' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'learner@example.com', password: 'x'.repeat(129) }).success).toBe(false);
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
});
