import { BookOpenCheck, CircleHelp, ClipboardList } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';

/** The approved question bank and scoring policy are not yet part of the project. */
export function CareerQuizPage() {
  const { t } = useI18n();

  return (
    <section className="space-y-4" aria-labelledby="career-quiz-title">
      <header className="cp-card flex items-start gap-4">
        <div
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl"
          style={{ backgroundColor: 'var(--brand-primary-soft)', color: 'var(--brand-primary)' }}
        >
          <CircleHelp size={28} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="mb-1 text-sm font-bold" style={{ color: 'var(--brand-primary)' }}>{t('roleLearner')}</p>
          <h1 id="career-quiz-title" className="text-xl font-extrabold sm:text-2xl">{t('quizTitle')}</h1>
          <p className="mt-2 text-sm sm:text-base" style={{ color: 'var(--ink-secondary)' }}>{t('quizIntro')}</p>
        </div>
      </header>

      <section className="cp-card space-y-3" aria-labelledby="quiz-instructions-title">
        <h2 id="quiz-instructions-title" className="flex items-center gap-2 text-lg font-extrabold">
          <BookOpenCheck size={20} aria-hidden="true" /> {t('quizInstructionsTitle')}
        </h2>
        <ol className="list-decimal space-y-2 pl-6" style={{ color: 'var(--ink-secondary)' }}>
          <li>{t('quizInstructionOne')}</li>
          <li>{t('quizInstructionTwo')}</li>
          <li>{t('quizInstructionThree')}</li>
        </ol>
      </section>

      <section className="cp-card flex items-start gap-3" role="status" aria-labelledby="quiz-unavailable-title">
        <ClipboardList className="mt-1 shrink-0" aria-hidden="true" />
        <div>
          <h2 id="quiz-unavailable-title" className="font-extrabold">{t('quizUnavailableTitle')}</h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-secondary)' }}>{t('quizUnavailableBody')}</p>
        </div>
      </section>
    </section>
  );
}
