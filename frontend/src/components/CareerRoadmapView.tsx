import { Check, Circle, Compass, LoaderCircle, Milestone, RefreshCw } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import type { RoadmapItem } from '../lib/roadmap';

function formatDate(value: string, lang: 'bn' | 'en') {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en', { dateStyle: 'medium' }).format(date);
}

export function CareerRoadmapView({
  items,
  updatingStep,
  successStep,
  updateError,
  onComplete,
}: {
  items: readonly RoadmapItem[];
  updatingStep: string | null;
  successStep: string | null;
  updateError: boolean;
  onComplete: (stepKey: string) => void;
}) {
  const { lang, t, num } = useI18n();
  const completed = items.filter((item) => item.done).length;
  const pending = items.length - completed;
  const progress = items.length ? Math.round(completed / items.length * 100) : 0;

  return (
    <section className="space-y-5" aria-labelledby="roadmap-title">
      <header className="cp-card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <span className="rounded-2xl p-3" style={{ backgroundColor: 'var(--brand-primary-soft)', color: 'var(--brand-primary)' }}>
            <Compass size={25} aria-hidden="true" />
          </span>
          <div>
            <h1 id="roadmap-title" className="text-2xl font-extrabold">{t('roadmapTitle')}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6" style={{ color: 'var(--ink-secondary)' }}>{t('roadmapIntro')}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-sm font-semibold" aria-label={t('roadmapSummary')}>
          <span className="rounded-full px-3 py-1" style={{ backgroundColor: 'var(--brand-primary-soft)', color: 'var(--brand-primary)' }}>{t('roadmapCompleted')}: {num(completed)}</span>
          <span className="rounded-full px-3 py-1" style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--ink-secondary)' }}>{t('roadmapPending')}: {num(pending)}</span>
        </div>
      </header>

      {items.length === 0 ? (
        <div className="cp-card space-y-2 p-6" role="status">
          <h2 className="text-lg font-extrabold">{t('roadmapEmptyTitle')}</h2>
          <p className="text-sm leading-6" style={{ color: 'var(--ink-secondary)' }}>{t('roadmapEmptyBody')}</p>
        </div>
      ) : (
        <>
          <section className="cp-card space-y-3 p-5" aria-labelledby="roadmap-overview-title">
            <div className="flex items-center justify-between gap-3">
              <h2 id="roadmap-overview-title" className="font-extrabold">{t('roadmapOverview')}</h2>
              <span className="text-sm font-bold">{num(completed)} / {num(items.length)} · {num(progress)}%</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full" role="progressbar" aria-label={t('roadmapOverview')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} style={{ backgroundColor: 'var(--border-subtle)' }}>
              <div className="h-full rounded-full" style={{ width: `${progress}%`, backgroundColor: 'var(--brand-primary)' }} />
            </div>
            <p className="text-xs leading-5" style={{ color: 'var(--ink-secondary)' }}>{t('roadmapStructureNote')}</p>
          </section>

          {successStep && <p className="cp-card flex items-center gap-2 p-4 text-sm font-semibold" role="status"><Check size={18} aria-hidden="true" />{t('roadmapUpdateSuccess')}</p>}
          {updateError && <p className="cp-card p-4 text-sm font-semibold" role="alert" style={{ color: 'var(--danger-coral)' }}>{t('roadmapUpdateError')}</p>}

          <section className="cp-card p-5" aria-labelledby="roadmap-items-title">
            <h2 id="roadmap-items-title" className="mb-5 flex items-center gap-2 text-lg font-extrabold"><Milestone size={20} aria-hidden="true" />{t('roadmapItemsTitle')}</h2>
            <ol className="m-0 list-none space-y-0 p-0">
              {items.map((item, index) => {
                const date = formatDate(item.updatedAt, lang);
                const busy = updatingStep === item.stepKey;
                return (
                  <li key={item.stepKey} className="relative flex gap-3 pb-6 last:pb-0">
                    {index < items.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[11px] top-6 w-px" style={{ backgroundColor: 'var(--border-subtle)' }} />}
                    <span className="relative z-10 mt-0.5 shrink-0" style={{ color: item.done ? 'var(--brand-primary)' : 'var(--ink-muted)' }}>
                      {item.done ? <Check size={23} aria-hidden="true" /> : <Circle size={23} aria-hidden="true" />}
                    </span>
                    <div className="min-w-0 flex-1 rounded-xl border p-4" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 space-y-2">
                          <p className="text-xs font-bold uppercase" style={{ color: 'var(--ink-muted)' }}>{t('roadmapSavedKey')}</p>
                          <code className="block break-all text-sm font-bold">{item.stepKey}</code>
                          <p className="text-sm leading-6" style={{ color: 'var(--ink-secondary)' }}>{t('roadmapDescriptionUnavailable')}</p>
                          {date && <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>{t('roadmapUpdatedAt')}: {date}</p>}
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <span className="rounded-full px-3 py-1 text-xs font-bold" style={{ backgroundColor: item.done ? 'var(--brand-primary-soft)' : 'var(--bg-subtle)', color: item.done ? 'var(--brand-primary)' : 'var(--ink-secondary)' }}>
                            {item.done ? t('roadmapStatusCompleted') : t('roadmapStatusPending')}
                          </span>
                          {!item.done && (
                            <button type="button" className="cp-btn cp-btn-primary min-h-10" disabled={updatingStep !== null} onClick={() => onComplete(item.stepKey)}>
                              {busy ? <LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> : <Check size={17} aria-hidden="true" />}
                              {busy ? t('roadmapSaving') : t('roadmapMarkComplete')}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </>
      )}
      <div className="flex items-start gap-2 text-xs leading-5" style={{ color: 'var(--ink-secondary)' }}>
        <RefreshCw size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p>{t('roadmapProgressDisclaimer')}</p>
      </div>
    </section>
  );
}

export function CareerRoadmapStatus({ kind, onRetry }: { kind: 'loading' | 'error' | 'signedOut'; onRetry?: () => void }) {
  const { t } = useI18n();
  const heading = kind === 'loading' ? t('roadmapLoading') : kind === 'error' ? t('roadmapErrorTitle') : t('roadmapSignInTitle');
  const body = kind === 'loading' ? t('roadmapLoadingBody') : kind === 'error' ? t('roadmapErrorBody') : t('roadmapSignInBody');
  return (
    <section className="cp-card mx-auto max-w-2xl space-y-3 p-6 text-center" aria-live="polite" aria-busy={kind === 'loading'}>
      <h1 className="text-xl font-extrabold">{heading}</h1>
      <p className="text-sm leading-6" style={{ color: 'var(--ink-secondary)' }}>{body}</p>
      {kind === 'error' && onRetry && <button type="button" className="cp-btn cp-btn-primary min-h-11" onClick={onRetry}>{t('roadmapRetry')}</button>}
    </section>
  );
}
