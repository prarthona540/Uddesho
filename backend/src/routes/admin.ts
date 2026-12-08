import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { safeUrlSchema, validateBody } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth, requireRole('admin'));

async function logAdminAction(
  adminId: string,
  action: string,
  targetType: string,
  targetId: string,
  metadata: Record<string, unknown> = {}
) {
  if (!supabaseAdmin) return;
  await supabaseAdmin.from('audit_logs').insert({
    actor_id: adminId,
    actor_role: 'admin',
    action,
    target_type: targetType,
    target_id: targetId,
    metadata,
  });
}

router.get('/experts', async (_req, res) => {
  if (!supabaseAdmin) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
    return;
  }
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('id, display_name, role, expert_status, created_at')
    .or('role.eq.expert,expert_status.neq.none')
    .order('created_at', { ascending: false });

  if (error) {
    res.status(500).json({ error: { code: 'QUERY_FAILED', message: 'Failed to load experts' } });
    return;
  }
  res.json({ experts: data || [] });
});

const expertStatusSchema = z.object({
  status: z.enum(['approved', 'suspended', 'pending']),
});

router.post('/experts/:id/status', validateBody(expertStatusSchema), async (req, res) => {
  if (!supabaseAdmin || !req.user) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
    return;
  }
  const targetId = String(req.params.id);
  const { status } = req.body as z.infer<typeof expertStatusSchema>;

  const { data, error } = await supabaseAdmin
    .from('profiles')
    .update({
      role: status === 'approved' ? 'expert' : 'user',
      expert_status: status,
    })
    .eq('id', targetId)
    .select('id, display_name, role, expert_status')
    .single();

  if (error || !data) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Expert profile not found' } });
    return;
  }

  await logAdminAction(req.user.id, `expert_${status}`, 'profile', targetId, { status });
  res.json({ expert: data });
});

router.get('/opportunities', async (_req, res) => {
  if (!supabaseAdmin) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
    return;
  }
  const { data, error } = await supabaseAdmin
    .from('opportunities')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    res.status(500).json({ error: { code: 'QUERY_FAILED', message: 'Failed to load opportunities' } });
    return;
  }
  res.json({ opportunities: data || [] });
});

const moderateOppSchema = z.object({
  moderationStatus: z.enum(['approved', 'rejected', 'pending']),
  isVerified: z.boolean().optional(),
  sourceLabel: z.string().trim().max(120).optional(),
});

router.post('/opportunities/:id/moderate', validateBody(moderateOppSchema), async (req, res) => {
  if (!supabaseAdmin || !req.user) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
    return;
  }
  const targetId = String(req.params.id);
  const { moderationStatus, isVerified, sourceLabel } = req.body as z.infer<typeof moderateOppSchema>;

  const { data, error } = await supabaseAdmin
    .from('opportunities')
    .update({
      moderation_status: moderationStatus,
      ...(typeof isVerified === 'boolean' ? { is_verified: isVerified, is_sample: !isVerified } : {}),
      ...(sourceLabel ? { source_label: sourceLabel } : {}),
    })
    .eq('id', targetId)
    .select()
    .single();

  if (error || !data) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Opportunity not found' } });
    return;
  }

  await logAdminAction(req.user.id, `opportunity_${moderationStatus}`, 'opportunity', targetId, {
    isVerified: Boolean(isVerified),
    sourceLabel: sourceLabel || '',
  });
  res.json({ opportunity: data });
});

router.get('/catalogue', async (_req, res) => {
  if (!supabaseAdmin) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
    return;
  }
  const { data } = await supabaseAdmin.from('resource_catalogue').select('*').order('track');
  res.json({ resources: data || [] });
});

const catalogueSchema = z.object({
  track: z.string().trim().min(1).max(40),
  stepIndex: z.number().int().min(0).max(10),
  titleBn: z.string().trim().min(1).max(140),
  titleEn: z.string().trim().min(1).max(140),
  url: safeUrlSchema,
});

router.post('/catalogue', validateBody(catalogueSchema), async (req, res) => {
  if (!supabaseAdmin || !req.user) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
    return;
  }
  const { track, stepIndex, titleBn, titleEn, url } = req.body as z.infer<typeof catalogueSchema>;
  const { data, error } = await supabaseAdmin
    .from('resource_catalogue')
    .insert({ track, step_index: stepIndex, title_bn: titleBn, title_en: titleEn, url })
    .select()
    .single();

  if (error || !data) {
    res.status(500).json({ error: { code: 'INSERT_FAILED', message: 'Could not add resource' } });
    return;
  }

  await logAdminAction(req.user.id, 'catalogue_add', 'resource_catalogue', data.id, { track, stepIndex });
  res.status(201).json({ resource: data });
});

// Anonymous aggregate stats ONLY — zero individual learner data or PII
router.get('/stats', async (_req, res) => {
  if (!supabaseAdmin) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
    return;
  }

  const [learners, experts, stampsConfirmed, apps, opps] = await Promise.all([
    supabaseAdmin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'user'),
    supabaseAdmin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'expert')
      .eq('expert_status', 'approved'),
    supabaseAdmin
      .from('stamps')
      .select('id', { count: 'exact', head: true })
      .eq('verification_status', 'expert_confirmed'),
    supabaseAdmin.from('applications').select('id', { count: 'exact', head: true }),
    supabaseAdmin
      .from('opportunities')
      .select('id', { count: 'exact', head: true })
      .eq('moderation_status', 'pending'),
  ]);

  res.json({
    aggregate: {
      totalLearners: learners.count ?? 0,
      approvedExperts: experts.count ?? 0,
      expertConfirmedStamps: stampsConfirmed.count ?? 0,
      totalApplicationsLogged: apps.count ?? 0,
      pendingOpportunities: opps.count ?? 0,
    },
  });
});

router.get('/audit-logs', async (_req, res) => {
  if (!supabaseAdmin) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
    return;
  }
  const { data } = await supabaseAdmin
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  res.json({ logs: data || [] });
});

router.get('/flags', async (_req, res) => {
  if (!supabaseAdmin) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
    return;
  }
  const { data } = await supabaseAdmin.from('feature_flags').select('*').order('key');
  res.json({ flags: data || [] });
});

const flagSchema = z.object({ enabled: z.boolean() });

router.put('/flags/:key', validateBody(flagSchema), async (req, res) => {
  if (!supabaseAdmin || !req.user) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
    return;
  }
  const key = String(req.params.key).slice(0, 64);
  const { enabled } = req.body as z.infer<typeof flagSchema>;

  const { data, error } = await supabaseAdmin
    .from('feature_flags')
    .upsert({ key, enabled, updated_by: req.user.id, updated_at: new Date().toISOString() })
    .select()
    .single();

  if (error) {
    res.status(500).json({ error: { code: 'UPDATE_FAILED', message: 'Could not update feature flag' } });
    return;
  }

  await logAdminAction(req.user.id, 'toggle_feature_flag', 'feature_flag', key, { enabled });
  res.json({ flag: data });
});

export default router;
