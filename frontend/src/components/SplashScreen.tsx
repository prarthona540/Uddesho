import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/useI18n';

const SPLASH_KEY = 'career-poth-splash-shown';

/**
 * Branded splash screen:
 * - SVG stroke animation of the human-body path logo
 * - Indeterminate loading bar (never shows a fake percentage)
 * - Lasts at most 1.2s and is skipped on repeat visits in the same session
 * - Static logo with simple fade under prefers-reduced-motion
 */
export function SplashScreen({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const [fading, setFading] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SPLASH_KEY) === '1') {
        onDone();
        return;
      }
      sessionStorage.setItem(SPLASH_KEY, '1');
    } catch {
      // ignore sessionStorage errors
    }

    const fadeTimer = window.setTimeout(() => setFading(true), 950);
    const doneTimer = window.setTimeout(() => onDone(), 1200);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 px-6 transition-opacity duration-200 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{ backgroundColor: 'var(--bg-page)', color: 'var(--ink-primary)' }}
      role="status"
      aria-live="polite"
    >
      <svg
        width="96"
        height="96"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="16" fill="var(--brand-primary)" />
        <circle cx="38" cy="15" r="5" fill="var(--accent-sun)" />
        <path
          d="M30 27c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"
          stroke="#FFFFFF"
          strokeWidth="4"
          strokeLinecap="round"
          className="cp-splash-stroke"
        />
        <path
          d="M18 48c0-7 10-8 14-12s6-6 6-10"
          stroke="var(--accent-sun)"
          strokeWidth="4.5"
          strokeLinecap="round"
          className="cp-splash-stroke"
        />
        <path
          d="M13 48c2 4 6 6 11 6h14c3 0 5-2 5-4.5S41 45 38 45H25"
          stroke="#FFFFFF"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="cp-splash-stroke"
        />
      </svg>

      <div className="text-center">
        <p className="text-xl font-extrabold">{t('appName')}</p>
        <p className="text-sm font-semibold mt-1" style={{ color: 'var(--ink-secondary)' }}>
          {t('splashLoading')}
        </p>
      </div>

      {/* Indeterminate progress bar — never a fake percentage */}
      <div
        className="w-48 h-2 rounded-full overflow-hidden"
        style={{ backgroundColor: 'var(--bg-subtle)' }}
        aria-hidden="true"
      >
        <div
          className="h-full w-2/5 rounded-full cp-splash-bar"
          style={{ backgroundColor: 'var(--brand-primary)' }}
        />
      </div>
    </div>
  );
}
