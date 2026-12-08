import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Award,
  Compass,
  Home,
  MapPin,
  MessageCircleHeart,
  ShieldCheck,
  Briefcase,
  FileText,
  Info,
  Lock,
  HelpCircle,
  AlertTriangle,
  Navigation,
  FolderKanban,
  Database,
} from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import { HeaderBar } from '../components/HeaderBar';
import type { DictKey } from '../i18n/dictionary';

interface NavItem {
  to: string;
  labelKey: DictKey;
  icon: React.ComponentType<{ size?: number; 'aria-hidden'?: boolean }>;
  end?: boolean;
}

const MOBILE_TABS: NavItem[] = [
  { to: '/app', labelKey: 'navHome', icon: Home, end: true },
  { to: '/app/path', labelKey: 'navPath', icon: Compass },
  { to: '/app/passport', labelKey: 'navPassport', icon: Award },
  { to: '/app/map', labelKey: 'navMap', icon: MapPin },
  { to: '/app/mentor', labelKey: 'navMentor', icon: MessageCircleHeart },
];

const SIDEBAR_LINKS: NavItem[] = [
  { to: '/app', labelKey: 'navHome', icon: Home, end: true },
  { to: '/app/quiz', labelKey: 'navQuiz', icon: HelpCircle },
  { to: '/app/path', labelKey: 'navPath', icon: Compass },
  { to: '/app/barriers', labelKey: 'navBarriers', icon: AlertTriangle },
  { to: '/app/gps', labelKey: 'navGps', icon: Navigation },
  { to: '/app/passport', labelKey: 'navPassport', icon: Award },
  { to: '/app/projects', labelKey: 'navProjects', icon: FolderKanban },
  { to: '/app/shield', labelKey: 'navShield', icon: ShieldCheck },
  { to: '/app/tracker', labelKey: 'navTracker', icon: Briefcase },
  { to: '/app/cv', labelKey: 'navCv', icon: FileText },
  { to: '/app/map', labelKey: 'navMap', icon: MapPin },
  { to: '/app/mentor', labelKey: 'navMentor', icon: MessageCircleHeart },
  { to: '/app/my-data', labelKey: 'navMyData', icon: Database },
  { to: '/app/about', labelKey: 'navAbout', icon: Info },
  { to: '/app/privacy', labelKey: 'navPrivacy', icon: Lock },
];

export function LearnerLayout() {
  const { t } = useI18n();

  return (
    <div className="min-h-dvh flex flex-col">
      <HeaderBar badgeText={t('roleLearner')} />

      <div className="flex-1 max-w-6xl w-full mx-auto flex gap-6 px-3 py-4 pb-24 md:pb-8">
        {/* Desktop Sidebar */}
        <aside
          aria-label={t('roleLearner')}
          className="hidden md:flex flex-col w-60 shrink-0 gap-1 no-print"
        >
          <nav className="cp-card p-2 flex flex-col gap-1">
            {SIDEBAR_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 min-h-[44px] px-3 rounded-xl font-semibold text-sm transition-colors ${
                      isActive ? 'font-extrabold' : ''
                    }`
                  }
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

        {/* Main Content */}
        <main id="main-content" className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (360px+) */}
      <nav
        aria-label="Primary mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t-2 no-print"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <ul className="grid grid-cols-5 m-0 p-1 list-none">
          {MOBILE_TABS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className="flex flex-col items-center justify-center min-h-[48px] py-1 px-0.5 rounded-xl text-[11px] font-bold text-center"
                  style={({ isActive }) => ({
                    backgroundColor: isActive ? 'var(--brand-primary-soft)' : 'transparent',
                    color: isActive ? 'var(--brand-primary)' : 'var(--ink-secondary)',
                  })}
                >
                  <Icon size={20} aria-hidden />
                  <span className="truncate max-w-full mt-0.5">{t(item.labelKey)}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
