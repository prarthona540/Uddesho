import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from '../i18n/useI18n';
import type { LoginResult } from '../lib/auth';
import { SignInForm } from './SignInForm';

describe('SignInForm', () => {
  it('renders real email/password fields, password visibility control, and submit action', () => {
    const html = renderToStaticMarkup(createElement(I18nProvider, null, createElement(SignInForm, {
      login: async (): Promise<LoginResult> => ({ ok: false, errorCode: 'INVALID_CREDENTIALS' }),
      onSignedIn: () => undefined,
    })));
    expect(html).toContain('id="sign-in-email"');
    expect(html).toContain('type="email"');
    expect(html).toContain('id="sign-in-password"');
    expect(html).toContain('type="password"');
    expect(html).toContain('সাইন ইন');
    expect(html).toContain('পাসওয়ার্ড দেখান');
  });
});
