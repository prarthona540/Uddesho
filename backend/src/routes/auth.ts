import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { supabaseAdmin, supabaseAnon } from '../lib/supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'AUTH_RATE_LIMITED', message: 'Too many authentication attempts. Try again later.' } },
});

const strongPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[0-9]/, 'Password must include a digit');

const signupSchema = z.object({
  email: z.string().email().max(254),
  password: strongPassword,
  displayName: z.string().trim().min(1).max(80).optional(),
  ageBand: z.enum(['under_18', '18_24', '25_29']).optional(),
  preferredLang: z.enum(['bn', 'en']).optional(),
});

export const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
});

const REFRESH_COOKIE = 'uddesho_refresh_token';
const REFRESH_COOKIE_PATH = '/api/auth';

function setRefreshCookie(res: import('express').Response, token: string) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.append(
    'Set-Cookie',
    `${REFRESH_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=${REFRESH_COOKIE_PATH}; SameSite=Strict${secure}`,
  );
}

function clearRefreshCookie(res: import('express').Response) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.append(
    'Set-Cookie',
    `${REFRESH_COOKIE}=; HttpOnly; Path=${REFRESH_COOKIE_PATH}; SameSite=Strict; Max-Age=0${secure}`,
  );
}

function getRefreshCookie(cookieHeader = ''): string | null {
  for (const cookie of cookieHeader.split(';')) {
    const [name, ...valueParts] = cookie.trim().split('=');
    if (name !== REFRESH_COOKIE) continue;
    try {
      return decodeURIComponent(valueParts.join('=')) || null;
    } catch {
      return null;
    }
  }
  return null;
}

router.post('/refresh', authLimiter, async (req, res) => {
  if (!supabaseAnon) {
    res.status(503).json({ error: { code: 'AUTH_UNAVAILABLE', message: 'Supabase is not configured' } });
    return;
  }
  const refreshToken = getRefreshCookie(req.headers.cookie);
  if (!refreshToken) {
    clearRefreshCookie(res);
    res.status(401).json({ error: { code: 'SESSION_EXPIRED', message: 'Session expired. Sign in again.' } });
    return;
  }

  try {
    const { data, error } = await supabaseAnon.auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session) {
      clearRefreshCookie(res);
      res.status(401).json({ error: { code: 'SESSION_EXPIRED', message: 'Session expired. Sign in again.' } });
      return;
    }
    setRefreshCookie(res, data.session.refresh_token);
    res.json({
      session: {
        accessToken: data.session.access_token,
        expiresAt: data.session.expires_at,
      },
    });
  } catch {
    res.status(503).json({ error: { code: 'AUTH_UNAVAILABLE', message: 'Authentication service unavailable' } });
  }
});

router.post('/signup', authLimiter, validateBody(signupSchema), async (req, res) => {
  if (!supabaseAnon || !supabaseAdmin) {
    res.status(503).json({ error: { code: 'AUTH_UNAVAILABLE', message: 'Supabase is not configured' } });
    return;
  }

  const { email, password, displayName, ageBand, preferredLang } = req.body as z.infer<typeof signupSchema>;
  const { data, error } = await supabaseAnon.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: displayName || '' },
    },
  });

  if (error || !data.user) {
    res.status(400).json({ error: { code: 'SIGNUP_FAILED', message: error?.message || 'Signup failed' } });
    return;
  }

  if (data.session?.refresh_token) setRefreshCookie(res, data.session.refresh_token);

  if (ageBand || preferredLang || displayName) {
    await supabaseAdmin
      .from('profiles')
      .update({
        ...(ageBand ? { age_band: ageBand } : {}),
        ...(preferredLang ? { preferred_lang: preferredLang } : {}),
        ...(displayName ? { display_name: displayName } : {}),
      })
      .eq('id', data.user.id);
  }

  res.status(201).json({
    user: { id: data.user.id, email: data.user.email },
    emailVerificationRequired: !data.session,
    session: data.session
      ? { accessToken: data.session.access_token, expiresAt: data.session.expires_at }
      : null,
  });
});

router.post('/login', authLimiter, validateBody(loginSchema), async (req, res) => {
  if (!supabaseAnon || !supabaseAdmin) {
    res.status(503).json({ error: { code: 'AUTH_UNAVAILABLE', message: 'Supabase is not configured' } });
    return;
  }

  const { email, password } = req.body as z.infer<typeof loginSchema>;
  const { data, error } = await supabaseAnon.auth.signInWithPassword({ email, password });

  if (error || !data.session || !data.user) {
    res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } });
    return;
  }

  let profile;
  try {
    const result = await supabaseAdmin
      .from('profiles')
      .select('role, expert_status, age_band, preferred_lang, display_name')
      .eq('id', data.user.id)
      .single();
    profile = result.data;
    if (result.error || !profile) {
      await supabaseAdmin.auth.admin.signOut(data.session.access_token, 'local');
      res.status(403).json({ error: { code: 'PROFILE_MISSING', message: 'User profile could not be loaded' } });
      return;
    }
  } catch {
    await supabaseAdmin.auth.admin.signOut(data.session.access_token, 'local');
    res.status(503).json({ error: { code: 'AUTH_UNAVAILABLE', message: 'Could not load account profile' } });
    return;
  }

  setRefreshCookie(res, data.session.refresh_token);

  res.json({
    session: {
      accessToken: data.session.access_token,
      expiresAt: data.session.expires_at,
    },
    profile,
  });
});

router.post('/logout-all', requireAuth, async (req, res) => {
  if (!supabaseAdmin || !req.user) {
    res.status(503).json({ error: { code: 'AUTH_UNAVAILABLE', message: 'Supabase is not configured' } });
    return;
  }

  const { error } = await supabaseAdmin.auth.admin.signOut(req.user.accessToken, 'global');
  clearRefreshCookie(res);
  if (error) {
    res.status(500).json({ error: { code: 'LOGOUT_FAILED', message: 'Could not sign out all sessions' } });
    return;
  }
  res.json({ ok: true });
});

router.post('/logout', requireAuth, async (req, res) => {
  if (!supabaseAdmin || !req.user) {
    clearRefreshCookie(res);
    res.status(503).json({ error: { code: 'AUTH_UNAVAILABLE', message: 'Supabase is not configured' } });
    return;
  }
  try {
    const { error } = await supabaseAdmin.auth.admin.signOut(req.user.accessToken, 'local');
    clearRefreshCookie(res);
    if (error) {
      res.status(500).json({ error: { code: 'LOGOUT_FAILED', message: 'Could not sign out' } });
      return;
    }
    res.json({ ok: true });
  } catch {
    clearRefreshCookie(res);
    res.status(500).json({ error: { code: 'LOGOUT_FAILED', message: 'Could not sign out' } });
  }
});

router.get('/me', requireAuth, (req, res) => {
  if (!req.user) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Not authenticated' } });
    return;
  }
  const { accessToken: _omit, ...safeUser } = req.user;
  res.json({ user: safeUser });
});

export default router;
