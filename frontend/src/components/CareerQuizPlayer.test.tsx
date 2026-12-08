import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from '../i18n/useI18n';
import { CareerQuizPlayer } from './CareerQuizPlayer';
import type { CareerQuizQuestion } from '../lib/careerQuiz';

const question: CareerQuizQuestion = {
  id: 'fixture-question',
  category: { bn: 'উদাহরণ বিভাগ', en: 'Example category' },
  prompt: { bn: 'উদাহরণ প্রশ্ন', en: 'Example prompt' },
  options: [
    { id: 'first', label: { bn: 'প্রথম উত্তর', en: 'First answer' } },
    { id: 'second', label: { bn: 'দ্বিতীয় উত্তর', en: 'Second answer' } },
  ],
};

function renderPlayer(questions: readonly CareerQuizQuestion[]) {
  return renderToStaticMarkup(createElement(
    I18nProvider,
    null,
    createElement(CareerQuizPlayer, { questions, onSubmit: async () => undefined }),
  ));
}

describe('CareerQuizPlayer', () => {
  it('renders an explicit unavailable state instead of fake content', () => {
    const html = renderPlayer([]);
    expect(html).toContain('অনুমোদিত হলে এই কুইজ চালু হবে');
    expect(html).toContain('role="status"');
  });

  it('renders supplied bilingual question content with progress and selectable answers', () => {
    const html = renderPlayer([question]);
    expect(html).toContain('উদাহরণ বিভাগ');
    expect(html).toContain('উদাহরণ প্রশ্ন');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('type="radio"');
    expect(html).toContain('প্রথম উত্তর');
  });
});
