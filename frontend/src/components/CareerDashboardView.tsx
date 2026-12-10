import {
  Activity,
  ArrowUpRight,
  Award,
  BriefcaseBusiness,
  ClipboardCheck,
  Compass,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { CRI_PILLARS, type CriPillar } from '../lib/cri';
import type { CareerDashboardData } from '../lib/dashboard';
import { useI18n } from '../i18n/useI18n';
import type { DictKey } from '../i18n/dictionary';

const PILLAR_LABELS: Record<CriPillar, DictKey> = {
  selfAwareness: 'dashboardPillarSelfAwareness',
  skillReadiness: 'dashboardPillarSkillReadiness',
  practicalExperience: 'dashboardPillarPracticalExperience',
  careerPlanning: 'dashboardPillarCareerPlanning',
  professionalReadiness: 'dashboardPillarProfessionalReadiness',
};

function displayDate(value: string | null | undefined, lang: 'bn' | 'en') {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en', { dateStyle: 'medium' }).format(date);
}

function ProgressBar({ value, label }: { value: number; label: string }) {
  const bounded = Math.max(0, Math.min(100, value));
  return (
    <div
      className="h-2.5 overflow-hidden rounded-full"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={bounded}
      style={{ backgroundColor: 'var(--border-subtle)' }}
    >
      <div className="h-full rounded-full" style={{ width: `${bounded}%`, backgroundColor: 'var(--brand-primary)' }} />
    </div>
  );
}

function EmptyNote({ children }: { children: string }) {
  return <p className="text-sm leading-6" style={{ color: 'var(--ink-secondary)' }}>{children}</p>;
}

export function CareerDashboardView({ data }: { data: CareerDashboardData }) {
  const { t, num, lang } = useI18n();
  const firstName = data.profile.displayName.trim().split(/\s+/)[0];
  const snapshotDate = displayDate(data.cri?.snapshotDate, lang);
  const assessmentDate = displayDate(data.assessment?.updatedAt, lang);
  const activityDate = displayDate(data.recentActivity, lang);

  return (
    <div className="space-y-5">
      <section className="cp-card overflow-hidden p-5 sm:p-7" aria-labelledby="dashboard-title">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <p className="inline-flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--brand-primary)' }}>
              <Sparkles size={17} aria-hidden="true" /> {t('dashboardEyebrow')}
            </p>
            <h1 id="dashboard-title" className="text-2xl font-extrabold sm:text-3xl">
              {t('dashboardWelcome')}{firstName ? `, ${firstName}` : ''}
            </h1>
            <p className="max-w-2xl text-sm leading-6" style={{ color: 'var(--ink-secondary)' }}>{t('dashboardIntro')}</p>
          </div>
          <Link to="/app/quiz" className="cp-btn cp-btn-primary inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap">
            {t('dashboardQuizLink')} <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <article className="cp-card space-y-5 p-5" aria-labelledby="dashboard-cri-title">
          <div className="flex items-start gap-3">
            <span className="rounded-xl p-2" style={{ backgroundColor: 'var(--brand-primary-soft)', color: 'var(--brand-primary)' }}><Award aria-hidden="true" /></span>
            <div>
              <h2 id="dashboard-cri-title" className="text-lg font-extrabold">{t('dashboardCriTitle')}</h2>
              <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>{t('dashboardCriDisclaimer')}</p>
            </div>
          </div>
          {data.cri ? (
            <>
              <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
                <p className="text-4xl font-extrabold" aria-label={t('dashboardSavedCriScore')}>
                  {num(data.cri.score)}<span className="text-lg font-semibold" style={{ color: 'var(--ink-secondary)' }}>/100</span>
                </p>
                {snapshotDate && <p className="pb-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>{t('dashboardSnapshotDate')}: {snapshotDate}</p>}
              </div>
              <div className="space-y-3">
                <h3 className="font-bold">{t('dashboardPillarsTitle')}</h3>
                {CRI_PILLARS.map((pillar) => {
                  const score = data.cri?.pillars[pillar] ?? null;
                  return (
                    <div key={pillar} className="space-y-1.5">
                      <div className="flex justify-between gap-3 text-sm">
                        <span>{t(PILLAR_LABELS[pillar])}</span>
                        <span className="font-bold" style={{ color: 'var(--ink-secondary)' }}>
                          {score === null ? t('dashboardPillarUnavailable') : `${num(score)} / ${num(100)}`}
                        </span>
                      </div>
                      {score !== null && <ProgressBar value={score} label={`${t(PILLAR_LABELS[pillar])}: ${num(score)} / ${num(100)}`} />}
                    </div>
                  );
                })}
              </div>
            </>
          ) : <EmptyNote>{t('dashboardNoCri')}</EmptyNote>}
        </article>

        <article className="cp-card space-y-4 p-5" aria-labelledby="dashboard-progress-title">
          <div className="flex items-center gap-3">
            <span className="rounded-xl p-2" style={{ backgroundColor: 'var(--brand-primary-soft)', color: 'var(--brand-primary)' }}><Compass aria-hidden="true" /></span>
            <h2 id="dashboard-progress-title" className="text-lg font-extrabold">{t('dashboardProgressTitle')}</h2>
          </div>
          {data.roadmap ? (
            <div className="space-y-2">
              <div className="flex justify-between gap-3 text-sm"><span>{t('dashboardRoadmap')}</span><strong>{num(data.roadmap.completedSteps)} / {num(data.roadmap.recordedSteps)}</strong></div>
              <ProgressBar value={data.roadmap.recordedSteps ? data.roadmap.completedSteps / data.roadmap.recordedSteps * 100 : 0} label={t('dashboardRoadmap')} />
            </div>
          ) : <EmptyNote>{t('dashboardNoRoadmap')}</EmptyNote>}
          {data.projects ? (
            <div className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex justify-between gap-3 text-sm"><span>{t('dashboardProjects')}</span><strong>{num(data.projects.projectCount)}</strong></div>
              <div className="flex justify-between gap-3 text-sm" style={{ color: 'var(--ink-secondary)' }}><span>{t('dashboardCheckpoints')}</span><span>{num(data.projects.completedCheckpoints)} / {num(data.projects.recordedCheckpoints)}</span></div>
              <ProgressBar value={data.projects.recordedCheckpoints ? data.projects.completedCheckpoints / data.projects.recordedCheckpoints * 100 : 0} label={t('dashboardCheckpoints')} />
            </div>
          ) : <EmptyNote>{t('dashboardNoProjects')}</EmptyNote>}
        </article>
      </section>

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4" aria-label={t('dashboardActivitySections')}>
        <article className="cp-card space-y-3 p-5">
          <div className="flex items-center gap-2 font-extrabold"><ClipboardCheck size={19} aria-hidden="true" />{t('dashboardAssessmentTitle')}</div>
          {data.assessment ? <p className="text-sm leading-6" style={{ color: 'var(--ink-secondary)' }}>{t('dashboardAssessmentSaved')}{assessmentDate ? ` ${assessmentDate}` : ''}</p> : <EmptyNote>{t('dashboardNoAssessment')}</EmptyNote>}
        </article>
        <article className="cp-card space-y-3 p-5">
          <div className="flex items-center gap-2 font-extrabold"><BriefcaseBusiness size={19} aria-hidden="true" />{t('dashboardApplications')}</div>
          <p className="text-2xl font-extrabold">{num(data.applications.trackedCount)}</p>
          <EmptyNote>{data.applications.trackedCount ? t('dashboardApplicationCount') : t('dashboardNoApplications')}</EmptyNote>
        </article>
        <article className="cp-card space-y-3 p-5 sm:col-span-2 xl:col-span-2">
          <div className="flex items-center gap-2 font-extrabold"><Activity size={19} aria-hidden="true" />{t('dashboardRecentActivity')}</div>
          {activityDate ? <p className="text-sm leading-6" style={{ color: 'var(--ink-secondary)' }}>{t('dashboardLastActive')}: {activityDate}</p> : <EmptyNote>{t('dashboardNoActivity')}</EmptyNote>}
          <p className="text-xs leading-5" style={{ color: 'var(--ink-tertiary)' }}>{t('dashboardDataDisclaimer')}</p>
        </article>
      </section>
    </div>
  );
}

export function CareerDashboardStatus({
  kind,
  onRetry,
}: {
  kind: 'loading' | 'error' | 'signedOut';
  onRetry?: () => void;
}) {
  const { t } = useI18n();
  const heading = kind === 'loading' ? t('dashboardLoading') : kind === 'error' ? t('dashboardErrorTitle') : t('dashboardSignInTitle');
  const body = kind === 'loading' ? t('dashboardLoadingBody') : kind === 'error' ? t('dashboardErrorBody') : t('dashboardSignInBody');
  return (
    <section className="cp-card mx-auto max-w-2xl space-y-3 p-6 text-center" aria-live="polite" aria-busy={kind === 'loading'}>
      <h1 className="text-xl font-extrabold">{heading}</h1>
      <p className="text-sm leading-6" style={{ color: 'var(--ink-secondary)' }}>{body}</p>
      {kind === 'error' && onRetry && <button type="button" className="cp-btn cp-btn-primary min-h-11" onClick={onRetry}>{t('dashboardRetry')}</button>}
    </section>
  );
}
