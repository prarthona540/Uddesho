import { apiFetch } from './api';

export type BarrierId = 'data' | 'device';

export interface BarrierGuidance {
  id: BarrierId;
  guidanceBn: string;
  guidanceEn: string;
}

export interface BarrierResource {
  id: string;
  track: string;
  stepIndex: number;
  titleBn: string;
  titleEn: string;
  url: string;
}

export interface BarriersPlaybookData {
  barriers: BarrierGuidance[];
  resources: BarrierResource[];
}

export async function fetchBarriersPlaybook(): Promise<BarriersPlaybookData> {
  const response = await apiFetch<BarriersPlaybookData>('/api/barriers');
  if (response.error || !response.data) throw new Error(response.error?.message || 'Playbook unavailable');
  return response.data;
}
