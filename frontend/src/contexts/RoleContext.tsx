import React, { createContext, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import { apiFetch, getStoredToken, setStoredToken } from '../lib/api';

export type AppRole = 'user' | 'expert' | 'admin';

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
  setPreviewRole: (role: AppRole) => void;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signup: (payload: {
    email: string;
    password: string;
    displayName?: string;
    ageBand?: 'under_18' | '18_24' | '25_29';
  }) => Promise<{ ok: boolean; emailVerificationRequired?: boolean; error?: string }>;
  logout: (everywhere?: boolean) => Promise<void>;
}

const RoleContext = createContext<RoleContextValue | null>(null);

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [previewRole, setPreviewRole] = useState<AppRole>('user');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthLoading(false);
      return;
    }
    apiFetch<{ user: AuthUser }>('/api/auth/me')
      .then((res) => {
        if (res.data?.user) {
          setUser(res.data.user);
        } else {
          setStoredToken(null);
        }
      })
      .finally(() => setAuthLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiFetch<{
      session: { accessToken: string };
      profile: { role: AppRole };
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    if (res.error || !res.data?.session?.accessToken) {
      return { ok: false, error: res.error?.message || 'Login failed' };
    }

    setStoredToken(res.data.session.accessToken);
    const me = await apiFetch<{ user: AuthUser }>('/api/auth/me');
    if (me.data?.user) setUser(me.data.user);
    return { ok: true };
  };

  const signup = async (payload: {
    email: string;
    password: string;
    displayName?: string;
    ageBand?: 'under_18' | '18_24' | '25_29';
  }) => {
    const res = await apiFetch<{
      emailVerificationRequired: boolean;
      session: { accessToken: string } | null;
    }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (res.error || !res.data) {
      return { ok: false, error: res.error?.message || 'Signup failed' };
    }

    if (res.data.session?.accessToken) {
      setStoredToken(res.data.session.accessToken);
      const me = await apiFetch<{ user: AuthUser }>('/api/auth/me');
      if (me.data?.user) setUser(me.data.user);
    }

    return { ok: true, emailVerificationRequired: res.data.emailVerificationRequired };
  };

  const logout = async (everywhere = false) => {
    if (everywhere) {
      await apiFetch('/api/auth/logout-all', { method: 'POST' });
    }
    setStoredToken(null);
    setUser(null);
  };

  // Authoritative role comes from server when signed in
  const effectiveRole: AppRole = user ? user.role : previewRole;

  return (
    <RoleContext.Provider
      value={{
        role: effectiveRole,
        user,
        authLoading,
        setPreviewRole,
        login,
        signup,
        logout,
      }}
    >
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
  const { role } = useRole();
  const { t } = useI18n();

  if (role !== allowedRole) {
    const fallbackHome =
      role === 'expert' ? '/expert' : role === 'admin' ? '/admin' : '/app';

    return (
      <main
        className="min-h-[70vh] flex items-center justify-center p-4"
        aria-labelledby="access-denied-heading"
      >
        <div className="cp-card max-w-md w-full text-center space-y-4">
          <div
            className="mx-auto w-14 h-14 rounded-2xl flex items-center justify-center"
            style={{ backgroundColor: 'var(--danger-coral-soft)', color: 'var(--danger-coral)' }}
          >
            <ShieldAlert size={28} aria-hidden="true" />
          </div>
          <h1 id="access-denied-heading" className="text-xl font-extrabold">
            {t('accessDeniedTitle')}
          </h1>
          <p className="text-sm" style={{ color: 'var(--ink-secondary)' }}>
            {t('accessDeniedBody')}
          </p>
          <Link to={fallbackHome} className="cp-btn cp-btn-primary w-full">
            {t('backHome')}
          </Link>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
