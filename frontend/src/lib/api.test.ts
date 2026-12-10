import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetch, getStoredToken, isExplicitlySignedOut, markSignedOut, setStoredToken } from './api';

function useMemoryStorage() {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  });
  return values;
}

afterEach(() => vi.unstubAllGlobals());

describe('authenticated API session handling', () => {
  it('refreshes an expired access token and retries the original API request', async () => {
    useMemoryStorage();
    setStoredToken('expired-access-token');
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ error: { code: 'INVALID_TOKEN', message: 'Expired' } }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ session: { accessToken: 'fresh-access-token' } }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ user: { id: 'u1' } }) });
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetch<{ user: { id: string } }>('/api/auth/me')).resolves.toMatchObject({
      data: { user: { id: 'u1' } }, status: 200,
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1]?.[0]).toContain('/api/auth/refresh');
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ method: 'POST', credentials: 'include' });
    expect(fetchMock.mock.calls[2]?.[1]?.headers).toBeInstanceOf(Headers);
    expect((fetchMock.mock.calls[2]?.[1]?.headers as Headers).get('Authorization')).toBe('Bearer fresh-access-token');
  });

  it('clears invalid access state and records an explicit sign-out locally', () => {
    useMemoryStorage();
    setStoredToken('old-token');
    expect(getStoredToken()).toBe('old-token');
    markSignedOut();
    expect(getStoredToken()).toBeNull();
    expect(isExplicitlySignedOut()).toBe(true);
  });

  it('does not refresh or change state on public authentication failures', async () => {
    useMemoryStorage();
    setStoredToken('old-token');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid' } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetch('/api/auth/login', { method: 'POST', body: '{}' })).resolves.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getStoredToken()).toBe('old-token');
  });
});
