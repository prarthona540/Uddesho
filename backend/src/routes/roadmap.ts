import { Router } from 'express';
import { z } from 'zod';
import { createUserClient } from '../lib/supabase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

export const roadmapCompletionSchema = z.object({
  stepKey: z.string().trim().min(1),
  done: z.literal(true),
}).strict();

const router = Router();
router.use(requireAuth, requireRole('user'));

router.get('/', async (req, res) => {
  if (!req.user) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }
  const client = createUserClient(req.user.accessToken);
  if (!client) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Roadmap data unavailable' } });
    return;
  }

  try {
    const { data, error } = await client
      .from('roadmaps_progress')
      .select('step_key, done, updated_at')
      .eq('user_id', req.user.id)
      .order('updated_at', { ascending: true });
    if (error) {
      res.status(500).json({ error: { code: 'ROADMAP_QUERY_FAILED', message: 'Could not load roadmap data' } });
      return;
    }

    res.json({
      items: (data || []).map((item) => ({
        stepKey: item.step_key,
        done: item.done,
        updatedAt: item.updated_at,
      })),
    });
  } catch {
    res.status(500).json({ error: { code: 'ROADMAP_QUERY_FAILED', message: 'Could not load roadmap data' } });
  }
});

router.patch('/complete', validateBody(roadmapCompletionSchema), async (req, res) => {
  if (!req.user) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }
  const client = createUserClient(req.user.accessToken);
  if (!client) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Roadmap data unavailable' } });
    return;
  }

  const { stepKey } = roadmapCompletionSchema.parse(req.body);
  try {
    // Idempotently complete an existing row. RLS and the explicit user filter
    // prevent this service from creating or changing another learner's item.
    const { data, error } = await client
      .from('roadmaps_progress')
      .update({ done: true, updated_at: new Date().toISOString() })
      .eq('user_id', req.user.id)
      .eq('step_key', stepKey)
      .select('step_key, done, updated_at')
      .maybeSingle();

    if (error) {
      res.status(500).json({ error: { code: 'ROADMAP_UPDATE_FAILED', message: 'Could not update roadmap progress' } });
      return;
    }
    if (!data) {
      res.status(404).json({ error: { code: 'ROADMAP_ITEM_NOT_FOUND', message: 'Roadmap item was not found' } });
      return;
    }

    res.json({ item: { stepKey: data.step_key, done: data.done, updatedAt: data.updated_at } });
  } catch {
    res.status(500).json({ error: { code: 'ROADMAP_UPDATE_FAILED', message: 'Could not update roadmap progress' } });
  }
});

export default router;
