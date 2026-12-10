import { Router } from 'express';
import { createUserClient } from '../lib/supabase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { isSafeHttpUrl } from '../middleware/validate.js';
import { buildRuleBasedReply } from './mentor.js';

const router = Router();
router.use(requireAuth, requireRole('user'));

router.get('/', async (req, res) => {
  if (!req.user) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
    return;
  }
  const client = createUserClient(req.user.accessToken);
  if (!client) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Barrier resources unavailable' } });
    return;
  }

  try {
    const { data, error } = await client
      .from('resource_catalogue')
      .select('id, track, step_index, title_bn, title_en, url')
      .eq('is_active', true)
      .order('track')
      .order('step_index');
    if (error) {
      res.status(500).json({ error: { code: 'BARRIER_RESOURCES_FAILED', message: 'Could not load available resources' } });
      return;
    }

    res.json({
      barriers: [
        { id: 'data', guidanceBn: buildRuleBasedReply('bn', 'data', 'lost').reply, guidanceEn: buildRuleBasedReply('en', 'data', 'lost').reply },
        { id: 'device', guidanceBn: buildRuleBasedReply('bn', 'device', 'lost').reply, guidanceEn: buildRuleBasedReply('en', 'device', 'lost').reply },
      ],
      // The catalogue has no barrier/category mapping, so list active resources
      // separately and do not imply that a resource solves a specific barrier.
      resources: (data || [])
        .filter((resource) => resource.url && isSafeHttpUrl(resource.url))
        .map((resource) => ({
          id: resource.id,
          track: resource.track,
          stepIndex: resource.step_index,
          titleBn: resource.title_bn,
          titleEn: resource.title_en,
          url: resource.url,
        })),
    });
  } catch {
    res.status(500).json({ error: { code: 'BARRIER_RESOURCES_FAILED', message: 'Could not load available resources' } });
  }
});

export default router;
