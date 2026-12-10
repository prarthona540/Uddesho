import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { HeaderBar } from '../components/HeaderBar';
import { SignInForm } from '../components/SignInForm';
import { useI18n } from '../i18n/useI18n';
import { useRole } from '../contexts/RoleContext';
import { getPostLoginPath } from '../lib/auth';

export function SignInPage() {
  const { user, authLoading, login } = useRole();
  const { t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const returnTo = (location.state as { from?: unknown } | null)?.from;

  if (authLoading) {
    return <main className="cp-card mx-auto mt-8 max-w-xl p-6 text-center" aria-live="polite" aria-busy="true">{t('authCheckingSession')}</main>;
  }
  if (user) return <Navigate to={getPostLoginPath(returnTo, user.role)} replace />;

  return (
    <>
      <HeaderBar />
      <main className="mx-auto flex min-h-[75dvh] max-w-6xl items-center justify-center px-4 py-8" id="main-content">
        <SignInForm
          login={login}
          onSignedIn={(role) => navigate(getPostLoginPath(returnTo, role), { replace: true })}
        />
      </main>
    </>
  );
}
