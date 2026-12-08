import { Contrast, Moon, Sun } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import { useTheme } from '../contexts/ThemeContext';
import { useRole, type AppRole } from '../contexts/RoleContext';
import { LogoFull } from './Logo';

export function HeaderBar({ badgeText }: { badgeText?: string }) {
  const { lang, setLang, t } = useI18n();
  const { theme, contrast, textSize, toggleTheme, toggleContrast, stepTextSize } = useTheme();
  const { role, user, setPreviewRole, logout } = useRole();

  return (
    <header
      className="sticky top-0 z-30 border-b-2 no-print"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 cp-btn cp-btn-sun"
      >
        {t('skipToContent')}
      </a>

      <div className="max-w-6xl mx-auto px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <LogoFull variant={theme === 'dark' ? 'dark' : 'color'} size={36} />
          {badgeText && (
            <span
              className="hidden sm:inline-flex text-xs font-bold px-2.5 py-1 rounded-full"
              style={{
                backgroundColor: 'var(--brand-primary-soft)',
                color: 'var(--brand-primary)',
              }}
            >
              {badgeText}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Language dropdown: বাংলা / English */}
          <label htmlFor="lang-select" className="sr-only">
            {t('langLabel')}
          </label>
          <select
            id="lang-select"
            value={lang}
            onChange={(e) => setLang(e.target.value === 'en' ? 'en' : 'bn')}
            aria-label={t('langLabel')}
            className="min-h-[44px] px-2.5 rounded-xl border-2 font-bold text-sm cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-strong)',
              color: 'var(--ink-primary)',
            }}
          >
            <option value="bn">{t('langBn')}</option>
            <option value="en">{t('langEn')}</option>
          </select>

          {/* Text size A- / A+ */}
          <button
            type="button"
            onClick={() => stepTextSize(-1)}
            disabled={textSize === 0}
            aria-label={`${t('textSize')} -`}
            className="cp-btn cp-btn-ghost px-2.5 text-sm"
          >
            A-
          </button>
          <button
            type="button"
            onClick={() => stepTextSize(1)}
            disabled={textSize === 2}
            aria-label={`${t('textSize')} +`}
            className="cp-btn cp-btn-ghost px-2.5 text-sm"
          >
            A+
          </button>

          {/* Theme toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? t('themeDark') : t('themeLight')}
            aria-pressed={theme === 'dark'}
            className="cp-btn cp-btn-ghost px-2.5"
          >
            {theme === 'light' ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
          </button>

          {/* High-contrast toggle */}
          <button
            type="button"
            onClick={toggleContrast}
            aria-label={t('contrastToggle')}
            aria-pressed={contrast === 'high'}
            className={`cp-btn px-2.5 ${contrast === 'high' ? 'cp-btn-sun' : 'cp-btn-ghost'}`}
          >
            <Contrast size={18} aria-hidden="true" />
          </button>

          {!user ? (
            <>
              <label htmlFor="role-preview" className="sr-only">
                {t('switchRolePreview')}
              </label>
              <select
                id="role-preview"
                value={role}
                onChange={(e) => setPreviewRole(e.target.value as AppRole)}
                aria-label={t('switchRolePreview')}
                className="min-h-[44px] px-2 rounded-xl border-2 text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-sun-soft)',
                  borderColor: 'var(--accent-sun-dark)',
                  color: 'var(--accent-on-sun)',
                }}
              >
                <option value="user">{t('roleLearner')}</option>
                <option value="expert">{t('roleExpert')}</option>
                <option value="admin">{t('roleAdmin')}</option>
              </select>
            </>
          ) : (
            <button
              type="button"
              onClick={() => logout(false)}
              className="cp-btn cp-btn-ghost px-3 text-xs"
            >
              {user.display_name || user.email}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
