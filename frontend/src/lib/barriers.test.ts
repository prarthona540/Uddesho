import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchBarriersPlaybook } from './barriers';

afterEach(() => vi.unstubAllGlobals());

describe('barriers playbook API client', () => {
  it('loads available topics and catalogue resources from the backend', async () => {
    const payload = {
      barriers: [{ id: 'data', guidanceBn: 'পরামর্শ', guidanceEn: 'Guidance' }],
      resources: [],
    };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => payload });
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchBarriersPlaybook()).resolves.toEqual(payload);
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/api/barriers'), expect.any(Object));
  });

  it('surfaces unavailable API content as an error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ error: { code: 'BARRIER_RESOURCES_FAILED', message: 'Unavailable' } }),
    }));
    await expect(fetchBarriersPlaybook()).rejects.toThrow('Unavailable');
  });
});
