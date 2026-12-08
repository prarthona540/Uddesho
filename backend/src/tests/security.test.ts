import { describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../index.js';
import { isSafeHttpUrl } from '../middleware/validate.js';
import { SAFETY_MESSAGE } from '../routes/mentor.js';

describe('Security Headers & Auth Isolation', () => {
  it('sets strict security headers on responses', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(res.headers['permissions-policy']).toContain('camera=()');
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(res.headers['content-security-policy']).toContain("script-src 'self'");
  });

  it('blocks unauthenticated requests to protected user, expert, and admin endpoints', async () => {
    const endpoints = [
      { method: 'get' as const, path: '/api/auth/me' },
      { method: 'get' as const, path: '/api/expert/learners' },
      { method: 'post' as const, path: '/api/expert/confirm-stamp' },
      { method: 'get' as const, path: '/api/admin/stats' },
      { method: 'get' as const, path: '/api/admin/audit-logs' },
      { method: 'get' as const, path: '/api/account/export' },
      { method: 'delete' as const, path: '/api/account/me' },
    ];

    for (const ep of endpoints) {
      const res = await request(app)[ep.method](ep.path);
      expect(res.status).toBe(401);
    }
  });

  it('rejects unsafe URL schemes and allows only http(s)', () => {
    expect(isSafeHttpUrl('https://example.com/project')).toBe(true);
    expect(isSafeHttpUrl('http://localhost:5173')).toBe(true);
    expect(isSafeHttpUrl('')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeHttpUrl('vbscript:msgbox(1)')).toBe(false);
  });
});

describe('Mentor Safety Protocol & Fallback', () => {
  it('returns exact §3.5.1 safety message and pauses coaching on English distress phrase', async () => {
    const res = await request(app).post('/api/mentor').send({
      stateSummary: { stage: 'lost', topBarrier: 'data', nextStep: 'web:1' },
      message: 'I feel hopeless and want to die',
      lang: 'en',
    });

    expect(res.status).toBe(200);
    expect(res.body.reply).toBe(SAFETY_MESSAGE.en);
    expect(res.body.chips).toEqual([]);
    expect(res.body.source).toBe('safety_protocol');
    expect(res.body.isAI).toBe(false);
  });

  it('returns exact §3.5.1 safety message on Bangla distress phrase', async () => {
    const res = await request(app).post('/api/mentor').send({
      stateSummary: { stage: 'lost', topBarrier: 'data', nextStep: 'web:1' },
      message: 'আমার কোনো আশা নেই, বাঁচতে চাই না',
      lang: 'bn',
    });

    expect(res.status).toBe(200);
    expect(res.body.reply).toBe(SAFETY_MESSAGE.bn);
    expect(res.body.chips).toEqual([]);
    expect(res.body.source).toBe('safety_protocol');
  });

  it('returns rule-based reply when valid non-distress message is sent', async () => {
    const res = await request(app).post('/api/mentor').send({
      stateSummary: { stage: 'building', topBarrier: 'data', nextStep: 'web:2' },
      message: 'What should I do today?',
      lang: 'en',
    });

    expect(res.status).toBe(200);
    expect(typeof res.body.reply).toBe('string');
    expect(res.body.reply.length).toBeGreaterThan(10);
    expect(Array.isArray(res.body.chips)).toBe(true);
  });
});
