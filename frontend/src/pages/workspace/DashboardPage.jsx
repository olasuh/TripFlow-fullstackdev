import { useLanguage } from "../../shared/lib/i18n/language";
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { useCoastalMotion } from '../../shared/lib/coastalMotion';
import { useAuth } from '../../entities/session/model/AuthProvider';
import { getDashboard } from '../../entities/dashboard/api/dashboard';
import { describeHttpError } from '../../shared/api/client';
import { Button } from '../../shared/ui/atoms/Button';
import { Skeleton } from '../../shared/ui/atoms/Skeleton';
import { OngoingTrips, UpcomingTrips, PaymentSummary } from '../../widgets/user-dashboard/ui/DashboardSections';
import { DashboardCalendar } from '../../widgets/user-dashboard/ui/DashboardCalendar';
import { PageIntroduction } from '../../widgets/page-introduction/ui/PageIntroduction';
import { QuickActions } from '../../widgets/quick-actions/ui/QuickActions';

function UserDashboard() {
  const { t: tr } = useLanguage();
  const { enter } = useCoastalMotion();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setResult(null);
    getDashboard(controller.signal).then(data => {
      if (!controller.signal.aborted) setResult(data);
    }).catch(reason => {
      if (!controller.signal.aborted) setError(describeHttpError(reason, 'Gagal memuat dashboard.').message);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [retry]);
  function refresh() { setResult(null); setError(''); setLoading(true); setRetry(i => i + 1); }
  return <div className="min-w-0 space-y-5 sm:space-y-6">
    <header className="min-w-0 py-1 sm:py-2">
      <PageIntroduction description="Rencanakan perjalanan dan pantau tagihanmu."/>
    </header>
    <DashboardCalendar />
    <QuickActions page="home"/>
    {loading && <div role="status" aria-label={tr("Memuat dashboard")} className="space-y-4"><Skeleton className="h-32 rounded-2xl"/><Skeleton className="h-44 rounded-2xl"/><Skeleton className="h-32 rounded-2xl"/></div>}
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm"><span>{tr(error)}</span><Button variant="outline" onClick={refresh}>{tr("Coba lagi")}</Button></div>}
    {!loading && !error && result && <div className="grid min-w-0 grid-cols-1 items-start gap-4 sm:gap-6">
      <motion.div className="min-w-0" {...enter({ duration: .56, distance: 28 })}><OngoingTrips trips={result.ongoing_trips} count={result.summary.ongoing}/></motion.div>
      <motion.div className="min-w-0" {...enter({ duration: .56, distance: 28, delay: .13 })}><PaymentSummary payments={result.payments}/></motion.div>
      <motion.div className="min-w-0" {...enter({ duration: .56, distance: 28, delay: .26 })}><UpcomingTrips trips={result.upcoming_trips}/></motion.div>
    </div>}
  </div>;
}
export function DashboardPage() {
  const { user } = useAuth();
  // Remount on identity change so even a late response cannot display old data.
  return user?.id && user.role === 'user' ? <UserDashboard key={user.id}/> : null;
}
