import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../index.js';

describe('Career Dashboard API authorization', () => {
  it('requires authentication before returning learner dashboard data', async () => {
    const response = await request(app).get('/api/dashboard');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });
});
