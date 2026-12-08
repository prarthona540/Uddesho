import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { BarChart3, BookOpen, Flag, ScrollText, ShieldCheck, UserCheck } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import { HeaderBar } from '../components/HeaderBar';
import type { DictKey } from '../i18n/dictionary';

const ADMIN_LINKS: { to: string; labelKey: DictKey; icon: React.ComponentType<{ size?: number; 'aria-hidden'?: boolean }>; end?: boolean }[] = [
  { to: '/admin', labelKey: 'admExperts', icon: UserCheck, end: true },
  { to: '/admin/moderation', labelKey: 'admModeration', icon: ShieldCheck },
  { to: '/admin/catalogue', labelKey: 'admCatalogue', icon: BookOpen },
  { to: '/admin/stats', labelKey: 'admStats', icon: BarChart3 },
  { to: '/admin/audit', labelKey: 'admAudit', icon: ScrollText },
  { to: '/admin/flags', labelKey: 'admFlags', icon: Flag },
];

export function AdminLayout() {
  const { t } = useI18n();

  return (
    <div className="min-h-dvh flex flex-col">
      <HeaderBar badgeText={t('roleAdmin')} />

      <div className="flex-1 max-w-6xl w-full mx-auto flex flex-col md:flex-row gap-6 px-3 py-4">
        <aside aria-label={t('roleAdmin')} className="md:w-60 shrink-0 no-print">
          <nav className="cp-card p-2 flex md:flex-col gap-1 overflow-x-auto">
            {ADMIN_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className="flex items-center gap-2.5 min-h-[44px] px-3 rounded-xl font-bold text-sm whitespace-nowrap"
                  style={({ isActive }) => ({
                    backgroundColor: isActive ? 'var(--brand-primary-soft)' : 'transparent',
                    color: isActive ? 'var(--brand-primary)' : 'var(--ink-primary)',
                  })}
                >
                  <Icon size={18} aria-hidden />
                  <span>{t(item.labelKey)}</span>
                </NavLink>
              );
            })}
          </nav>
        </aside>

        <main id="main-content" className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
