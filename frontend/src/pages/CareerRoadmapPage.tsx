import { useCallback, useEffect, useState } from 'react';
import { CareerRoadmapStatus, CareerRoadmapView } from '../components/CareerRoadmapView';
import { useRole } from '../contexts/RoleContext';
import { completeRoadmapItem, fetchRoadmap, type RoadmapItem } from '../lib/roadmap';

export function CareerRoadmapPage() {
  const { user, authLoading } = useRole();
  const [reloadToken, setReloadToken] = useState(0);
  const [result, setResult] = useState<{ userId: string; items?: RoadmapItem[]; error?: true } | null>(null);
  const [updatingStep, setUpdatingStep] = useState<string | null>(null);
  const [successStep, setSuccessStep] = useState<string | null>(null);
  const [updateError, setUpdateError] = useState(false);

  const retry = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    fetchRoadmap()
      .then((items) => { if (active) setResult({ userId: user.id, items }); })
      .catch(() => { if (active) setResult({ userId: user.id, error: true }); });
    return () => { active = false; };
  }, [authLoading, user, reloadToken]);

  const markComplete = async (stepKey: string) => {
    if (updatingStep !== null) return;
    setUpdatingStep(stepKey);
    setSuccessStep(null);
    setUpdateError(false);
    try {
      await completeRoadmapItem(stepKey);
      setSuccessStep(stepKey);
      retry();
    } catch {
      setUpdateError(true);
    } finally {
      setUpdatingStep(null);
    }
  };

  if (authLoading) return <CareerRoadmapStatus kind="loading" />;
  if (!user) return <CareerRoadmapStatus kind="signedOut" />;
  if (!result || result.userId !== user.id) return <CareerRoadmapStatus kind="loading" />;
  if (result.error || !result.items) return <CareerRoadmapStatus kind="error" onRetry={retry} />;
  return (
    <CareerRoadmapView
      items={result.items}
      updatingStep={updatingStep}
      successStep={successStep}
      updateError={updateError}
      onComplete={(stepKey) => { void markComplete(stepKey); }}
    />
  );
}
