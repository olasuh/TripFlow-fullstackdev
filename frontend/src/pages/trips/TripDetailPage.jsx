import { useLanguage } from "../../shared/lib/i18n/language";
import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, ChevronRight, Clipboard, ClipboardCheck, MapPin, Pencil, RotateCcw, UserPlus, UsersRound } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { TripArchiveActions } from '../../features/trip-archive/ui/TripArchiveActions';
import { endTrip, getInvitationCode, getTrip } from '../../entities/trip/api/trips';
import { tripDate } from '../../entities/trip/model/types';
import { TripStatusBadge } from '../../entities/trip/ui/TripStatusBadge';
import { tripCoverImages } from '../../entities/trip/ui/TripCoverPicker';
import { describeHttpError } from '../../shared/api/client';
import { Badge } from '../../shared/ui/atoms/Badge';
import { Button, buttonStyles } from '../../shared/ui/atoms/Button';
import { Skeleton } from '../../shared/ui/atoms/Skeleton';
import { ConfirmDialog } from '../../shared/ui/organisms/ConfirmDialog';
import { ItineraryBoard } from '../../features/itinerary-manage/ui/ItineraryBoard';
import { FinanceOverview } from '../../features/personal-finance/ui/FinanceOverview';
import { PersonalBudgetBoard } from '../../features/personal-finance/ui/PersonalBudgetBoard';
import { SharedExpensesBoard } from '../../features/shared-expenses/ui/SharedExpensesBoard';
import { PaymentBillsPanel } from '../../features/payments/ui/PaymentBillsPanel';
import { PaymentConfirmationPanel } from '../../features/payments/ui/PaymentConfirmationPanel';
import { TripChat } from "../../features/trip-chat/ui/TripChat";
import { PaymentStatusPanel } from '../../features/payments/ui/PaymentStatusPanel';
export function TripDetailPage() {
  const { t: tr, locale } = useLanguage();
    const { tripId } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    function finishQuickExpense() {
        const { quickExpense, ...rest } = location.state ?? {};
        if (quickExpense) navigate(`${location.pathname}${location.search}${location.hash}`, { replace:true, state:rest });
    }
    const tripKey = /^[1-9]\d*$/.test(tripId ?? '') ? Number(tripId) : null;
    const [trip, setTrip] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [retry, setRetry] = useState(0);
    const [showInvitation, setShowInvitation] = useState(Boolean(location.state?.justCreated));
    const [code, setCode] = useState('');
    const [codeError, setCodeError] = useState('');
    const [copied, setCopied] = useState(false);
    const [confirmEnding, setConfirmEnding] = useState(false);
    const [endMessage, setEndMessage] = useState('');
    useEffect(() => {
        if (!tripKey) {
            setTrip(null);
            setLoading(false);
            setError('Perjalanan tidak ditemukan.');
            return;
        }
        const controller = new AbortController();
        setLoading(true);
        setError('');
        setTrip(null);
        setCode('');
        setCodeError('');
        setEndMessage('');
        getTrip(tripKey, controller.signal).then(setTrip).catch((reason) => {
            if (!controller.signal.aborted) {
                const result = describeHttpError(reason, 'Gagal memuat detail perjalanan.');
                setError(result.status === 404 ? 'Perjalanan tidak ditemukan atau kamu tidak memiliki akses.' : result.message);
            }
        }).finally(() => { if (!controller.signal.aborted)
            setLoading(false); });
        return () => controller.abort();
    }, [tripKey, retry]);
    const canViewCode = trip?.trip_type === 'group' && trip?.is_owner && trip?.status === 'active';
    useEffect(() => {
        if (!canViewCode || !showInvitation || !tripKey)
            return;
        let active = true;
        getInvitationCode(tripKey).then((value) => { if (active)
            setCode(value); })
            .catch(() => { if (active)
            setCodeError('Kode tidak dapat dimuat. Coba lagi.'); });
        return () => { active = false; };
    }, [canViewCode, showInvitation, tripKey]);
    async function copyCode() {
        if (!code)
            return;
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
        }
        catch {
            setCodeError('Tidak dapat menyalin otomatis. Salin kode yang terlihat secara manual.');
        }
    }
    async function confirmEnd() {
        if (!tripKey || !trip?.is_owner || trip.status !== 'active')
            return;
        try {
            const updated = await endTrip(tripKey);
            setTrip({ ...trip, ...updated });
            setShowInvitation(false);
            setCode('');
            setCopied(false);
            setEndMessage('');
        }
        catch (reason) {
            setEndMessage(describeHttpError(reason, 'Gagal mengakhiri perjalanan.').message);
            throw reason;
        }
    }
    const base = `/app/trips/${tripKey}`;
    const suffix = location.pathname.startsWith(`${base}/`) ? location.pathname.slice(base.length + 1).split('/')[0] : '';
    const tab = suffix === 'finance' || suffix === 'members' ? suffix : 'itinerary';

    const memberSyncEnabled =
        tab === 'members' &&
        !loading &&
        !error &&
        trip?.id === tripKey &&
        trip?.trip_type === 'group' &&
        trip?.status === 'active';

    useEffect(() => {
        if (!memberSyncEnabled || !tripKey) return;

        const controller = new AbortController();
        let inFlight = false;

        async function syncMembers() {
            if (
                controller.signal.aborted ||
                inFlight ||
                document.visibilityState === 'hidden'
            ) return;

            inFlight = true;

            try {
                const latest = await getTrip(
                    tripKey,
                    controller.signal
                );

                if (!controller.signal.aborted) {
                    setTrip(current =>
                        current?.id === tripKey ? latest : current
                    );
                }
            } catch (reason) {
                if (controller.signal.aborted) return;

                const result = describeHttpError(
                    reason,
                    'Gagal memperbarui daftar anggota.'
                );

                if ([401, 403, 404].includes(result.status)) {
                    setTrip(null);
                    setError(result.message);
                }

                // Retain the last successful data on temporary
                // network errors and retry at the next trigger.
            } finally {
                inFlight = false;
            }
        }

        const onVisible = () => {
            if (document.visibilityState !== 'hidden') {
                void syncMembers();
            }
        };

        const timer = window.setInterval(
            syncMembers,
            15000
        );

        window.addEventListener('focus', onVisible);
        document.addEventListener('visibilitychange', onVisible);

        return () => {
            controller.abort();
            window.clearInterval(timer);
            window.removeEventListener('focus', onVisible);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, [memberSyncEnabled, tripKey]);
    const links = [
        { suffix: 'itinerary', label: 'Itinerary' },
        { suffix: 'finance', label: 'Keuangan' },
        ...(trip?.trip_type === 'group' ? [{ suffix: 'members', label: 'Anggota' }] : []),
    ];
    if (loading)
        return <div role="status" aria-label={tr("Memuat detail perjalanan")} className="space-y-5"><Skeleton className="h-44 rounded-2xl"/><Skeleton className="h-72 rounded-2xl"/></div>;
    if (error || !trip)
        return <div role="alert" className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-7"><h1 className="text-2xl font-bold">{tr("Detail perjalanan tidak tersedia")}</h1><p className="text-sm text-[var(--muted)]">{tr(error || 'Perjalanan tidak ditemukan.')}</p><div className="flex flex-wrap gap-3"><Link to="/app/trips" className={buttonStyles({ variant: 'ghost' })}>{tr("Kembali")}</Link><Button onClick={() => setRetry((n) => n + 1)}><RotateCcw size={16}/>{" " + tr("Coba lagi")}</Button></div></div>;
    return <div className="min-w-0 space-y-3 sm:space-y-4">
    <Link to="/app/trips" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)]"><ArrowLeft size={16}/>{" " + tr("Kembali ke perjalanan")}</Link>
    <header className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
      {tripCoverImages[trip.cover_preset] && (
        <img
          src={tripCoverImages[trip.cover_preset]}
          alt=""
          className="aspect-[16/9] max-h-80 w-full object-cover"
        />
      )}
      <div className="tf-trip-summary p-3 sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex flex-wrap items-center gap-2"><Badge>{trip.trip_type === 'group' ? tr('Kelompok') : tr('Pribadi')}</Badge><TripStatusBadge trip={trip}/>{trip.is_owner && <Badge>{tr("Pemilik")}</Badge>}</div></div>
        <div className="flex items-start justify-between gap-3"><h1 className="min-w-0 break-words text-[28px] font-bold tracking-tight sm:text-[32px]">{trip.title}</h1>{trip.trip_type === "group" && trip.chat_available === true && <TripChat key={trip.id} trip={trip} onOpenTrip={id => navigate(`/app/trips/${id}`)}/>}</div>
        {trip.is_owner && trip.status === 'active' && <div className="tf-trip-summary-actions flex flex-wrap gap-2">
          <Link to={`${base}/edit`} className={buttonStyles({ variant: 'ghost', size: 'sm' })}><Pencil size={16}/>{" " + tr("Edit informasi")}</Link>
          <Button variant="dangerSoft" size="sm" onClick={() => setConfirmEnding(true)}>{tr("Akhiri perjalanan")}</Button>
        </div>}
        {trip.status === 'ended' && <TripArchiveActions trip={trip} onChanged={action => navigate('/app/trips?status=' + (action === 'hide' ? 'hidden' : 'ended'), {replace: true, state: {archiveNotice: action === 'delete' ? 'Perjalanan berhasil dihapus.' : action === 'hide' ? 'Perjalanan disembunyikan.' : 'Perjalanan ditampilkan kembali.'}})}/>}
        <div className="tf-trip-summary-meta flex min-w-0 flex-wrap gap-x-4 gap-y-1.5 text-sm text-[var(--muted)]"><span className="flex items-center gap-2"><MapPin size={16}/> {trip.destination || tr('Tujuan belum ditentukan')}</span><span className="flex items-center gap-2"><CalendarDays size={16}/> {tripDate(trip.start_date, locale)} – {tripDate(trip.end_date, locale)}</span>{trip.trip_type === 'group' && <span className="flex items-center gap-2"><UsersRound size={16}/> {trip.member_count}{" " + tr("anggota")}</span>}</div>
        {trip.description && <details className="tf-trip-summary-description text-sm text-[var(--muted)]"><summary className="cursor-pointer font-semibold min-h-11 flex items-center">{tr("Tentang perjalanan")}</summary><p className="whitespace-pre-wrap break-words leading-6">{trip.description}</p></details>}
      </div>
    </header>
    {location.state?.justJoined && <p role="status" className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-sm font-semibold">{tr("Berhasil bergabung ke perjalanan sebagai anggota. Kamu bisa melihat informasi dan anggota perjalanan sekarang.")}</p>}
    {endMessage && <p role="alert" className="rounded-xl border border-red-600/30 p-4 text-sm text-red-700 dark:text-red-300">{tr(endMessage)}</p>}
    {trip.status === 'active' && trip.schedule_status === 'completed' && <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-sm">{tr('Jadwal perjalanan telah selesai. Pemilik masih dapat memperbarui data atau mengakhiri perjalanan secara manual.')}</p>}
    {trip.status === 'ended' && <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-sm">{tr("Perjalanan telah berakhir. Informasi perencanaan bersifat hanya-baca. Tagihan yang sudah ada tetap dapat dibayar melalui Keuangan → Tagihan & Pembayaran.")}</p>}
    <ConfirmDialog open={confirmEnding} onClose={() => setConfirmEnding(false)} onConfirm={confirmEnd} title={tr("Akhiri perjalanan ini?")} description={tr("Status akan menjadi Berakhir. Informasi perjalanan, itinerary, dan pencatatan pengeluaran baru menjadi hanya-baca. Perjalanan tetap ada di Riwayat; tagihan lama tetap dapat dibayar. Penerima tetap dapat mengonfirmasi atau menolak pembayaran. Tindakan ini tidak dapat dibatalkan.")} confirmLabel={tr("Ya, akhiri perjalanan")} destructive/>
    {canViewCode && <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]" aria-label={tr("Undangan perjalanan")}>
      <h2 className="m-0">
        <button type="button" aria-expanded={showInvitation} aria-label={showInvitation ? tr("Undang anggota") : tr("Undang anggota") + " / " + tr("Lihat kode undangan")} onClick={() => { if (showInvitation) { setShowInvitation(false); setCode(''); setCodeError(''); setCopied(false); } else { setShowInvitation(true); } }} className="flex min-h-14 w-full min-w-0 items-center gap-3 rounded-2xl px-3 py-3 text-left hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[var(--focus)] sm:px-4">
          <UserPlus size={20} strokeWidth={1.75} className="shrink-0 text-[var(--text)]" aria-hidden="true"/>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold leading-5 sm:text-base">{tr("Undang anggota")}</span>
            <span className="mt-0.5 block text-xs font-normal leading-5 tracking-normal text-[var(--muted)] sm:text-sm">{tr("Bagikan kode undangan")}</span>
          </span>
          <ChevronRight size={18} strokeWidth={1.75} className={`shrink-0 text-[var(--muted)] ${showInvitation ? 'rotate-90' : ''}`} aria-hidden="true"/>
        </button>
      </h2>
      {showInvitation && <div className="space-y-3 px-3 pb-3 sm:px-4 sm:pb-4">
        {code && <div className="flex flex-wrap items-center gap-3"><span aria-label={tr("Kode undangan")} className="rounded-xl bg-[var(--surface-muted)] px-4 py-3 font-mono text-lg font-bold tracking-widest">{code}</span><Button size="sm" variant="ghost" onClick={copyCode}>{copied ? <ClipboardCheck size={16}/> : <Clipboard size={16}/>}{copied ? tr('Tersalin') : tr('Salin kode')}</Button></div>}
        {!code && !codeError && <p role="status" className="text-sm text-[var(--muted)]">{tr("Memuat kode…")}</p>}
        {codeError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{tr(codeError)}</p>}
        <Button variant="ghost" size="sm" onClick={() => { setShowInvitation(false); setCode(''); setCodeError(''); setCopied(false); }}>{tr("Nanti saja")}</Button>
      </div>}
    </section>}
    <nav aria-label={tr("Modul perjalanan")} className="flex min-w-0 max-w-full gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1">
      {links.map(({ suffix: toSuffix, label }) => <Link key={toSuffix} to={toSuffix ? `${base}/${toSuffix}` : base} aria-current={tab === toSuffix ? 'page' : undefined} className={`flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-xl px-2 py-2 text-center text-sm sm:px-4 font-medium focus-visible:outline-2 focus-visible:outline-[var(--focus)] ${tab === toSuffix ? 'bg-[var(--primary)] text-[var(--on-primary)]' : 'text-[var(--muted)] hover:bg-[var(--surface-muted)]'}`}>{tr(label)}</Link>)}
    </nav>
    {tab === 'members' && trip.trip_type === 'group' && <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-lg font-semibold">{tr("Anggota perjalanan")}</h2><p className="mt-1 text-xs text-[var(--muted)]">{trip.member_count}{" " + tr("anggota termasuk pemilik")}</p></div>

      </div>

      <ul className="mt-3 divide-y divide-[var(--border)]">{(trip.members ?? []).map((member) => <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><span className="text-sm font-semibold">{member.name}</span><Badge>{member.is_owner ? tr('Pemilik') : tr('Anggota')}</Badge></li>)}</ul></section>}
    {tab === 'itinerary' && <ItineraryBoard key={trip.id} trip={trip} />}
    {tab === 'finance' && (location.pathname === `${base}/finance/status` && trip.trip_type === 'group' ? <PaymentStatusPanel key={trip.id} trip={trip}/> : (location.pathname === `${base}/finance/incoming` && trip.trip_type === 'group' ? <PaymentConfirmationPanel key={trip.id} trip={trip}/> : (location.pathname === `${base}/finance/bills` && trip.trip_type === 'group' ? <PaymentBillsPanel key={trip.id} trip={trip}/> : ([`${base}/finance`, `${base}/finance/shared`].includes(location.pathname) && trip.trip_type === 'group' ? <SharedExpensesBoard key={trip.id} trip={trip} quickCreate={location.state?.quickExpense === "shared"} onQuickCreateHandled={finishQuickExpense}/> : (trip.trip_type === 'personal' || location.pathname === `${base}/finance/personal` ? <PersonalBudgetBoard key={trip.id} trip={trip} quickCreate={location.state?.quickExpense === "personal"} onQuickCreateHandled={finishQuickExpense}/> : <FinanceOverview trip={trip}/>)))))}
    {tab === 'members' && trip.trip_type !== 'group' && <p role="alert" className="text-sm">{tr("Halaman anggota hanya tersedia untuk perjalanan kelompok.")}</p>}
  </div>;
}
