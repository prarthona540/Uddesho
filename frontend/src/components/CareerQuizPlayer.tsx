import { useId, useReducer, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, CircleHelp, LoaderCircle } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import {
  careerQuizReducer,
  createCareerQuizState,
  validateCareerQuiz,
  type CareerQuizAnswers,
  type CareerQuizQuestion,
  type CareerQuizValidationCode,
} from '../lib/careerQuiz';
import type { DictKey } from '../i18n/dictionary';

const ERROR_KEYS: Record<CareerQuizValidationCode, DictKey> = {
  'empty-quiz': 'quizErrorEmpty',
  'invalid-question': 'quizErrorQuestion',
  'invalid-option': 'quizErrorQuestion',
  'duplicate-question': 'quizErrorQuestion',
  'duplicate-option': 'quizErrorQuestion',
  'missing-answer': 'quizErrorMissing',
  'invalid-answer': 'quizErrorAnswer',
};

export function CareerQuizPlayer({
  questions,
  onSubmit,
}: {
  questions: readonly CareerQuizQuestion[];
  onSubmit: (answers: CareerQuizAnswers) => Promise<void>;
}) {
  const { lang, t, num } = useI18n();
  const [state, dispatch] = useReducer(careerQuizReducer, undefined, createCareerQuizState);
  const [validationMessages, setValidationMessages] = useState<DictKey[]>([]);
  const groupId = useId();

  if (questions.length === 0) {
    return (
      <div className="cp-card flex items-start gap-3" role="status">
        <CircleHelp className="mt-1 shrink-0" aria-hidden="true" />
        <p>{t('quizUnavailableBody')}</p>
      </div>
    );
  }

  const question = questions[state.currentIndex];
  if (!question) return <div role="alert">{t('quizErrorQuestion')}</div>;

  const progress = Math.round(((state.currentIndex + 1) / questions.length) * 100);
  const busy = state.status === 'submitting';
  const completed = state.status === 'submitted';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || completed) return;

    const issues = validateCareerQuiz(questions, state.answers);
    if (issues.length > 0) {
      setValidationMessages(issues.map((issue) => ERROR_KEYS[issue.code]));
      const firstMissing = issues.find((issue) => issue.code === 'missing-answer');
      const missingIndex = questions.findIndex((item) => item.id === firstMissing?.questionId);
      if (missingIndex >= 0) {
        // Navigation actions move one step; use repeated reducer actions to focus the first unanswered item.
        for (let index = 0; index < Math.abs(missingIndex - state.currentIndex); index += 1) {
          dispatch({ type: missingIndex > state.currentIndex ? 'next' : 'previous', questionCount: questions.length });
        }
      }
      return;
    }

    dispatch({ type: 'submit-started' });
    try {
      await onSubmit({ ...state.answers });
      dispatch({ type: 'submit-succeeded' });
    } catch {
      dispatch({ type: 'submit-failed', message: t('quizSubmitError') });
    }
  }

  if (completed) {
    return (
      <div className="cp-card flex items-start gap-3" role="status">
        <CheckCircle2 className="mt-1 shrink-0" aria-hidden="true" />
        <p>{t('quizComplete')}</p>
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit} noValidate>
      <section className="cp-card space-y-4" aria-labelledby={`${groupId}-question`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className="rounded-full px-3 py-1 text-sm font-bold"
            style={{ backgroundColor: 'var(--brand-primary-soft)', color: 'var(--brand-primary)' }}
          >
            {question.category[lang]}
          </span>
          <span className="text-sm font-semibold" style={{ color: 'var(--ink-secondary)' }}>
            {t('quizQuestionOf').replace('{current}', num(state.currentIndex + 1)).replace('{total}', num(questions.length))}
          </span>
        </div>

        <div
          className="h-3 overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
          role="progressbar"
          aria-label={t('quizProgress')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div className="h-full rounded-full" style={{ width: `${progress}%`, backgroundColor: 'var(--brand-primary)' }} />
        </div>

        <fieldset className="space-y-3 border-0 p-0 m-0">
          <legend id={`${groupId}-question`} className="text-lg sm:text-xl font-extrabold">
            {question.prompt[lang]}
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {question.options.map((option, index) => {
              const inputId = `${groupId}-option-${index}`;
              const selected = state.answers[question.id] === option.id;
              return (
                <label
                  key={option.id}
                  htmlFor={inputId}
                  className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 p-3 font-semibold"
                  style={{
                    borderColor: selected ? 'var(--brand-primary)' : 'var(--border-subtle)',
                    backgroundColor: selected ? 'var(--brand-primary-soft)' : 'var(--bg-surface)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  <input
                    id={inputId}
                    type="radio"
                    name={`${groupId}-answer`}
                    value={option.id}
                    checked={selected}
                    disabled={busy}
                    onChange={() => {
                      dispatch({ type: 'answer', questionId: question.id, optionId: option.id });
                      setValidationMessages([]);
                    }}
                    aria-label={option.label[lang]}
                  />
                  <span>{option.label[lang]}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {validationMessages.length > 0 && (
          <div className="rounded-xl p-3 text-sm font-semibold" role="alert" style={{ backgroundColor: 'var(--danger-coral-soft)', color: 'var(--danger-coral-dark)' }}>
            {[...new Set(validationMessages)].map((key) => <p key={key}>{t(key)}</p>)}
          </div>
        )}
        {state.submissionError && <p role="alert" className="text-sm font-semibold" style={{ color: 'var(--danger-coral)' }}>{state.submissionError}</p>}

        <div className="flex flex-wrap justify-between gap-2 border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <button type="button" className="cp-btn cp-btn-ghost" disabled={state.currentIndex === 0 || busy} onClick={() => dispatch({ type: 'previous', questionCount: questions.length })}>
            <ArrowLeft size={18} aria-hidden="true" /> {t('quizPrevious')}
          </button>
          {state.currentIndex < questions.length - 1 ? (
            <button type="button" className="cp-btn cp-btn-primary" disabled={busy} onClick={() => dispatch({ type: 'next', questionCount: questions.length })}>
              {t('quizNext')} <ArrowRight size={18} aria-hidden="true" />
            </button>
          ) : (
            <button type="submit" className="cp-btn cp-btn-primary" disabled={busy}>
              {busy && <LoaderCircle className="animate-spin" size={18} aria-hidden="true" />}
              {busy ? t('quizSubmitting') : t('quizSubmit')}
            </button>
          )}
        </div>
      </section>
    </form>
  );
}
