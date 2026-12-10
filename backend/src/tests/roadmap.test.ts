import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../index.js';
import { roadmapCompletionSchema } from '../routes/roadmap.js';

describe('Career Roadmap API authorization and validation', () => {
  it('requires authentication to read roadmap items', async () => {
    const response = await request(app).get('/api/roadmap');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('requires authentication before accepting completion requests', async () => {
    const response = await request(app).patch('/api/roadmap/complete').send({ stepKey: 'existing_step', done: true });
    expect(response.status).toBe(401);
  });

  it('accepts only a non-empty existing item key and a true completion action', () => {
    expect(roadmapCompletionSchema.safeParse({ stepKey: 'step_1', done: true }).success).toBe(true);
    expect(roadmapCompletionSchema.safeParse({ stepKey: '  ', done: true }).success).toBe(false);
    expect(roadmapCompletionSchema.safeParse({ stepKey: 'step_1', done: false }).success).toBe(false);
    expect(roadmapCompletionSchema.safeParse({ stepKey: 'step_1', done: true, userId: 'other' }).success).toBe(false);
  });
});
