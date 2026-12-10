import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from '../i18n/useI18n';
import type { BarrierGuidance, BarrierResource } from '../lib/barriers';
import { BarriersPlaybookStatus, BarriersPlaybookView } from './BarriersPlaybookView';

const barriers: BarrierGuidance[] = [
  { id: 'data', guidanceBn: 'ডেটা নিয়ে সহায়তা।', guidanceEn: 'Guidance for data access.' },
  { id: 'device', guidanceBn: 'ডিভাইস নিয়ে সহায়তা।', guidanceEn: 'Guidance for device access.' },
];
const resources: BarrierResource[] = [
  { id: 'r-1', track: 'web', stepIndex: 1, titleBn: 'HTML পরিচিতি', titleEn: 'HTML introduction', url: 'https://example.org/html' },
];

describe('BarriersPlaybookView', () => {
  it('renders only supplied topics, in-page navigation, guidance and available resources', () => {
    const html = renderToStaticMarkup(createElement(I18nProvider, null, createElement(BarriersPlaybookView, {
      barriers, resources, lang: 'bn',
    })));
    expect(html).toContain('href="#barrier-data"');
    expect(html).toContain('href="#barrier-device"');
    expect(html).toContain('id="barrier-data"');
    expect(html).toContain('ডেটা নিয়ে সহায়তা।');
    expect(html).toContain('href="https://example.org/html"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('কোনো নির্দিষ্ট বাধার সঙ্গে সম্পর্কিত বলে চিহ্নিত নয়');
  });

  it('shows an empty-resource state without fabricating links', () => {
    const html = renderToStaticMarkup(createElement(I18nProvider, null, createElement(BarriersPlaybookView, {
      barriers: [], resources: [], lang: 'bn',
    })));
    expect(html).toContain('এখনো কোনো বাধার বিষয় নেই');
    expect(html).toContain('এখন কোনো সক্রিয় রিসোর্স পাওয়া যায়নি');
    expect(html).not.toContain('href="https://');
  });

  it('renders loading, error with retry, and sign-in states accessibly', () => {
    const renderStatus = (kind: 'loading' | 'error' | 'signedOut') => renderToStaticMarkup(createElement(
      I18nProvider,
      null,
      createElement(BarriersPlaybookStatus, { kind, onRetry: () => undefined }),
    ));
    expect(renderStatus('loading')).toContain('aria-busy="true"');
    expect(renderStatus('error')).toContain('আবার চেষ্টা করুন');
    expect(renderStatus('signedOut')).toContain('সাইন ইন প্রয়োজন');
  });
});
