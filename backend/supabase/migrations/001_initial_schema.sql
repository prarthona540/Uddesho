-- Career Poth v2.0 — Initial Schema & Row Level Security (RLS)
-- Every user-owned table enforces auth.uid() = user_id.
-- Experts can only view explicitly shared learner passports (never guardian_acknowledgements).
-- Admins manage experts, moderation, catalogue, feature flags, and view audit logs / aggregate stats.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Profiles (server-authoritative role & expert status)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'expert', 'admin')),
  expert_status TEXT NOT NULL DEFAULT 'none' CHECK (expert_status IN ('none', 'pending', 'approved', 'suspended')),
  age_band TEXT CHECK (age_band IN ('under_18', '18_24', '25_29')),
  preferred_lang TEXT NOT NULL DEFAULT 'bn' CHECK (preferred_lang IN ('bn', 'en')),
  display_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Auto-create profile on signup, always defaulting role = 'user'
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, role, expert_status, display_name)
  VALUES (
    NEW.id,
    'user',
    'none',
    COALESCE(NEW.raw_user_meta_data->>'display_name', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Prevent non-admin users from escalating their own role or expert_status
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT role INTO caller_role FROM public.profiles WHERE id = auth.uid();
  IF caller_role IS DISTINCT FROM 'admin' THEN
    IF NEW.role IS DISTINCT FROM OLD.role OR NEW.expert_status IS DISTINCT FROM OLD.expert_status THEN
      RAISE EXCEPTION 'Only administrators may modify role or expert_status';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_role_escalation();

-- Helper functions for RLS
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_approved_expert()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'expert' AND expert_status = 'approved'
  );
$$;

-- 2. Assessments
CREATE TABLE IF NOT EXISTS public.assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  chosen_track TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Roadmaps progress
CREATE TABLE IF NOT EXISTS public.roadmaps_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  step_key TEXT NOT NULL,
  done BOOLEAN NOT NULL DEFAULT false,
  prior_known BOOLEAN NOT NULL DEFAULT false,
  note TEXT NOT NULL DEFAULT '',
  evidence_url TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, step_key)
);

-- 4. Career GPS plans
CREATE TABLE IF NOT EXISTS public.career_gps_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  hours_per_day NUMERIC(3,1) NOT NULL DEFAULT 1.0,
  study_days INT[] NOT NULL DEFAULT '{0,1,2,3,4}',
  pc_day INT NOT NULL DEFAULT 5,
  pc_rule_on BOOLEAN NOT NULL DEFAULT false,
  confirmed BOOLEAN NOT NULL DEFAULT false,
  start_date DATE,
  baseline_eta DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Pause tokens
CREATE TABLE IF NOT EXISTS public.pause_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  paused_date DATE NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, paused_date)
);

-- 6. Activity days
CREATE TABLE IF NOT EXISTS public.activity_days (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  active_date DATE NOT NULL,
  UNIQUE (user_id, active_date)
);

-- 7. Passport shares (controls which experts can see which learner's passport)
CREATE TABLE IF NOT EXISTS public.passport_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  expert_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (learner_id, expert_id)
);

-- 8. Stamps (self-reported vs expert-confirmed)
CREATE TABLE IF NOT EXISTS public.stamps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL CHECK (source_type IN ('step', 'project', 'rung')),
  source_key TEXT NOT NULL,
  evidence_note TEXT NOT NULL DEFAULT '',
  evidence_url TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'self_reported' CHECK (verification_status IN ('self_reported', 'expert_confirmed')),
  reviewer_name TEXT NOT NULL DEFAULT '',
  reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  feedback TEXT NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, source_type, source_key)
);

-- Prevent learners from self-upgrading stamps to expert_confirmed
CREATE OR REPLACE FUNCTION public.protect_stamp_verification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() = NEW.user_id THEN
    IF NEW.verification_status = 'expert_confirmed' AND (TG_OP = 'INSERT' OR OLD.verification_status IS DISTINCT FROM 'expert_confirmed') THEN
      RAISE EXCEPTION 'Learners cannot self-confirm stamps as expert_confirmed';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_stamp_verification ON public.stamps;
CREATE TRIGGER trg_protect_stamp_verification
  BEFORE INSERT OR UPDATE ON public.stamps
  FOR EACH ROW EXECUTE FUNCTION public.protect_stamp_verification();

-- 9. Project progress
CREATE TABLE IF NOT EXISTS public.project_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  template_id TEXT NOT NULL,
  checkpoints BOOLEAN[] NOT NULL DEFAULT '{false,false,false}',
  note TEXT NOT NULL DEFAULT '',
  evidence_url TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, template_id)
);

-- 10. CRI snapshots
CREATE TABLE IF NOT EXISTS public.cri_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  snapshot_date DATE NOT NULL,
  cri_score INT NOT NULL CHECK (cri_score BETWEEN 0 AND 100),
  pillars JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (user_id, snapshot_date)
);

-- 11. Guardian acknowledgements (under-18 safety; NEVER readable by experts)
CREATE TABLE IF NOT EXISTS public.guardian_acknowledgements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  guardian_name TEXT NOT NULL,
  acknowledged_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 12. Applications tracker (max 50 per user enforced in app & API)
CREATE TABLE IF NOT EXISTS public.applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  org_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'saved' CHECK (status IN ('saved', 'applied', 'interview', 'offer', 'not_selected', 'withdrawn')),
  notes TEXT NOT NULL DEFAULT '',
  last_status_change TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 13. Offer checks
CREATE TABLE IF NOT EXISTS public.offer_checks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  flags JSONB NOT NULL DEFAULT '{}'::jsonb,
  pasted_text TEXT NOT NULL DEFAULT '',
  risk_score INT NOT NULL DEFAULT 0 CHECK (risk_score BETWEEN 0 AND 100),
  risk_level TEXT NOT NULL DEFAULT 'low' CHECK (risk_level IN ('low', 'careful', 'high')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 14. Opportunities (sample + community moderated)
CREATE TABLE IF NOT EXISTS public.opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title_bn TEXT NOT NULL,
  title_en TEXT NOT NULL,
  division TEXT NOT NULL,
  track TEXT NOT NULL,
  mode TEXT NOT NULL,
  pay_type TEXT NOT NULL,
  source_label TEXT NOT NULL DEFAULT 'Sample / not verified',
  is_sample BOOLEAN NOT NULL DEFAULT true,
  is_verified BOOLEAN NOT NULL DEFAULT false,
  moderation_status TEXT NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('pending', 'approved', 'rejected')),
  submitted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 15. Resource catalogue
CREATE TABLE IF NOT EXISTS public.resource_catalogue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  track TEXT NOT NULL,
  step_index INT NOT NULL,
  title_bn TEXT NOT NULL,
  title_en TEXT NOT NULL,
  url TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 16. Audit logs (append-only for Admin & Expert actions)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 17. Feature flags
CREATE TABLE IF NOT EXISTS public.feature_flags (
  key TEXT PRIMARY KEY,
  enabled BOOLEAN NOT NULL DEFAULT true,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =====================================================================
-- ENABLE ROW LEVEL SECURITY ON EVERY TABLE
-- =====================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmaps_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_gps_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pause_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.passport_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stamps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cri_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardian_acknowledgements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offer_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_catalogue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "Admins read all profiles" ON public.profiles FOR SELECT USING (public.current_user_role() = 'admin');
CREATE POLICY "Admins update profiles" ON public.profiles FOR UPDATE USING (public.current_user_role() = 'admin');
CREATE POLICY "Experts read shared learner display names" ON public.profiles FOR SELECT USING (
  public.is_approved_expert() AND EXISTS (
    SELECT 1 FROM public.passport_shares ps
    WHERE ps.learner_id = id AND ps.expert_id = auth.uid() AND ps.active = true
  )
);

-- Standard user-owned table policies
CREATE POLICY "Own assessments" ON public.assessments FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own roadmaps" ON public.roadmaps_progress FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own gps" ON public.career_gps_plans FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own pause tokens" ON public.pause_tokens FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own activity days" ON public.activity_days FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own projects" ON public.project_progress FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own snapshots" ON public.cri_snapshots FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own guardian ack" ON public.guardian_acknowledgements FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own applications" ON public.applications FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own offer checks" ON public.offer_checks FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Passport shares policies
CREATE POLICY "Learners manage own shares" ON public.passport_shares FOR ALL USING (auth.uid() = learner_id) WITH CHECK (auth.uid() = learner_id);
CREATE POLICY "Experts view shares addressed to them" ON public.passport_shares FOR SELECT USING (public.is_approved_expert() AND auth.uid() = expert_id);

-- Stamps policies (learner owns; approved expert can view & confirm ONLY shared learner stamps)
CREATE POLICY "Learners manage own stamps" ON public.stamps FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Experts read shared learner stamps" ON public.stamps FOR SELECT USING (
  public.is_approved_expert() AND EXISTS (
    SELECT 1 FROM public.passport_shares ps
    WHERE ps.learner_id = user_id AND ps.expert_id = auth.uid() AND ps.active = true
  )
);
CREATE POLICY "Experts confirm shared learner stamps" ON public.stamps FOR UPDATE USING (
  public.is_approved_expert() AND EXISTS (
    SELECT 1 FROM public.passport_shares ps
    WHERE ps.learner_id = user_id AND ps.expert_id = auth.uid() AND ps.active = true
  )
);

-- Opportunities policies
CREATE POLICY "Anyone reads approved opportunities" ON public.opportunities FOR SELECT USING (moderation_status = 'approved');
CREATE POLICY "Authenticated users submit pending opportunities" ON public.opportunities FOR INSERT WITH CHECK (
  auth.uid() = submitted_by AND moderation_status = 'pending' AND is_verified = false AND is_sample = false
);
CREATE POLICY "Admins manage opportunities" ON public.opportunities FOR ALL USING (public.current_user_role() = 'admin');

-- Resource catalogue policies
CREATE POLICY "Anyone reads active resources" ON public.resource_catalogue FOR SELECT USING (is_active = true);
CREATE POLICY "Admins manage resources" ON public.resource_catalogue FOR ALL USING (public.current_user_role() = 'admin');

-- Audit logs policies
CREATE POLICY "Admins read audit logs" ON public.audit_logs FOR SELECT USING (public.current_user_role() = 'admin');
CREATE POLICY "Experts read own audit logs" ON public.audit_logs FOR SELECT USING (public.is_approved_expert() AND actor_id = auth.uid());

-- Feature flags policies
CREATE POLICY "Anyone reads feature flags" ON public.feature_flags FOR SELECT USING (true);
CREATE POLICY "Admins manage feature flags" ON public.feature_flags FOR ALL USING (public.current_user_role() = 'admin');
