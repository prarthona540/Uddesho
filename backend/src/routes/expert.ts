import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth, requireRole('expert'));

// View ONLY learners who explicitly shared their passport with this expert.
// Never returns guardian_acknowledgements or minor guardian details.
router.get('/learners', async (req, res) => {
  if (!supabaseAdmin || !req.user) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
    return;
  }

  const { data: shares, error: shareErr } = await supabaseAdmin
    .from('passport_shares')
    .select('learner_id, created_at')
    .eq('expert_id', req.user.id)
    .eq('active', true);

  if (shareErr) {
    res.status(500).json({ error: { code: 'QUERY_FAILED', message: 'Failed to load shared learners' } });
    return;
  }

  const learnerIds = (shares || []).map((s) => s.learner_id);
  if (learnerIds.length === 0) {
    res.json({ learners: [] });
    return;
  }

  const { data: profiles } = await supabaseAdmin
    .from('profiles')
    .select('id, display_name, age_band')
    .in('id', learnerIds);

  const { data: stamps } = await supabaseAdmin
    .from('stamps')
    .select('id, user_id, source_type, source_key, evidence_note, evidence_url, verification_status, reviewer_name, feedback, reviewed_at')
    .in('user_id', learnerIds);

  res.json({
    learners: (profiles || []).map((p) => ({
      id: p.id,
      displayName: p.display_name || 'Learner',
      isMinor: p.age_band === 'under_18',
      stamps: (stamps || []).filter((s) => s.user_id === p.id),
    })),
  });
});

const confirmStampSchema = z.object({
  stampId: z.string().uuid(),
  feedback: z.string().trim().max(400).default(''),
});

// Server-side confirmation: upgrades stamp from self_reported to expert_confirmed
router.post('/confirm-stamp', validateBody(confirmStampSchema), async (req, res) => {
  if (!supabaseAdmin || !req.user) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
    return;
  }

  const { stampId, feedback } = req.body as z.infer<typeof confirmStampSchema>;

  const { data: stamp } = await supabaseAdmin
    .from('stamps')
    .select('id, user_id, verification_status')
    .eq('id', stampId)
    .single();

  if (!stamp) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Stamp not found' } });
    return;
  }

  const { data: share } = await supabaseAdmin
    .from('passport_shares')
    .select('id')
    .eq('learner_id', stamp.user_id)
    .eq('expert_id', req.user.id)
    .eq('active', true)
    .maybeSingle();

  if (!share) {
    res.status(403).json({ error: { code: 'NOT_SHARED', message: 'Learner has not shared their passport with you' } });
    return;
  }

  const reviewedAt = new Date().toISOString();
  const { data: updated, error: updErr } = await supabaseAdmin
    .from('stamps')
    .update({
      verification_status: 'expert_confirmed',
      reviewer_id: req.user.id,
      reviewer_name: req.user.display_name || req.user.email,
      feedback,
      reviewed_at: reviewedAt,
    })
    .eq('id', stampId)
    .select()
    .single();

  if (updErr) {
    res.status(500).json({ error: { code: 'UPDATE_FAILED', message: 'Could not confirm stamp' } });
    return;
  }

  await supabaseAdmin.from('audit_logs').insert({
    actor_id: req.user.id,
    actor_role: 'expert',
    action: 'confirm_stamp',
    target_type: 'stamp',
    target_id: stampId,
    metadata: { learner_id: stamp.user_id },
  });

  res.json({ stamp: updated });
});

router.get('/history', async (req, res) => {
  if (!supabaseAdmin || !req.user) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
    return;
  }

  const { data, error } = await supabaseAdmin
    .from('stamps')
    .select('id, user_id, source_type, source_key, verification_status, feedback, reviewed_at')
    .eq('reviewer_id', req.user.id)
    .order('reviewed_at', { ascending: false });

  if (error) {
    res.status(500).json({ error: { code: 'QUERY_FAILED', message: 'Failed to load review history' } });
    return;
  }

  res.json({ history: data || [] });
});

export default router;
