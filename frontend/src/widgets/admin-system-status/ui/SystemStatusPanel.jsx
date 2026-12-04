import { useLanguage } from "../../../shared/lib/i18n/language";
import { useEffect, useState } from 'react';
import { Activity, Database, RefreshCw } from 'lucide-react';
import { getDatabaseHealth, getServiceHealth } from '../../../shared/api/client';
import { Badge } from '../../../shared/ui/atoms/Badge';
import { Button } from '../../../shared/ui/atoms/Button';

const statusLabels = {
  checking: ['Memeriksa…', 'neutral'],
  connected: ['Terhubung', 'success'],
  unavailable: ['Tidak terhubung', 'danger'],
  unknown: ['Tidak dapat diperiksa', 'warning'],
};
function StatusCard({ title, Icon, status }) {
  const { t: tr, locale } = useLanguage();
  const [label, tone] = statusLabels[status];
  return <div className="flex min-w-0 items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3">
    <Icon size={22} className="shrink-0 text-[var(--primary)]" aria-hidden="true"/>
    <div className="min-w-0 flex-1 space-y-1"><h3 className="break-words text-sm font-medium">{tr(title)}</h3><Badge tone={tone}>{tr(label)}</Badge></div>
  </div>;
}

export function SystemStatusPanel() {
  const { t: tr, locale } = useLanguage();
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const loading = result?.revision !== revision;
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const apiStatus = getServiceHealth(controller.signal)
      .then(data => data.status === 'ok' ? 'connected' : 'unknown')
      .catch(() => 'unavailable');
    const dbStatus = getDatabaseHealth(controller.signal)
      .then(data => data.status === 'ok' && data.database === 'connected' ? 'connected' : 'unknown')
      .catch(error => error?.response?.status === 503 && error?.response?.data?.database === 'unavailable' ? 'unavailable' : 'unknown');
    Promise.all([apiStatus, dbStatus]).then(([api, database]) => {
      if (active) setResult({ revision, api, database, checkedAt: new Date() });
    });
    return () => { active = false; controller.abort(); };
  }, [revision]);
  const time = result?.checkedAt?.toLocaleString(locale, {hourCycle:'h23',timeZone:'Asia/Jakarta', dateStyle:'medium', timeStyle:'short'});
  return <section aria-labelledby="system-status-title" className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 id="system-status-title" className="text-lg font-semibold tracking-tight">{tr("Status Sistem")}</h2><p className="mt-1 text-xs text-[var(--muted)]">{tr("Konektivitas layanan TripFlow.")}</p></div>
      <Button variant="ghost" loading={loading} onClick={() => setRevision(n => n + 1)}><RefreshCw size={16} aria-hidden="true"/>{" " + tr("Periksa ulang")}</Button>
    </div>
    <div className="grid gap-2 min-[420px]:grid-cols-2 sm:gap-3" aria-live="polite" aria-busy={loading}>
      <StatusCard title="Laravel REST API" Icon={Activity} status={loading ? 'checking' : result.api}/>
      <StatusCard title="MySQL" Icon={Database} status={loading ? 'checking' : result.database}/>
    </div>
    <p className="text-xs text-[var(--muted)]">{loading ? tr('Pemeriksaan sedang berlangsung.') : tr(`Terakhir diperiksa: ${time} WIB`)}</p>
  </section>;
}
