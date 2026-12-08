import { useI18n } from '../i18n/useI18n';
import type { DictKey } from '../i18n/dictionary';
import { Mascot } from '../components/Mascot';

export function PhasePlaceholder({
  titleKey,
  roleLabelKey,
  showNumbersDemo = false,
}: {
  titleKey: DictKey;
  roleLabelKey: DictKey;
  showNumbersDemo?: boolean;
}) {
  const { t, num } = useI18n();

  return (
    <section aria-labelledby="page-heading" className="space-y-4">
      <div className="cp-card flex items-center gap-4">
        <Mascot mood="idle" size={64} label={t('appName')} />
        <div>
          <span
            className="inline-block text-xs font-extrabold px-2.5 py-0.5 rounded-full mb-1"
            style={{
              backgroundColor: 'var(--accent-sun-soft)',
              color: 'var(--accent-on-sun)',
            }}
          >
            {t(roleLabelKey)} • {t('phase1Ready')}
          </span>
          <h1 id="page-heading" className="text-xl sm:text-2xl font-extrabold">
            {t(titleKey)}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--ink-secondary)' }}>
            {t('mascotWelcome')}
          </p>
        </div>
      </div>

      {showNumbersDemo && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="cp-card">
            <p className="text-xs font-bold uppercase" style={{ color: 'var(--ink-muted)' }}>
              {t('sampleBadge')}
            </p>
            <p className="text-3xl font-extrabold mt-1" style={{ color: 'var(--brand-primary)' }}>
              {num(31)} / {num(100)}
            </p>
            <p className="text-sm mt-1" style={{ color: 'var(--ink-secondary)' }}>
              {t('tagline')}
            </p>
          </div>

          <div className="cp-card flex flex-col justify-between gap-3">
            <p className="text-sm font-semibold">{t('comingPhase')}</p>
            <button type="button" className="cp-btn cp-btn-primary w-full sm:w-auto">
              {t('navQuiz')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
