const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';
const TOKEN_KEY = 'career-poth-access-token';
const SIGNED_OUT_KEY = 'career-poth-explicit-sign-out';
export const AUTH_SESSION_EXPIRED_EVENT = 'career-poth:session-expired';

type RefreshResult = 'refreshed' | 'expired' | 'unavailable';
let refreshInFlight: Promise<RefreshResult> | null = null;

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): boolean {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.removeItem(SIGNED_OUT_KEY);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
    return true;
  } catch {
    return false;
  }
}

export function clearStoredToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage may be unavailable; the request still remains unauthenticated.
  }
}

export function markSignedOut() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.setItem(SIGNED_OUT_KEY, '1');
  } catch {
    clearStoredToken();
  }
}

export function isExplicitlySignedOut(): boolean {
  try {
    return localStorage.getItem(SIGNED_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

/** Refresh uses an HttpOnly cookie; refresh tokens never enter browser JavaScript storage. */
export async function refreshStoredAccessToken(): Promise<RefreshResult> {
  if (refreshInFlight) return refreshInFlight;

  const request = (async (): Promise<RefreshResult> => {
    try {
      const response = await fetch(`${API_BASE}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (response.status === 401 || response.status === 403) {
        clearStoredToken();
        return 'expired';
      }
      if (!response.ok) return 'unavailable';

      const json = await response.json().catch(() => ({}));
      const accessToken = json?.session?.accessToken;
      if (typeof accessToken !== 'string' || accessToken.length === 0) return 'expired';
      return setStoredToken(accessToken) ? 'refreshed' : 'unavailable';
    } catch {
      // Preserve the current state during transient network failures.
      return 'unavailable';
    }
  })();

  refreshInFlight = request;
  try {
    return await request;
  } finally {
    if (refreshInFlight === request) refreshInFlight = null;
  }
}

function notifySessionExpired() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT));
  }
}

async function sendRequest(path: string, options: RequestInit, token: string | null): Promise<Response> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include' });
}

async function toResult<T>(response: Response): Promise<{ data?: T; error?: { code: string; message: string }; status: number }> {
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    return {
      status: response.status,
      error: json?.error || { code: 'HTTP_ERROR', message: `Request failed (${response.status})` },
    };
  }
  return { status: response.status, data: json as T };
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<{ data?: T; error?: { code: string; message: string }; status: number }> {
  const originalToken = getStoredToken();
  try {
    let response = await sendRequest(path, options, originalToken);
    const refreshAllowed = !['/api/auth/login', '/api/auth/signup', '/api/auth/refresh'].includes(path);

    if (response.status === 401 && originalToken && refreshAllowed) {
      const refreshResult = await refreshStoredAccessToken();
      if (refreshResult === 'refreshed') {
        response = await sendRequest(path, options, getStoredToken());
      } else if (refreshResult === 'expired') {
        notifySessionExpired();
      }
    }

    return await toResult<T>(response);
  } catch {
    return { status: 0, error: { code: 'NETWORK_ERROR', message: 'Network request failed' } };
  }
}
