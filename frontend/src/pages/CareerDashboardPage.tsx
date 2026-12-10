import { useCallback, useEffect, useState } from 'react';
import { CareerDashboardStatus, CareerDashboardView } from '../components/CareerDashboardView';
import { useRole } from '../contexts/RoleContext';
import { apiFetch } from '../lib/api';
import type { CareerDashboardData } from '../lib/dashboard';

export function CareerDashboardPage() {
  const { user, authLoading } = useRole();
  const [reloadToken, setReloadToken] = useState(0);
  const [result, setResult] = useState<{
    userId: string;
    data?: CareerDashboardData;
    error?: true;
  } | null>(null);

  const retry = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    apiFetch<CareerDashboardData>('/api/dashboard')
      .then((response) => {
        if (!active) return;
        setResult(response.data
          ? { userId: user.id, data: response.data }
          : { userId: user.id, error: true });
      })
      .catch(() => {
        if (active) setResult({ userId: user.id, error: true });
      });
    return () => { active = false; };
  }, [authLoading, user, reloadToken]);

  if (authLoading) return <CareerDashboardStatus kind="loading" />;
  if (!user) return <CareerDashboardStatus kind="signedOut" />;
  if (!result || result.userId !== user.id) return <CareerDashboardStatus kind="loading" />;
  if (result.error || !result.data) return <CareerDashboardStatus kind="error" onRetry={retry} />;
  return <CareerDashboardView data={result.data} />;
}
