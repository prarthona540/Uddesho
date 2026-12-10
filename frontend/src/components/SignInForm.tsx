import { useRef, useState, type FormEvent } from 'react';
import { Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import type { AuthErrorCode, AppRole, LoginResult, SignInValidationError } from '../lib/auth';
import { submitSignIn } from '../lib/auth';

const VALIDATION_KEYS: Record<SignInValidationError, 'signInEmailRequired' | 'signInEmailInvalid' | 'signInPasswordRequired'> = {
  'email-required': 'signInEmailRequired',
  'email-invalid': 'signInEmailInvalid',
  'password-required': 'signInPasswordRequired',
};

const AUTH_ERROR_KEYS: Record<AuthErrorCode, 'signInInvalidCredentials' | 'signInRateLimited' | 'signInUnavailable' | 'signInProfileError' | 'signInStorageError' | 'signInSessionExpired' | 'signInNetworkError' | 'signInGenericError'> = {
  INVALID_CREDENTIALS: 'signInInvalidCredentials',
  AUTH_RATE_LIMITED: 'signInRateLimited',
  AUTH_UNAVAILABLE: 'signInUnavailable',
  PROFILE_MISSING: 'signInProfileError',
  SESSION_STORAGE_FAILED: 'signInStorageError',
  SESSION_EXPIRED: 'signInSessionExpired',
  NETWORK_ERROR: 'signInNetworkError',
  UNKNOWN: 'signInGenericError',
};

export function SignInForm({
  login,
  onSignedIn,
}: {
  login: (email: string, password: string) => Promise<LoginResult>;
  onSignedIn: (role: AppRole) => void;
}) {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState<SignInValidationError | null>(null);
  const [authError, setAuthError] = useState<AuthErrorCode | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submissionInFlight = useRef(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submissionInFlight.current) return;
    submissionInFlight.current = true;
    setValidationError(null);
    setAuthError(null);
    setSubmitting(true);
    const result = await submitSignIn(email, password, login);
    submissionInFlight.current = false;
    setSubmitting(false);
    if ('validationError' in result) {
      setValidationError(result.validationError);
      return;
    }
    if (!result.ok) {
      setAuthError(result.errorCode);
      return;
    }
    onSignedIn(result.user.role);
  };

  return (
    <section className="cp-card mx-auto w-full max-w-md space-y-5 p-5 sm:p-7" aria-labelledby="sign-in-heading">
      <header className="space-y-2 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor: 'var(--brand-primary-soft)', color: 'var(--brand-primary)' }}>
          <LockKeyhole size={23} aria-hidden="true" />
        </span>
        <h1 id="sign-in-heading" className="text-2xl font-extrabold">{t('signInTitle')}</h1>
        <p className="text-sm leading-6" style={{ color: 'var(--ink-secondary)' }}>{t('signInIntro')}</p>
      </header>

      <form className="space-y-4" onSubmit={(event) => { void handleSubmit(event); }} noValidate>
        <div className="space-y-1.5">
          <label htmlFor="sign-in-email" className="text-sm font-bold">{t('signInEmail')}</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" size={18} aria-hidden="true" style={{ color: 'var(--ink-muted)' }} />
            <input
              id="sign-in-email"
              type="email"
              autoComplete="username"
              inputMode="email"
              required
              value={email}
              disabled={submitting}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={validationError === 'email-required' || validationError === 'email-invalid'}
              aria-describedby={validationError?.startsWith('email-') ? 'sign-in-validation-error' : undefined}
              className="min-h-12 w-full rounded-xl border-2 pl-10 pr-3 text-sm"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="sign-in-password" className="text-sm font-bold">{t('signInPassword')}</label>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" size={18} aria-hidden="true" style={{ color: 'var(--ink-muted)' }} />
            <input
              id="sign-in-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              disabled={submitting}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={validationError === 'password-required'}
              aria-describedby={validationError === 'password-required' ? 'sign-in-validation-error' : undefined}
              className="min-h-12 w-full rounded-xl border-2 px-10 text-sm"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }}
            />
            <button
              type="button"
              className="absolute right-1 top-1/2 flex min-h-10 min-w-10 -translate-y-1/2 items-center justify-center rounded-lg"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? t('signInHidePassword') : t('signInShowPassword')}
              aria-pressed={showPassword}
              disabled={submitting}
            >
              {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {validationError && <p id="sign-in-validation-error" className="text-sm font-semibold" role="alert" style={{ color: 'var(--danger-coral)' }}>{t(VALIDATION_KEYS[validationError])}</p>}
        {authError && <p className="text-sm font-semibold" role="alert" style={{ color: 'var(--danger-coral)' }}>{t(AUTH_ERROR_KEYS[authError])}</p>}

        <button type="submit" className="cp-btn cp-btn-primary inline-flex min-h-12 w-full items-center justify-center gap-2" disabled={submitting}>
          {submitting && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
          {submitting ? t('signInSubmitting') : t('signInAction')}
        </button>
      </form>
    </section>
  );
}
