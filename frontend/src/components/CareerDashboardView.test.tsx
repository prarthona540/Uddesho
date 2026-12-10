import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider } from '../i18n/useI18n';
import type { CareerDashboardData } from '../lib/dashboard';
import { CareerDashboardStatus, CareerDashboardView } from './CareerDashboardView';

const baseData: CareerDashboardData = {
  profile: { displayName: 'Rina Das' },
  cri: {
    snapshotDate: '2026-05-02',
    score: 72,
    pillars: {
      selfAwareness: 80,
      skillReadiness: 75,
      practicalExperience: null,
      careerPlanning: 60,
      professionalReadiness: 70,
    },
  },
  assessment: { updatedAt: '2026-05-02T10:00:00Z' },
  roadmap: { completedSteps: 2, recordedSteps: 4 },
  projects: { projectCount: 1, completedCheckpoints: 1, recordedCheckpoints: 3 },
  applications: { trackedCount: 0 },
  recentActivity: null,
};

describe('CareerDashboardView', () => {
  it('presents saved CRI and progress data without inventing recommendations', () => {
    const html = renderToStaticMarkup(createElement(
      I18nProvider,
      null,
      createElement(MemoryRouter, null, createElement(CareerDashboardView, { data: baseData })),
    ));
    expect(html).toContain('স্বাগতম, Rina');
    expect(html).toContain('aria-label="সংরক্ষিত CRI স্কোর">৭২');
    expect(html).toContain('৮০ / ১০০');
    expect(html).toContain('উপলভ্য নয়');
    expect(html).toContain('২ / ৪');
    expect(html).toContain('কোনো আবেদন ট্র্যাক করা হয়নি');
    expect(html).not.toContain('recommendation');
    expect(html).toContain('চাকরি বা ক্যারিয়ার সাফল্যের নিশ্চয়তা নয়');
  });

  it('shows honest empty states when saved dashboard records are absent', () => {
    const emptyData: CareerDashboardData = {
      ...baseData,
      cri: null,
      assessment: null,
      roadmap: null,
      projects: null,
      recentActivity: null,
    };
    const html = renderToStaticMarkup(createElement(
      I18nProvider,
      null,
      createElement(MemoryRouter, null, createElement(CareerDashboardView, { data: emptyData })),
    ));
    expect(html).toContain('এখনো কোনো সংরক্ষিত CRI ফল পাওয়া যায়নি');
    expect(html).toContain('এখনো কোনো রোডম্যাপ অগ্রগতি রেকর্ড হয়নি');
    expect(html).toContain('এখনো কোনো প্রজেক্ট অগ্রগতি রেকর্ড হয়নি');
    expect(html).not.toContain('/100');
  });

  it('renders loading, error with retry, and signed-out messages accessibly', () => {
    const renderStatus = (kind: 'loading' | 'error' | 'signedOut') => renderToStaticMarkup(createElement(
      I18nProvider,
      null,
      createElement(CareerDashboardStatus, { kind, onRetry: () => undefined }),
    ));
    expect(renderStatus('loading')).toContain('aria-busy="true"');
    expect(renderStatus('error')).toContain('আবার চেষ্টা করুন');
    expect(renderStatus('signedOut')).toContain('সাইন ইন প্রয়োজন');
  });
});
