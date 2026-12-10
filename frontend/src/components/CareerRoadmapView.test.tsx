import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from '../i18n/useI18n';
import type { RoadmapItem } from '../lib/roadmap';
import { CareerRoadmapStatus, CareerRoadmapView } from './CareerRoadmapView';

const items: RoadmapItem[] = [
  { stepKey: 'first_saved_task', done: true, updatedAt: '2026-12-09T10:00:00Z' },
  { stepKey: 'second_saved_task', done: false, updatedAt: '2026-12-10T10:00:00Z' },
];

describe('CareerRoadmapView', () => {
  it('shows persisted task states and progress without inventing task copy', () => {
    const html = renderToStaticMarkup(createElement(I18nProvider, null, createElement(CareerRoadmapView, {
      items,
      updatingStep: null,
      successStep: 'second_saved_task',
      updateError: false,
      onComplete: () => undefined,
    })));
    expect(html).toContain('first_saved_task');
    expect(html).toContain('second_saved_task');
    expect(html).toContain('aria-valuenow="50"');
    expect(html).toContain('সম্পন্ন হিসেবে চিহ্নিত করুন');
    expect(html).toContain('কাজটি সম্পন্ন হিসেবে সংরক্ষণ করা হয়েছে');
    expect(html).toContain('পরবর্তী ধাপ নির্ধারণ করা হয়নি');
  });

  it('shows an empty state and zero progress data when no saved items exist', () => {
    const html = renderToStaticMarkup(createElement(I18nProvider, null, createElement(CareerRoadmapView, {
      items: [],
      updatingStep: null,
      successStep: null,
      updateError: false,
      onComplete: () => undefined,
    })));
    expect(html).toContain('এখনো কোনো রোডম্যাপ কাজ নেই');
    expect(html).not.toContain('role="progressbar"');
  });

  it('renders loading, error with retry, and sign-in states accessibly', () => {
    const renderStatus = (kind: 'loading' | 'error' | 'signedOut') => renderToStaticMarkup(createElement(
      I18nProvider,
      null,
      createElement(CareerRoadmapStatus, { kind, onRetry: () => undefined }),
    ));
    expect(renderStatus('loading')).toContain('aria-busy="true"');
    expect(renderStatus('error')).toContain('আবার চেষ্টা করুন');
    expect(renderStatus('signedOut')).toContain('সাইন ইন প্রয়োজন');
  });
});
