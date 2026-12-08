import type { NextFunction, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';

export type ServerRole = 'user' | 'expert' | 'admin';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: ServerRole;
  expert_status: 'none' | 'pending' | 'approved' | 'suspended';
  age_band: 'under_18' | '18_24' | '25_29' | null;
  preferred_lang: 'bn' | 'en';
  display_name: string;
  accessToken: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

/**
 * Verifies the Bearer JWT via Supabase Auth and loads the authoritative
 * role from Postgres `profiles` (never trusts client-supplied roles).
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Missing Bearer token' } });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Empty token' } });
    return;
  }

  if (!supabaseAdmin) {
    res.status(503).json({
      error: { code: 'AUTH_UNAVAILABLE', message: 'Authentication service is not configured' },
    });
    return;
  }

  const { data: userData, error: authErr } = await supabaseAdmin.auth.getUser(token);
  if (authErr || !userData.user) {
    res.status(401).json({ error: { code: 'INVALID_TOKEN', message: 'Invalid or expired session' } });
    return;
  }

  const { data: profile, error: profErr } = await supabaseAdmin
    .from('profiles')
    .select('role, expert_status, age_band, preferred_lang, display_name')
    .eq('id', userData.user.id)
    .single();

  if (profErr || !profile) {
    res.status(403).json({ error: { code: 'PROFILE_MISSING', message: 'User profile not found' } });
    return;
  }

  req.user = {
    id: userData.user.id,
    email: userData.user.email || '',
    role: profile.role as ServerRole,
    expert_status: profile.expert_status,
    age_band: profile.age_band,
    preferred_lang: profile.preferred_lang,
    display_name: profile.display_name,
    accessToken: token,
  };

  next();
}

export function requireRole(...allowedRoles: ServerRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient role permissions' } });
      return;
    }
    if (req.user.role === 'expert' && req.user.expert_status !== 'approved') {
      res.status(403).json({
        error: { code: 'EXPERT_NOT_APPROVED', message: 'Expert account is pending or suspended' },
      });
      return;
    }
    next();
  };
}
