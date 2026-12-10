import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
const CRI_PILLARS = [
  'selfAwareness',
  'skillReadiness',
  'practicalExperience',
  'careerPlanning',
  'professionalReadiness',
] as const;

router.use(requireAuth, requireRole('user'));

router.get('/', async (req, res) => {
  if (!supabaseAdmin || !req.user) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Dashboard data unavailable' } });
    return;
  }

  try {
    const userId = req.user.id;
    const [snapshot, assessment, roadmap, projects, applications, activity] = await Promise.all([
    supabaseAdmin
      .from('cri_snapshots')
      .select('snapshot_date, cri_score, pillars')
      .eq('user_id', userId)
      .order('snapshot_date', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabaseAdmin
      .from('assessments')
      .select('answers, updated_at')
      .eq('user_id', userId)
      .maybeSingle(),
    supabaseAdmin
      .from('roadmaps_progress')
      .select('done')
      .eq('user_id', userId),
    supabaseAdmin
      .from('project_progress')
      .select('checkpoints')
      .eq('user_id', userId),
    supabaseAdmin
      .from('applications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId),
    supabaseAdmin
      .from('activity_days')
      .select('active_date')
      .eq('user_id', userId)
      .order('active_date', { ascending: false })
      .limit(1)
      .maybeSingle(),
    ]);

    const queryError = [snapshot.error, assessment.error, roadmap.error, projects.error, applications.error, activity.error]
      .find((error) => error !== null);
    if (queryError) {
      res.status(500).json({ error: { code: 'DASHBOARD_QUERY_FAILED', message: 'Could not load dashboard data' } });
      return;
    }

    const roadmapRows = roadmap.data || [];
    const projectRows = projects.data || [];
    const projectCheckpoints = projectRows.flatMap((project) => project.checkpoints || []);

    res.json({
      profile: { displayName: req.user.display_name || '' },
      cri: snapshot.data
        ? {
            snapshotDate: snapshot.data.snapshot_date,
            score: snapshot.data.cri_score,
            pillars: readPillarScores(snapshot.data.pillars),
          }
        : null,
      assessment: assessment.data && hasSavedAnswers(assessment.data.answers)
        ? { updatedAt: assessment.data.updated_at }
        : null,
      roadmap: roadmapRows.length > 0
        ? {
            completedSteps: roadmapRows.filter((step) => step.done).length,
            recordedSteps: roadmapRows.length,
          }
        : null,
      projects: projectRows.length > 0
        ? {
            projectCount: projectRows.length,
            completedCheckpoints: projectCheckpoints.filter(Boolean).length,
            recordedCheckpoints: projectCheckpoints.length,
          }
        : null,
      applications: { trackedCount: applications.count ?? 0 },
      recentActivity: activity.data?.active_date ?? null,
    });
  } catch {
    res.status(500).json({ error: { code: 'DASHBOARD_QUERY_FAILED', message: 'Could not load dashboard data' } });
  }
});

function hasSavedAnswers(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0;
  return isRecord(value) && Object.keys(value).length > 0;
}

function readPillarScores(value: unknown): Record<(typeof CRI_PILLARS)[number], number | null> {
  const scores = Object.fromEntries(CRI_PILLARS.map((pillar) => [pillar, null])) as Record<
    (typeof CRI_PILLARS)[number],
    number | null
  >;
  if (!isRecord(value)) return scores;

  for (const pillar of CRI_PILLARS) {
    const stored = value[pillar];
    const score = typeof stored === 'number'
      ? stored
      : isRecord(stored) && stored.status === 'complete'
        ? stored.displayScore
        : null;
    if (typeof score === 'number' && Number.isFinite(score) && score >= 0 && score <= 100) {
      scores[pillar] = score;
    }
  }
  return scores;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export default router;
