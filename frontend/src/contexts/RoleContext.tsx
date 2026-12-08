import React, { createContext, useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';

export type AppRole = 'user' | 'expert' | 'admin';

interface RoleContextValue {
  role: AppRole;
  /** Phase 1 preview only; Phase 2 replaces this with server-verified Supabase session role */
  setPreviewRole: (role: AppRole) => void;
}

const RoleContext = createContext<RoleContextValue | null>(null);

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<AppRole>('user');

  return (
    <RoleContext.Provider value={{ role, setPreviewRole: setRole }}>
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
