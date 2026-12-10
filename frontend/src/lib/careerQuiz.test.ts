import { describe, expect, it } from 'vitest';
import {
  careerQuizReducer,
  createCareerQuizState,
  validateCareerQuiz,
  type CareerQuizQuestion,
} from './careerQuiz';

const questions: CareerQuizQuestion[] = [
  {
    id: 'q-one',
    category: { bn: 'বিভাগ', en: 'Category' },
    prompt: { bn: 'প্রশ্ন এক', en: 'Question one' },
    options: [
      { id: 'a', label: { bn: 'উত্তর ক', en: 'Answer A' } },
      { id: 'b', label: { bn: 'উত্তর খ', en: 'Answer B' } },
    ],
  },
  {
    id: 'q-two',
    category: { bn: 'বিভাগ', en: 'Category' },
    prompt: { bn: 'প্রশ্ন দুই', en: 'Question two' },
    options: [
      { id: 'a', label: { bn: 'উত্তর ক', en: 'Answer A' } },
      { id: 'b', label: { bn: 'উত্তর খ', en: 'Answer B' } },
    ],
  },
];

describe('validateCareerQuiz', () => {
  it('accepts a structurally valid fully answered quiz', () => {
    expect(validateCareerQuiz(questions, { 'q-one': 'a', 'q-two': 'b' })).toEqual([]);
  });

  it('requires configured questions and answers for all questions', () => {
    expect(validateCareerQuiz([], {})).toEqual([{ code: 'empty-quiz' }]);
    expect(validateCareerQuiz(questions, { 'q-one': 'a' })).toContainEqual({ code: 'missing-answer', questionId: 'q-two' });
  });

  it('rejects answers that do not belong to a question and unknown question ids', () => {
    expect(validateCareerQuiz(questions, { 'q-one': 'other', unknown: 'a' })).toContainEqual({ code: 'invalid-answer', questionId: 'q-one' });
    expect(validateCareerQuiz(questions, { 'q-one': 'a', 'q-two': 'b', unknown: 'a' })).toContainEqual({ code: 'invalid-answer', questionId: 'unknown' });
  });

  it('rejects duplicate question and option ids', () => {
    const duplicateQuestion = [questions[0], questions[0]];
    expect(validateCareerQuiz(duplicateQuestion, { 'q-one': 'a' })).toContainEqual({ code: 'duplicate-question', questionId: 'q-one' });

    const duplicateOption: CareerQuizQuestion[] = [{
      ...questions[0],
      options: [questions[0].options[0], questions[0].options[0]],
    }];
    expect(validateCareerQuiz(duplicateOption, { 'q-one': 'a' })).toContainEqual({ code: 'duplicate-option', questionId: 'q-one' });
  });

  it('requires localized prompts, categories, and option labels', () => {
    const missingEnglish: CareerQuizQuestion[] = [{
      ...questions[0],
      prompt: { bn: 'প্রশ্ন', en: ' ' },
    }];
    expect(validateCareerQuiz(missingEnglish, { 'q-one': 'a' })).toContainEqual({ code: 'invalid-question', questionId: 'q-one' });
  });
});

describe('careerQuizReducer', () => {
  it('preserves answers when navigating backward and forward', () => {
    let state = createCareerQuizState();
    state = careerQuizReducer(state, { type: 'answer', questionId: 'q-one', optionId: 'b' });
    state = careerQuizReducer(state, { type: 'next', questionCount: 2 });
    state = careerQuizReducer(state, { type: 'answer', questionId: 'q-two', optionId: 'a' });
    state = careerQuizReducer(state, { type: 'previous', questionCount: 2 });

    expect(state.currentIndex).toBe(0);
    expect(state.answers).toEqual({ 'q-one': 'b', 'q-two': 'a' });
  });

  it('keeps navigation within the available question range', () => {
    const initial = createCareerQuizState();
    const previous = careerQuizReducer(initial, { type: 'previous', questionCount: 2 });
    const next = careerQuizReducer(previous, { type: 'next', questionCount: 2 });
    const pastEnd = careerQuizReducer(next, { type: 'next', questionCount: 2 });

    expect(previous.currentIndex).toBe(0);
    expect(pastEnd.currentIndex).toBe(1);
  });

  it('locks answer edits while submitting and after success', () => {
    const initial = createCareerQuizState();
    const submitting = careerQuizReducer(initial, { type: 'submit-started' });
    const locked = careerQuizReducer(submitting, { type: 'answer', questionId: 'q-one', optionId: 'a' });
    const submitted = careerQuizReducer(submitting, { type: 'submit-succeeded' });
    const afterSubmit = careerQuizReducer(submitted, { type: 'answer', questionId: 'q-one', optionId: 'a' });

    expect(locked.answers).toEqual({});
    expect(afterSubmit).toBe(submitted);
  });

  it('exposes submission errors and permits retry', () => {
    const submitting = careerQuizReducer(createCareerQuizState(), { type: 'submit-started' });
    const failed = careerQuizReducer(submitting, { type: 'submit-failed', message: 'Unavailable' });
    const retried = careerQuizReducer(failed, { type: 'submit-started' });

    expect(failed).toMatchObject({ status: 'error', submissionError: 'Unavailable' });
    expect(retried).toMatchObject({ status: 'submitting', submissionError: null });
  });
});
