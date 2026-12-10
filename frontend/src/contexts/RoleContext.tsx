import React, { createContext, useContext, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import { apiFetch, AUTH_SESSION_EXPIRED_EVENT, getStoredToken, isExplicitlySignedOut, markSignedOut, refreshStoredAccessToken, setStoredToken } from '../lib/api';
import { getProtectedRouteState, getRoleLandingPath, type AppRole, type AuthErrorCode, type LoginResult } from '../lib/auth';

export type { AppRole } from '../lib/auth';

export interface AuthUser {
  id: string;
  email: string;
  role: AppRole;
  expert_status: 'none' | 'pending' | 'approved' | 'suspended';
  age_band: 'under_18' | '18_24' | '25_29' | null;
  display_name: string;
}

interface RoleContextValue {
  role: AppRole;
  user: AuthUser | null;
  authLoading: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  signup: (payload: {
    email: string;
    password: string;
    displayName?: string;
    ageBand?: 'under_18' | '18_24' | '25_29';
  }) => Promise<{ ok: boolean; emailVerificationRequired?: boolean; error?: string }>;
  logout: (everywhere?: boolean) => Promise<void>;
}

const RoleContext = createContext<RoleContextValue | null>(null);

function authErrorCode(code: string | undefined): AuthErrorCode {
  if (code === 'INVALID_CREDENTIALS' || code === 'AUTH_RATE_LIMITED' || code === 'AUTH_UNAVAILABLE' || code === 'PROFILE_MISSING' || code === 'SESSION_EXPIRED' || code === 'NETWORK_ERROR') {
    return code;
  }
  return 'UNKNOWN';
}

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const handleExpired = () => setUser(null);
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleExpired);

    const initializeSession = async () => {
      try {
        if (isExplicitlySignedOut()) return;
        let token = getStoredToken();
        if (!token) {
          await refreshStoredAccessToken();
          token = getStoredToken();
        }
        if (!token) return;

        const response = await apiFetch<{ user: AuthUser }>('/api/auth/me');
        if (response.data?.user) setUser(response.data.user);
        else if (response.status === 401 || response.error?.code === 'PROFILE_MISSING') setStoredToken(null);
      } catch {
        // A failed profile request must never create an authenticated client state.
        setUser(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    };

    void initializeSession();
    return () => {
      active = false;
      window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, handleExpired);
    };
  }, []);

  const login = async (email: string, password: string): Promise<LoginResult> => {
    const response = await apiFetch<{ session: { accessToken: string } }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim(), password }),
    });
    if (response.error || !response.data?.session?.accessToken) {
      return { ok: false, errorCode: authErrorCode(response.error?.code) };
    }
    if (!setStoredToken(response.data.session.accessToken)) {
      return { ok: false, errorCode: 'SESSION_STORAGE_FAILED' };
    }

    const profile = await apiFetch<{ user: AuthUser }>('/api/auth/me');
    if (!profile.data?.user) {
      setStoredToken(null);
      return { ok: false, errorCode: authErrorCode(profile.error?.code) };
    }
    setUser(profile.data.user);
    return { ok: true, user: profile.data.user };
  };

  const signup = async (payload: {
    email: string;
    password: string;
    displayName?: string;
    ageBand?: 'under_18' | '18_24' | '25_29';
  }) => {
    const response = await apiFetch<{
      emailVerificationRequired: boolean;
      session: { accessToken: string } | null;
    }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (response.error || !response.data) {
      return { ok: false, error: response.error?.message || 'Signup failed' };
    }

    if (response.data.session?.accessToken) {
      if (!setStoredToken(response.data.session.accessToken)) return { ok: false, error: 'Session could not be stored' };
      const profile = await apiFetch<{ user: AuthUser }>('/api/auth/me');
      if (!profile.data?.user) {
        setStoredToken(null);
        return { ok: false, error: 'Could not load account profile' };
      }
      setUser(profile.data.user);
    }

    return { ok: true, emailVerificationRequired: response.data.emailVerificationRequired };
  };

  const logout = async (everywhere = false) => {
    try {
      if (getStoredToken()) {
        await apiFetch(everywhere ? '/api/auth/logout-all' : '/api/auth/logout', { method: 'POST' });
      }
    } finally {
      markSignedOut();
      setUser(null);
    }
  };

  // The role comes only from the authenticated server profile. No preview role grants access.
  const role: AppRole = user?.role ?? 'user';

  return (
    <RoleContext.Provider value={{ role, user, authLoading, login, signup, logout }}>
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error('useRole must be used inside RoleProvider');
  return ctx;
}

export function RoleGuard({
  allowedRole,
  children,
}: {
  allowedRole: AppRole;
  children: React.ReactNode;
}) {
  const { user, authLoading } = useRole();
  const { t } = useI18n();
  const location = useLocation();
  const access = getProtectedRouteState(authLoading, user?.role ?? null, allowedRole);
  const returnTo = `${location.pathname}${location.search}${location.hash}`;

  if (access === 'loading') {
    return <main className="cp-card mx-auto mt-8 max-w-xl p-6 text-center" aria-live="polite" aria-busy="true">{t('authCheckingSession')}</main>;
  }

  if (access === 'sign-in') {
    return (
      <main className="min-h-[70vh] flex items-center justify-center p-4" aria-labelledby="sign-in-required-heading">
        <section className="cp-card max-w-md w-full space-y-4 text-center">
          <h1 id="sign-in-required-heading" className="text-xl font-extrabold">{t('signInRequiredTitle')}</h1>
          <p className="text-sm leading-6" style={{ color: 'var(--ink-secondary)' }}>{t('signInRequiredBody')}</p>
          <Link to="/sign-in" state={{ from: returnTo }} className="cp-btn cp-btn-primary inline-flex min-h-11 w-full items-center justify-center">
            {t('signInAction')}
          </Link>
        </section>
      </main>
    );
  }

  if (access === 'forbidden') {
    const fallbackHome = getRoleLandingPath(user!.role);
    return (
      <main className="min-h-[70vh] flex items-center justify-center p-4" aria-labelledby="access-denied-heading">
        <div className="cp-card max-w-md w-full space-y-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: 'var(--danger-coral-soft)', color: 'var(--danger-coral)' }}>
            <ShieldAlert size={28} aria-hidden="true" />
          </div>
          <h1 id="access-denied-heading" className="text-xl font-extrabold">{t('accessDeniedTitle')}</h1>
          <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>{t('accessDeniedBody')}</p>
          <Link to={fallbackHome} className="cp-btn cp-btn-primary inline-flex min-h-11 w-full items-center justify-center">{t('backHome')}</Link>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
