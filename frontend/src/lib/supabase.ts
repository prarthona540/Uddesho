import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { apiFetch } from './api';

let cachedClient: SupabaseClient | null = null;

export async function getSupabaseClient(): Promise<SupabaseClient | null> {
  if (cachedClient) return cachedClient;
  const res = await apiFetch<{ supabaseUrl: string; supabaseAnonKey: string }>('/api/public-config');
  if (!res.data?.supabaseUrl || !res.data?.supabaseAnonKey) return null;
  cachedClient = createClient(res.data.supabaseUrl, res.data.supabaseAnonKey);
  return cachedClient;
}
