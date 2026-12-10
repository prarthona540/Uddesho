import { afterEach, describe, expect, it, vi } from 'vitest';
import { completeRoadmapItem, fetchRoadmap } from './roadmap';

afterEach(() => vi.unstubAllGlobals());

describe('roadmap API client', () => {
  it('loads existing learner roadmap items', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ items: [{ stepKey: 'task_a', done: false, updatedAt: '2026-12-10' }] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchRoadmap()).resolves.toEqual([{ stepKey: 'task_a', done: false, updatedAt: '2026-12-10' }]);
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/api/roadmap'), expect.any(Object));
  });

  it('sends an idempotent complete-only update without a client-supplied user ID', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ item: { stepKey: 'task_a', done: true, updatedAt: '2026-12-10' } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(completeRoadmapItem('task_a')).resolves.toEqual({
      stepKey: 'task_a', done: true, updatedAt: '2026-12-10',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/roadmap/complete'),
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ stepKey: 'task_a', done: true }) }),
    );
    expect(fetchMock.mock.calls[0]?.[1]?.body).not.toContain('userId');
  });

  it('surfaces an API error instead of pretending the update succeeded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ error: { code: 'ROADMAP_ITEM_NOT_FOUND', message: 'Not found' } }),
    }));
    await expect(completeRoadmapItem('missing')).rejects.toThrow('Not found');
  });
});
