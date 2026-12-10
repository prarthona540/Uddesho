import { ArrowDown, ArrowUpRight, BookOpen, CircleHelp, Wifi, Laptop } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import type { BarrierGuidance, BarrierId, BarrierResource } from '../lib/barriers';

const BARRIER_LABELS: Record<BarrierId, 'barrierDataTitle' | 'barrierDeviceTitle'> = {
  data: 'barrierDataTitle',
  device: 'barrierDeviceTitle',
};

const BARRIER_ICONS = { data: Wifi, device: Laptop } as const;

export function BarriersPlaybookView({
  barriers,
  resources,
  lang,
}: {
  barriers: readonly BarrierGuidance[];
  resources: readonly BarrierResource[];
  lang: 'bn' | 'en';
}) {
  const { t, num } = useI18n();
  return (
    <section className="space-y-5" aria-labelledby="barriers-title">
      <header className="cp-card space-y-3 p-5 sm:p-6">
        <p className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--brand-primary)' }}><CircleHelp size={18} aria-hidden="true" />{t('barriersEyebrow')}</p>
        <h1 id="barriers-title" className="text-2xl font-extrabold">{t('barriersTitle')}</h1>
        <p className="max-w-3xl text-sm leading-6" style={{ color: 'var(--ink-secondary)' }}>{t('barriersIntro')}</p>
      </header>

      {barriers.length > 0 ? (
        <section className="space-y-4" aria-labelledby="barriers-topics-title">
          <div className="flex items-center justify-between gap-3">
            <h2 id="barriers-topics-title" className="text-lg font-extrabold">{t('barriersTopicsTitle')}</h2>
            <a href="#available-resources" className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold" style={{ color: 'var(--brand-primary)' }}>
              {t('barriersJumpResources')} <ArrowDown size={16} aria-hidden="true" />
            </a>
          </div>
          <nav aria-label={t('barriersTopicsTitle')} className="grid gap-3 sm:grid-cols-2">
            {barriers.map((barrier) => {
              const Icon = BARRIER_ICONS[barrier.id];
              return (
                <a key={barrier.id} href={`#barrier-${barrier.id}`} className="cp-card flex min-h-20 items-center gap-3 p-4 font-bold transition-colors hover:border-[var(--brand-primary)]">
                  <span className="rounded-xl p-2" style={{ backgroundColor: 'var(--brand-primary-soft)', color: 'var(--brand-primary)' }}><Icon size={20} aria-hidden="true" /></span>
                  <span>{t(BARRIER_LABELS[barrier.id])}</span>
                </a>
              );
            })}
          </nav>
          <p className="text-xs leading-5" style={{ color: 'var(--ink-secondary)' }}>{t('barriersContentNote')}</p>
          <div className="space-y-4">
            {barriers.map((barrier) => {
              const Icon = BARRIER_ICONS[barrier.id];
              return (
                <article key={barrier.id} id={`barrier-${barrier.id}`} className="cp-card scroll-mt-6 space-y-4 p-5" aria-labelledby={`barrier-heading-${barrier.id}`}>
                  <h3 id={`barrier-heading-${barrier.id}`} className="flex items-center gap-3 text-lg font-extrabold">
                    <span className="rounded-xl p-2" style={{ backgroundColor: 'var(--brand-primary-soft)', color: 'var(--brand-primary)' }}><Icon size={20} aria-hidden="true" /></span>
                    {t(BARRIER_LABELS[barrier.id])}
                  </h3>
                  <div className="rounded-xl p-4" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                    <p className="mb-2 text-xs font-bold uppercase" style={{ color: 'var(--ink-muted)' }}>{t('barriersExistingGuidance')}</p>
                    <p className="text-sm leading-7">{lang === 'bn' ? barrier.guidanceBn : barrier.guidanceEn}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="cp-card space-y-2 p-5" role="status">
          <h2 className="font-extrabold">{t('barriersEmptyTitle')}</h2>
          <p className="text-sm leading-6" style={{ color: 'var(--ink-secondary)' }}>{t('barriersEmptyBody')}</p>
        </section>
      )}

      <section id="available-resources" className="cp-card scroll-mt-6 space-y-4 p-5" aria-labelledby="barriers-resources-title">
        <div className="flex items-center gap-3">
          <span className="rounded-xl p-2" style={{ backgroundColor: 'var(--brand-primary-soft)', color: 'var(--brand-primary)' }}><BookOpen size={20} aria-hidden="true" /></span>
          <div>
            <h2 id="barriers-resources-title" className="text-lg font-extrabold">{t('barriersResourcesTitle')}</h2>
            <p className="mt-1 text-xs leading-5" style={{ color: 'var(--ink-secondary)' }}>{t('barriersResourcesNote')}</p>
          </div>
        </div>
        {resources.length === 0 ? (
          <p className="text-sm leading-6" role="status" style={{ color: 'var(--ink-secondary)' }}>{t('barriersNoResources')}</p>
        ) : (
          <ul className="grid list-none gap-3 p-0 sm:grid-cols-2">
            {resources.map((resource) => (
              <li key={resource.id} className="rounded-xl border p-4" style={{ borderColor: 'var(--border-subtle)' }}>
                <p className="mb-1 text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>{resource.track} · {t('barriersResourceStep')} {num(resource.stepIndex)}</p>
                <a href={resource.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-bold underline underline-offset-4" style={{ color: 'var(--brand-primary)' }}>
                  {lang === 'bn' ? resource.titleBn : resource.titleEn} <ArrowUpRight size={16} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

export function BarriersPlaybookStatus({ kind, onRetry }: { kind: 'loading' | 'error' | 'signedOut'; onRetry?: () => void }) {
  const { t } = useI18n();
  const heading = kind === 'loading' ? t('barriersLoading') : kind === 'error' ? t('barriersErrorTitle') : t('barriersSignInTitle');
  const body = kind === 'loading' ? t('barriersLoadingBody') : kind === 'error' ? t('barriersErrorBody') : t('barriersSignInBody');
  return (
    <section className="cp-card mx-auto max-w-2xl space-y-3 p-6 text-center" aria-live="polite" aria-busy={kind === 'loading'}>
      <h1 className="text-xl font-extrabold">{heading}</h1>
      <p className="text-sm leading-6" style={{ color: 'var(--ink-secondary)' }}>{body}</p>
      {kind === 'error' && onRetry && <button type="button" className="cp-btn cp-btn-primary min-h-11" onClick={onRetry}>{t('barriersRetry')}</button>}
    </section>
  );
}
