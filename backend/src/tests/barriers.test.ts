import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../index.js';

describe('Barriers Playbook API authorization', () => {
  it('requires learner authentication before returning playbook content', async () => {
    const response = await request(app).get('/api/barriers');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });
});
