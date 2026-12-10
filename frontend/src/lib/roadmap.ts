import { apiFetch } from './api';

export interface RoadmapItem {
  stepKey: string;
  done: boolean;
  updatedAt: string;
}

export async function fetchRoadmap(): Promise<RoadmapItem[]> {
  const response = await apiFetch<{ items: RoadmapItem[] }>('/api/roadmap');
  if (response.error || !response.data) throw new Error(response.error?.message || 'Roadmap unavailable');
  return response.data.items;
}

export async function completeRoadmapItem(stepKey: string): Promise<RoadmapItem> {
  const response = await apiFetch<{ item: RoadmapItem }>('/api/roadmap/complete', {
    method: 'PATCH',
    body: JSON.stringify({ stepKey, done: true }),
  });
  if (response.error || !response.data) throw new Error(response.error?.message || 'Update failed');
  return response.data.item;
}
