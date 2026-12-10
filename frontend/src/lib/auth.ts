export type AppRole = 'user' | 'expert' | 'admin';
export type AuthErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'AUTH_RATE_LIMITED'
  | 'AUTH_UNAVAILABLE'
  | 'PROFILE_MISSING'
  | 'SESSION_STORAGE_FAILED'
  | 'SESSION_EXPIRED'
  | 'NETWORK_ERROR'
  | 'UNKNOWN';

export type LoginResult =
  | { ok: true; user: { role: AppRole } }
  | { ok: false; errorCode: AuthErrorCode };

export type SignInValidationError = 'email-required' | 'email-invalid' | 'password-required';

export function validateSignIn(email: string, password: string): SignInValidationError | null {
  const normalizedEmail = email.trim();
  if (!normalizedEmail) return 'email-required';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return 'email-invalid';
  if (!password) return 'password-required';
  return null;
}

export function getRoleLandingPath(role: AppRole): string {
  if (role === 'expert') return '/expert';
  if (role === 'admin') return '/admin';
  return '/app';
}

/** Accept a local, role-appropriate route only; reject external/open redirects. */
export function getPostLoginPath(destination: unknown, role: AppRole): string {
  const fallback = getRoleLandingPath(role);
  if (typeof destination !== 'string' || !destination.startsWith('/') || destination.startsWith('//') || destination.includes('\\')) {
    return fallback;
  }

  try {
    const base = 'https://uddesho.local';
    const parsed = new URL(destination, base);
    if (parsed.origin !== base || parsed.pathname === '/sign-in' || parsed.pathname === '/') return fallback;
    const prefix = role === 'user' ? '/app' : role === 'expert' ? '/expert' : '/admin';
    if (parsed.pathname !== prefix && !parsed.pathname.startsWith(`${prefix}/`)) return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export async function submitSignIn(
  email: string,
  password: string,
  login: (email: string, password: string) => Promise<LoginResult>,
): Promise<{ validationError: SignInValidationError } | LoginResult> {
  const validationError = validateSignIn(email, password);
  if (validationError) return { validationError };
  try {
    return await login(email.trim(), password);
  } catch {
    return { ok: false, errorCode: 'NETWORK_ERROR' };
  }
}

export function getProtectedRouteState(
  authLoading: boolean,
  authenticatedRole: AppRole | null,
  allowedRole: AppRole,
): 'loading' | 'sign-in' | 'allowed' | 'forbidden' {
  if (authLoading) return 'loading';
  if (!authenticatedRole) return 'sign-in';
  return authenticatedRole === allowedRole ? 'allowed' : 'forbidden';
}
