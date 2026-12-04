import { useLanguage } from "../../shared/lib/i18n/language";
import { useEffect, useState } from 'react';
import { ArrowRight, Luggage, Plus, RotateCcw } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { getTrips } from '../../entities/trip/api/trips';
import { TripCard } from '../../entities/trip/ui/TripCard';
import { TripArchiveActions, canManageTripArchive } from '../../features/trip-archive/ui/TripArchiveActions';
import { describeHttpError } from '../../shared/api/client';
import { Button, buttonStyles } from '../../shared/ui/atoms/Button';
import { Skeleton } from '../../shared/ui/atoms/Skeleton';
import { EmptyState } from '../../shared/ui/molecules/EmptyState';
import { PageIntroduction } from '../../widgets/page-introduction/ui/PageIntroduction';
import { QuickActions } from '../../widgets/quick-actions/ui/QuickActions';
import { HorizontalCarousel } from '../../shared/ui/organisms/HorizontalCarousel';
const labels = { active: 'Aktif', upcoming: 'Mendatang', ended: 'Selesai', hidden: 'Disembunyikan' };
export function TripListPage() {
  const { t: tr } = useLanguage();
    const [search, setSearch] = useSearchParams();
    const location = useLocation();
    const [notice, setNotice] = useState(location.state?.archiveNotice || '');
    const mode = ['active', 'upcoming', 'ended', 'hidden'].includes(search.get('status') || '')
        ? search.get('status') : 'active';
    const page = Math.max(1, Number(search.get('page')) || 1);
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [retry, setRetry] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError('');
        setResult(null);
        getTrips(mode === 'hidden' ? { status: 'ended', upcoming: false, page, visibility: 'hidden' } : { schedule_status: mode === 'ended' ? 'completed' : mode, page }, controller.signal)
            .then((data) => { if (!controller.signal.aborted) setResult(data); })
            .catch((reason) => { if (!controller.signal.aborted)
            setError(describeHttpError(reason, 'Gagal memuat perjalanan.').message); })
            .finally(() => { if (!controller.signal.aborted)
            setLoading(false); });
        return () => controller.abort();
    }, [mode, page, retry]);
    const setFilter = (filter) => { setNotice(''); setSearch({ status: filter }); };
    const archiveChanged = action => {
        setNotice(action === 'delete' ? 'Perjalanan berhasil dihapus.' : action === 'hide' ? 'Perjalanan disembunyikan.' : 'Perjalanan ditampilkan kembali.');
        setSearch({ status: mode });
        setRetry(n => n + 1);
    };
    const setPage = (next) => setSearch({ status: mode, page: String(next) });
    return <div className="min-w-0 space-y-5 sm:space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-3 py-1 sm:py-2">
      <PageIntroduction description="Rencanakan dan kelola perjalananmu."/>
      <QuickActions page="trips"/>
    </div>
    <div role="group" aria-label={tr("Filter perjalanan")} className="tf-trip-status-filter">
      {['active', 'upcoming', 'ended', 'hidden'].map((filter) => <button key={filter} type="button" aria-pressed={mode === filter} onClick={() => setFilter(filter)} className={`tf-trip-status-option min-h-11 shrink-0 whitespace-nowrap rounded-xl px-3 sm:px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-[var(--focus)] ${mode === filter ? 'bg-[var(--primary)] text-[var(--on-primary)]' : 'text-[var(--muted)] hover:bg-[var(--surface-muted)]'}`}>{tr(labels[filter])}</button>)}
    </div>
    {notice && <p role="status" className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-sm">{tr(notice)}</p>}
    {loading && <div role="status" aria-label={tr("Memuat perjalanan")} className="flex min-w-0 gap-2 overflow-hidden sm:gap-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-36 w-[min(78%,15rem)] shrink-0 rounded-2xl sm:w-64"/>)}</div>}
    {!loading && error && <div role="alert" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-7"><p className="mb-4 text-sm">{tr(error)}</p><Button variant="outline" onClick={() => setRetry((n) => n + 1)}><RotateCcw size={16}/>{" " + tr("Coba lagi")}</Button></div>}
    {!loading && !error && result?.data.length === 0 && <EmptyState compact title={mode === 'hidden' ? tr('Tidak ada perjalanan disembunyikan') : mode === 'ended' ? tr('Belum ada perjalanan selesai') : tr('Belum ada perjalanan di kategori ini')} description={mode === 'hidden' ? tr('Perjalanan kelompok yang kamu sembunyikan akan tampil di sini.') : tr('Buat perjalanan baru untuk memulai, atau bergabung ke perjalanan kelompok menggunakan kode undangan.')} icon={<Luggage size={25}/>} action={<Link to="/app/trips/new" className={buttonStyles()}><Plus size={16}/>{" " + tr("Buat perjalanan") + " "}<ArrowRight size={15}/></Link>}/>}
    {!loading && !error && result && result.data.length > 0 && <>
      <HorizontalCarousel key={`${mode}-${page}`} label={tr(labels[mode])}>{result.data.map((trip) => <TripCard key={trip.id} compact trip={trip} actions={canManageTripArchive(trip) ? <TripArchiveActions trip={{...trip, is_hidden: mode === 'hidden' || trip.is_hidden}} onChanged={archiveChanged}/> : null}/>)}</HorizontalCarousel>
      {result.meta.last_page > 1 && <nav aria-label={tr("Halaman perjalanan")} className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
        <Button variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>{tr("Sebelumnya")}</Button><span className="text-xs text-[var(--muted)]">{tr("Halaman") + " "}{result.meta.current_page}{" " + tr("dari") + " "}{result.meta.last_page}</span><Button variant="ghost" disabled={page >= result.meta.last_page} onClick={() => setPage(page + 1)}>{tr("Berikutnya")}</Button>
      </nav>}
    </>}
  </div>;
}
