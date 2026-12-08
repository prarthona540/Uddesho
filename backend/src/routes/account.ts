import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/export', async (req, res) => {
  if (!supabaseAdmin || !req.user) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
    return;
  }

  const uid = req.user.id;
  const [profile, assessment, roadmaps, gps, pauseTokens, activityDays, stamps, projects, snapshots, guardian, apps, offers] =
    await Promise.all([
      supabaseAdmin.from('profiles').select('id, role, age_band, preferred_lang, display_name, created_at').eq('id', uid).maybeSingle(),
      supabaseAdmin.from('assessments').select('*').eq('user_id', uid).maybeSingle(),
      supabaseAdmin.from('roadmaps_progress').select('*').eq('user_id', uid),
      supabaseAdmin.from('career_gps_plans').select('*').eq('user_id', uid).maybeSingle(),
      supabaseAdmin.from('pause_tokens').select('*').eq('user_id', uid),
      supabaseAdmin.from('activity_days').select('*').eq('user_id', uid),
      supabaseAdmin.from('stamps').select('*').eq('user_id', uid),
      supabaseAdmin.from('project_progress').select('*').eq('user_id', uid),
      supabaseAdmin.from('cri_snapshots').select('*').eq('user_id', uid),
      supabaseAdmin.from('guardian_acknowledgements').select('*').eq('user_id', uid).maybeSingle(),
      supabaseAdmin.from('applications').select('*').eq('user_id', uid),
      supabaseAdmin.from('offer_checks').select('*').eq('user_id', uid),
    ]);

  res.json({
    exportedAt: new Date().toISOString(),
    app: 'career-poth-v2',
    data: {
      profile: profile.data,
      assessment: assessment.data,
      roadmaps: roadmaps.data || [],
      gps: gps.data,
      pauseTokens: pauseTokens.data || [],
      activityDays: activityDays.data || [],
      stamps: stamps.data || [],
      projects: projects.data || [],
      snapshots: snapshots.data || [],
      guardian: guardian.data,
      applications: apps.data || [],
      offerChecks: offers.data || [],
    },
  });
});

// Real "delete my account and data" flow (cascades all user-owned tables)
router.delete('/me', async (req, res) => {
  if (!supabaseAdmin || !req.user) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
    return;
  }

  const { error } = await supabaseAdmin.auth.admin.deleteUser(req.user.id);
  if (error) {
    res.status(500).json({ error: { code: 'DELETE_FAILED', message: 'Could not delete account' } });
    return;
  }

  res.json({ ok: true, deleted: true });
});

export default router;
