export interface CareerDashboardData {
  profile: { displayName: string };
  cri: null | {
    snapshotDate: string;
    score: number;
    pillars: Record<string, number | null>;
  };
  assessment: null | { updatedAt: string };
  roadmap: null | { completedSteps: number; recordedSteps: number };
  projects: null | {
    projectCount: number;
    completedCheckpoints: number;
    recordedCheckpoints: number;
  };
  applications: { trackedCount: number };
  recentActivity: string | null;
}
