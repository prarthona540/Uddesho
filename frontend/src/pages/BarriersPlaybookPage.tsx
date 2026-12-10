import { useCallback, useEffect, useState } from 'react';
import { BarriersPlaybookStatus, BarriersPlaybookView } from '../components/BarriersPlaybookView';
import { useRole } from '../contexts/RoleContext';
import { useI18n } from '../i18n/useI18n';
import { fetchBarriersPlaybook, type BarriersPlaybookData } from '../lib/barriers';

export function BarriersPlaybookPage() {
  const { user, authLoading } = useRole();
  const { lang } = useI18n();
  const [reloadToken, setReloadToken] = useState(0);
  const [result, setResult] = useState<{ userId: string; data?: BarriersPlaybookData; error?: true } | null>(null);
  const retry = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    fetchBarriersPlaybook()
      .then((data) => { if (active) setResult({ userId: user.id, data }); })
      .catch(() => { if (active) setResult({ userId: user.id, error: true }); });
    return () => { active = false; };
  }, [authLoading, user, reloadToken]);

  if (authLoading) return <BarriersPlaybookStatus kind="loading" />;
  if (!user) return <BarriersPlaybookStatus kind="signedOut" />;
  if (!result || result.userId !== user.id) return <BarriersPlaybookStatus kind="loading" />;
  if (result.error || !result.data) return <BarriersPlaybookStatus kind="error" onRetry={retry} />;
  return <BarriersPlaybookView barriers={result.data.barriers} resources={result.data.resources} lang={lang} />;
}
