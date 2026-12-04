import { useLanguage } from "../../shared/lib/i18n/language";
import { useEffect, useState } from 'react';
import { CalendarDays, Luggage, MapPin, RotateCcw } from 'lucide-react';
import { Link } from 'react-router';
import { getTrips } from '../../entities/trip/api/trips';
import { tripDate } from '../../entities/trip/model/types';
import { TripStatusBadge } from '../../entities/trip/ui/TripStatusBadge';
import { describeHttpError } from '../../shared/api/client';
import { Badge } from '../../shared/ui/atoms/Badge';
import { Button, buttonStyles } from '../../shared/ui/atoms/Button';
import { GlobalFinanceSummary } from '../../widgets/global-finance/ui/GlobalFinanceSummary';
import { PageIntroduction } from '../../widgets/page-introduction/ui/PageIntroduction';
import { QuickActions } from '../../widgets/quick-actions/ui/QuickActions';
import { Skeleton } from '../../shared/ui/atoms/Skeleton';
import { HorizontalCarousel } from '../../shared/ui/organisms/HorizontalCarousel';

/** Global private summary first, then accessible trips and their finance routes. */
export function FinanceTripPickerPage() {
  const { t: tr, locale } = useLanguage();
  const [status, setStatus] = useState('active');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setResult(null); setLoading(true); setError('');
    getTrips({schedule_status: status === 'ended' ? 'completed' : status, page, ...(status === 'ended' ? {visibility:'all'} : {})}, controller.signal)
      .then((response) => { if (!controller.signal.aborted) setResult(response); })
      .catch((reason) => { if (!controller.signal.aborted) setError(describeHttpError(reason, 'Gagal memuat pilihan perjalanan.').message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [status,page,retry]);
  const chooseStatus = (next) => { setStatus(next); setPage(1); };
  return <div className="min-w-0 space-y-5 sm:space-y-6">
    <header className="flex min-w-0 flex-wrap items-start justify-between gap-3 py-1 sm:py-2"><PageIntroduction description="Pantau pengeluaran dan tagihan dari perjalananmu."/><QuickActions page="finance"/></header>
    <GlobalFinanceSummary/>
    <h2 className="text-sm font-medium sm:text-base">{tr("Pilih perjalanan")}</h2>
    <div role="group" aria-label={tr("Status perjalanan untuk keuangan")} className="grid grid-cols-3 gap-1 rounded-2xl p-1 sm:inline-grid">
      {[{value:'active',label:'Aktif'},{value:'upcoming',label:'Mendatang'},{value:'ended',label:'Selesai'}].map(({value,label})=><button key={value} type="button" aria-pressed={status===value} onClick={()=>chooseStatus(value)} className={`min-h-11 min-w-0 rounded-xl px-2 text-sm font-medium sm:px-4 focus-visible:outline-2 focus-visible:outline-[var(--focus)] ${status===value ? 'bg-[var(--primary)] text-[var(--on-primary)]' : 'text-[var(--muted)] hover:bg-[var(--surface-muted)]'}`}>{tr(label)}</button>)}
    </div>
    {loading && <div role="status" aria-label={tr("Memuat pilihan perjalanan")} className="flex min-w-0 gap-2 overflow-hidden sm:gap-3">{[1,2,3].map(i=><Skeleton key={i} className="h-32 w-[min(78%,15rem)] shrink-0 rounded-2xl sm:w-64"/>)}</div>}
    {!loading && error && <div role="alert" className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6"><p>{tr(error)}</p><Button variant="outline" onClick={()=>setRetry((n)=>n+1)}><RotateCcw size={16}/>{" " + tr("Coba lagi")}</Button></div>}
    {!loading && result?.data.length === 0 && <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-5 text-center"><Luggage className="mx-auto text-[var(--muted)]"/><h2 className="mt-3 font-semibold">{tr("Tidak ada perjalanan") + " "}{status==='ended'?tr('selesai'):status==='upcoming'?tr('mendatang'):tr('aktif')}</h2><p className="mt-2 text-sm text-[var(--muted)]">{tr("Buat atau ikuti perjalanan sebelum mengelola anggaran pribadimu.")}</p><Link to="/app/trips" className={`${buttonStyles({variant:'ghost'})} mt-4`}>{tr("Lihat perjalanan")}</Link></div>}
    {!loading && result && result.data.length > 0 && <>
      <HorizontalCarousel key={`${status}-${page}`} label={tr("Pilih perjalanan")}>{result.data.map((trip)=><article key={trip.id} className="min-w-0"><Link to={`/app/trips/${trip.id}/finance`} aria-label={`${trip.trip_type === 'personal' ? tr('Buka keuangan pribadi') : tr('Lihat keuangan')} — ${trip.title}`} className="flex h-full min-w-0 flex-col gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm sm:p-4 transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]">
        <div className="flex flex-wrap gap-2"><Badge>{trip.trip_type==='group'?tr('Kelompok'):tr('Pribadi')}</Badge><TripStatusBadge trip={trip}/>{trip.is_hidden && <Badge>{tr("Disembunyikan")}</Badge>}</div>
        <h2 className="break-words [overflow-wrap:anywhere] text-sm font-medium sm:text-base">{trip.title}</h2><p className="flex min-w-0 items-start gap-1.5 break-words [overflow-wrap:anywhere] text-xs text-[var(--muted)] sm:text-sm"><MapPin size={16} className="mt-0.5 shrink-0"/> {trip.destination||tr('Tujuan belum ditentukan')}</p><p className="flex min-w-0 items-start gap-1.5 break-words [overflow-wrap:anywhere] text-xs text-[var(--muted)] sm:text-sm"><CalendarDays size={16} className="mt-0.5 shrink-0"/> {tripDate(trip.start_date, locale)} – {tripDate(trip.end_date, locale)}</p>
      </Link></article>)}</HorizontalCarousel>
      {(result.meta?.last_page ?? 1)>1 && <nav aria-label={tr("Halaman pilihan perjalanan")} className="flex flex-wrap items-center justify-between gap-3"><Button variant="ghost" disabled={page<=1} onClick={()=>setPage(n=>n-1)}>{tr("Sebelumnya")}</Button><span className="text-xs text-[var(--muted)]">{tr("Halaman") + " "}{result.meta.current_page}{" " + tr("dari") + " "}{result.meta.last_page}</span><Button variant="ghost" disabled={page>=result.meta.last_page} onClick={()=>setPage(n=>n+1)}>{tr("Berikutnya")}</Button></nav>}
    </>}
  </div>;
}
