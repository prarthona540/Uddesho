export type QuizLocale = 'bn' | 'en';
export type LocalizedQuizText = Readonly<Record<QuizLocale, string>>;

export interface CareerQuizOption {
  id: string;
  label: LocalizedQuizText;
}

/** Content is supplied by an approved question bank; this engine defines no questions. */
export interface CareerQuizQuestion {
  id: string;
  category: LocalizedQuizText;
  prompt: LocalizedQuizText;
  options: readonly CareerQuizOption[];
}

export type CareerQuizAnswers = Readonly<Record<string, string>>;

export type CareerQuizValidationCode =
  | 'empty-quiz'
  | 'invalid-question'
  | 'invalid-option'
  | 'duplicate-question'
  | 'duplicate-option'
  | 'missing-answer'
  | 'invalid-answer';

export interface CareerQuizValidationIssue {
  code: CareerQuizValidationCode;
  questionId?: string;
}

export interface CareerQuizState {
  currentIndex: number;
  answers: CareerQuizAnswers;
  status: 'in-progress' | 'submitting' | 'submitted' | 'error';
  submissionError: string | null;
}

export type CareerQuizAction =
  | { type: 'answer'; questionId: string; optionId: string }
  | { type: 'previous'; questionCount: number }
  | { type: 'next'; questionCount: number }
  | { type: 'submit-started' }
  | { type: 'submit-succeeded' }
  | { type: 'submit-failed'; message: string };

/** Check question-bank structure and ensure every configured question has one valid answer. */
export function validateCareerQuiz(
  questions: readonly CareerQuizQuestion[],
  answers: CareerQuizAnswers,
): CareerQuizValidationIssue[] {
  const issues: CareerQuizValidationIssue[] = [];
  if (questions.length === 0) return [{ code: 'empty-quiz' }];

  const seenQuestionIds = new Set<string>();
  for (const question of questions) {
    if (!question.id.trim() || seenQuestionIds.has(question.id)) {
      issues.push({ code: seenQuestionIds.has(question.id) ? 'duplicate-question' : 'invalid-question', questionId: question.id });
      continue;
    }
    seenQuestionIds.add(question.id);

    if (!hasLocalizedText(question.category) || !hasLocalizedText(question.prompt) || question.options.length < 2) {
      issues.push({ code: 'invalid-question', questionId: question.id });
      continue;
    }

    const seenOptionIds = new Set<string>();
    let optionIssue: 'invalid-option' | 'duplicate-option' | null = null;
    for (const option of question.options) {
      if (!option.id.trim() || !hasLocalizedText(option.label)) {
        optionIssue = 'invalid-option';
        break;
      }
      if (seenOptionIds.has(option.id)) {
        optionIssue = 'duplicate-option';
        break;
      }
      seenOptionIds.add(option.id);
    }
    if (optionIssue) {
      issues.push({ code: optionIssue, questionId: question.id });
      continue;
    }

    const answer = answers[question.id];
    if (answer === undefined) {
      issues.push({ code: 'missing-answer', questionId: question.id });
    } else if (!seenOptionIds.has(answer)) {
      issues.push({ code: 'invalid-answer', questionId: question.id });
    }
  }

  for (const questionId of Object.keys(answers)) {
    if (!seenQuestionIds.has(questionId)) issues.push({ code: 'invalid-answer', questionId });
  }

  return issues;
}

export function createCareerQuizState(): CareerQuizState {
  return { currentIndex: 0, answers: {}, status: 'in-progress', submissionError: null };
}

/** Keep answers in state while navigation changes only the current question index. */
export function careerQuizReducer(state: CareerQuizState, action: CareerQuizAction): CareerQuizState {
  if (state.status === 'submitted') return state;

  switch (action.type) {
    case 'answer':
      if (state.status === 'submitting') return state;
      return {
        ...state,
        answers: { ...state.answers, [action.questionId]: action.optionId },
        status: 'in-progress',
        submissionError: null,
      };
    case 'previous':
    case 'next': {
      if (state.status === 'submitting' || action.questionCount < 1) return state;
      const offset = action.type === 'previous' ? -1 : 1;
      return {
        ...state,
        currentIndex: Math.max(0, Math.min(action.questionCount - 1, state.currentIndex + offset)),
      };
    }
    case 'submit-started':
      if (state.status === 'submitting') return state;
      return { ...state, status: 'submitting', submissionError: null };
    case 'submit-succeeded':
      if (state.status !== 'submitting') return state;
      return { ...state, status: 'submitted', submissionError: null };
    case 'submit-failed':
      if (state.status !== 'submitting') return state;
      return { ...state, status: 'error', submissionError: action.message };
  }
}

function hasLocalizedText(value: LocalizedQuizText): boolean {
  return Boolean(value?.bn?.trim() && value?.en?.trim());
}
