import { useLanguage } from "../../shared/lib/i18n/language";
import { useEffect, useState } from 'react';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { getTrip } from '../../entities/trip/api/trips';
import { EditTripForm } from '../../features/trip-edit/ui/EditTripForm';
import { describeHttpError } from '../../shared/api/client';
import { Button, buttonStyles } from '../../shared/ui/atoms/Button';
import { Skeleton } from '../../shared/ui/atoms/Skeleton';
export function TripEditPage() {
  const { t: tr } = useLanguage();
    const { tripId } = useParams();
    const id = /^[1-9]\d*$/.test(tripId ?? '') ? Number(tripId) : null;
    const [trip, setTrip] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [retry, setRetry] = useState(0);
    useEffect(() => {
        if (!id) {
            setLoading(false);
            setError('Perjalanan tidak ditemukan.');
            return;
        }
        const controller = new AbortController();
        setLoading(true);
        setError('');
        setTrip(null);
        getTrip(id, controller.signal).then(setTrip).catch(reason => {
            if (!controller.signal.aborted) {
                const failure = describeHttpError(reason, 'Tidak dapat memuat perjalanan.');
                setError(failure.status === 404 ? 'Perjalanan tidak ditemukan atau kamu tidak memiliki akses.' : failure.message);
            }
        }).finally(() => { if (!controller.signal.aborted)
            setLoading(false); });
        return () => controller.abort();
    }, [id, retry]);
    if (loading)
        return <div role="status" aria-label={tr("Memuat formulir edit perjalanan")}><Skeleton className="h-96 rounded-2xl"/></div>;
    if (error || !trip)
        return <section role="alert" className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6"><h1 className="text-xl font-bold">{tr("Tidak dapat membuka edit perjalanan")}</h1><p>{tr(error)}</p><div className="flex gap-3"><Link to="/app/trips" className={buttonStyles({ variant: 'ghost' })}>{tr("Kembali")}</Link><Button onClick={() => setRetry(i => i + 1)}><RotateCcw size={16}/>{" " + tr("Coba lagi")}</Button></div></section>;
    if (!trip.is_owner || trip.status !== 'active')
        return <section role="alert" className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6"><h1 className="text-xl font-bold">{tr("Tidak dapat mengubah perjalanan")}</h1><p className="text-sm text-[var(--muted)]">{tr("Hanya pemilik perjalanan yang masih aktif dapat memperbarui informasinya.")}</p><Link to={`/app/trips/${trip.id}`} className={buttonStyles({ variant: 'ghost' })}>{tr("Kembali ke detail")}</Link></section>;
    return <div className="mx-auto max-w-3xl space-y-4 sm:space-y-5">
    <Link to={`/app/trips/${trip.id}`} className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)]"><ArrowLeft size={16}/>{" " + tr("Kembali ke detail")}</Link>
    <header><p className="text-xs font-medium uppercase tracking-widest text-[var(--muted)]">{tr("KELOLA PERJALANAN")}</p><h1 className="mt-2 text-[26px] font-semibold tracking-tight sm:text-3xl">{tr("Edit informasi perjalanan")}</h1><p className="mt-2 text-sm text-[var(--muted)]">{tr("Hanya pemilik dapat mengubah perjalanan aktif.")}</p></header>
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm sm:p-6"><EditTripForm key={trip.id} trip={trip}/></section>
  </div>;
}
