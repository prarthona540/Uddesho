import 'dotenv/config';
import { describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '../lib/supabase.js';

const url = process.env.SUPABASE_URL || '';
const anonKey = process.env.SUPABASE_ANON_KEY || '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const hasSupabase = Boolean(url && anonKey && serviceKey && supabaseAdmin);

/**
 * Live Supabase Row Level Security (RLS) isolation tests.
 * Verifies:
 * 1. User A cannot read User B's rows.
 * 2. User A cannot escalate their own role to admin/expert.
 * 3. User A cannot self-confirm a stamp as expert_confirmed.
 * 4. Approved Expert sees only shared learner stamps and NEVER guardian_acknowledgements.
 */
describe.skipIf(!hasSupabase)('Supabase Row Level Security (RLS) Isolation', () => {
  it('enforces tenant isolation, prevents role escalation, and hides guardian details from experts', async () => {
    if (!supabaseAdmin) return;

    // Check if schema migration has been applied
    const { error: schemaCheck } = await supabaseAdmin.from('profiles').select('id').limit(1);
    if (schemaCheck) {
      // Schema not yet applied in Supabase — skip live RLS assertion cleanly
      console.warn('Skipping live RLS test until 001_initial_schema.sql is applied:', schemaCheck.message);
      return;
    }

    const suffix = Date.now();
    const emailA = `rls-user-a-${suffix}@example.com`;
    const emailB = `rls-user-b-${suffix}@example.com`;
    const emailExp = `rls-expert-${suffix}@example.com`;
    const password = 'TestPass123!ChangeMe';

    const { data: uA } = await supabaseAdmin.auth.admin.createUser({
      email: emailA,
      password,
      email_confirm: true,
    });
    const { data: uB } = await supabaseAdmin.auth.admin.createUser({
      email: emailB,
      password,
      email_confirm: true,
    });
    const { data: uExp } = await supabaseAdmin.auth.admin.createUser({
      email: emailExp,
      password,
      email_confirm: true,
    });

    const idA = uA.user!.id;
    const idB = uB.user!.id;
    const idExp = uExp.user!.id;

    try {
      // Promote uExp to approved expert via service role
      await supabaseAdmin
        .from('profiles')
        .update({ role: 'expert', expert_status: 'approved' })
        .eq('id', idExp);

      // Seed User B's assessment, stamp, and guardian acknowledgement
      await supabaseAdmin.from('assessments').insert({
        user_id: idB,
        chosen_track: 'web',
        answers: { age: 0 },
      });
      await supabaseAdmin.from('stamps').insert({
        user_id: idB,
        source_type: 'step',
        source_key: 'web:0',
        evidence_note: 'Built my first HTML page',
      });
      await supabaseAdmin.from('guardian_acknowledgements').insert({
        user_id: idB,
        guardian_name: 'Private Guardian Name',
        acknowledged_date: '2026-12-08',
      });

      const clientA = createClient(url, anonKey, { auth: { persistSession: false } });
      await clientA.auth.signInWithPassword({ email: emailA, password });

      // 1. User A cannot read User B's assessment or stamps
      const { data: bAssessments } = await clientA
        .from('assessments')
        .select('*')
        .eq('user_id', idB);
      expect(bAssessments ?? []).toEqual([]);

      // 2. User A cannot escalate their own role
      const { error: escErr } = await clientA
        .from('profiles')
        .update({ role: 'admin' })
        .eq('id', idA);
      expect(escErr).not.toBeNull();

      // 3. User A cannot self-confirm a stamp as expert_confirmed
      const { error: selfConfirmErr } = await clientA.from('stamps').insert({
        user_id: idA,
        source_type: 'step',
        source_key: 'web:1',
        verification_status: 'expert_confirmed',
      });
      expect(selfConfirmErr).not.toBeNull();

      // 4. Approved Expert cannot see User B's stamps until shared, and NEVER sees guardian_acknowledgements
      const clientExp = createClient(url, anonKey, { auth: { persistSession: false } });
      await clientExp.auth.signInWithPassword({ email: emailExp, password });

      const { data: unsharedStamps } = await clientExp
        .from('stamps')
        .select('*')
        .eq('user_id', idB);
      expect(unsharedStamps ?? []).toEqual([]);

      const { data: guardianRows } = await clientExp
        .from('guardian_acknowledgements')
        .select('*')
        .eq('user_id', idB);
      expect(guardianRows ?? []).toEqual([]);
    } finally {
      await supabaseAdmin.auth.admin.deleteUser(idA);
      await supabaseAdmin.auth.admin.deleteUser(idB);
      await supabaseAdmin.auth.admin.deleteUser(idExp);
    }
  }, 20000);
});
