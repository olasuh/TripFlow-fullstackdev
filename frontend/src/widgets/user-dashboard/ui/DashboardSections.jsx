import { useLanguage } from "../../../shared/lib/i18n/language";
import { CalendarDays, Clock3, Luggage, LockKeyhole, Wallet, ReceiptText } from 'lucide-react';
import { Link } from 'react-router';
import { TripCard } from '../../../entities/trip/ui/TripCard';
import { tripDate } from '../../../entities/trip/model/types';
import { formatIdr } from '../../../entities/personal-finance/model/money';
import { EmptyState } from '../../../shared/ui/molecules/EmptyState';
import { HorizontalCarousel } from '../../../shared/ui/organisms/HorizontalCarousel';

const panel = 'min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5';
const focus = 'rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]';
function SectionTitle({ icon: Icon, title, note, to, linkLabel = 'Lihat semua', compact = false }) {
  const { t: tr, locale } = useLanguage();
  return <div className={`flex flex-wrap items-start justify-between ${compact ? "mb-2 gap-x-2 gap-y-0" : "mb-4 gap-3"}`}><div className="min-w-0"><h2 className={`flex items-center gap-2 tracking-tight ${compact ? "text-sm font-medium sm:text-base" : "text-lg font-bold"}`}><Icon size={compact ? 18 : 20} strokeWidth={compact ? 1.75 : undefined} className="shrink-0" aria-hidden="true"/>{tr(title)}</h2>{note && <p className={`${compact ? "text-xs leading-relaxed sm:text-sm" : "text-sm leading-6"} mt-1 text-[var(--muted)]`}>{tr(note)}</p>}</div>{to && <Link className={`${focus} inline-flex min-h-11 items-center gap-1 px-1 text-sm font-semibold hover:bg-[var(--surface-muted)]`} to={to}>{tr(linkLabel)} </Link>}</div>;
}
function Metric({ label, value, large = false }) {
  const { t: tr, locale } = useLanguage();
  return <div className="min-w-0"><dt className="text-xs font-medium text-[var(--muted)]">{tr(label)}</dt><dd className={`mt-1 break-words [overflow-wrap:anywhere] font-bold tabular-nums ${large ? 'text-2xl' : 'text-base'}`}>{value}</dd></div>;
}
export function TripStatistics({ summary }) {
  const { t: tr, locale } = useLanguage();
  const cards = [
    ['Aktif', 'active', Luggage, '/app/trips?status=active', 'Lihat perjalanan aktif'],
    ['Mendatang', 'upcoming', Clock3, '/app/trips?status=upcoming', 'Lihat perjalanan mendatang'],
    ['Selesai', 'ended', CalendarDays, '/app/trips?status=ended', 'Lihat perjalanan selesai'],
  ];
  return <section aria-label={tr("Statistik perjalanan")} className="grid min-w-0 gap-3 sm:grid-cols-3">{cards.map(([label, field, Icon, to, note]) => <Link key={field} to={to} className={`${panel} ${focus} transition-shadow hover:shadow-md`}><span className="flex items-center justify-between gap-2 text-sm font-semibold text-[var(--muted)]">{tr(label)}<Icon size={21} aria-hidden="true"/></span><span className="mt-3 block text-3xl font-extrabold tabular-nums sm:text-4xl">{summary[field]}</span><span className="mt-2 block text-sm leading-5 text-[var(--muted)]">{tr(note)}</span></Link>)}</section>;
}
export function OngoingTrips({ trips, count }) {
  const { t: tr } = useLanguage();
  return <section aria-labelledby="ongoing-heading" className="min-w-0">
    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0">
      <h2 id="ongoing-heading" className="flex items-center gap-2 text-sm font-medium sm:text-base"><Luggage size={18} strokeWidth={1.75} className="shrink-0" aria-hidden="true"/>{tr("Perjalanan aktif")}{typeof count === 'number' && <span className="rounded-md bg-[var(--surface-muted)] px-2 py-0.5 text-xs tabular-nums">{count}</span>}</h2>
      <Link to="/app/trips" className={`${focus} inline-flex min-h-11 items-center gap-1 px-1 text-sm font-semibold hover:bg-[var(--surface-muted)]`}>{tr("Lihat semua")}</Link>
    </div>
    {!Array.isArray(trips) ? <p role="alert" className="text-sm text-[var(--muted)]">{tr("Data perjalanan aktif belum tersedia.")}</p> : trips.length ? <HorizontalCarousel label={tr("Perjalanan aktif")}>{trips.map(trip => <TripCard key={trip.id} trip={trip} compact/>)}</HorizontalCarousel> : <p className={`${panel} text-sm text-[var(--muted)]`}>{tr("Belum ada perjalanan aktif.")}</p>}
  </section>;
}
export function UpcomingTrips({ trips }) {
  const { t: tr, locale } = useLanguage();
  return <section className="min-w-0"><SectionTitle icon={Luggage} title={tr("Perjalanan mendatang")} note={tr("Perjalanan yang dimulai setelah hari ini (WIB).")} to="/app/trips?status=upcoming" compact/>{trips.length ? <HorizontalCarousel label={tr("Perjalanan mendatang")}>{trips.map(t => <TripCard key={t.id} trip={t} upcoming compact/>)}</HorizontalCarousel> : <EmptyState compact title={tr("Belum ada perjalanan mendatang")} description={tr("Buat perjalanan baru atau gabung menggunakan kode undangan.")}/>}</section>;
}
export function UpcomingActivities({ items }) {
  const { t: tr, locale } = useLanguage();
  return <section className={panel}><SectionTitle icon={CalendarDays} title={tr("Itinerary terdekat")} note={tr("Maksimal lima kegiatan berikutnya yang belum selesai (WIB).")}/>{items.length ? <ul className="divide-y divide-[var(--border)]">{items.map(item => <li key={item.id} className="py-3 first:pt-0 last:pb-0"><Link to={`/app/trips/${item.trip_id}/itinerary`} className={`${focus} flex min-w-0 items-start gap-3 hover:underline`}><span className="shrink-0 rounded-xl bg-[var(--surface-muted)] p-3"><Clock3 size={18} aria-hidden="true"/></span><div className="min-w-0"><p className="break-words font-semibold">{item.title}</p><p className="mt-1 break-words text-sm text-[var(--muted)]">{item.trip_title}</p><p className="mt-1 text-xs text-[var(--muted)]">{tripDate(item.activity_date, locale)} · {item.start_time.slice(0,5)} WIB</p></div></Link></li>)}</ul> : <p className="rounded-xl bg-[var(--surface-muted)] p-4 text-sm text-[var(--muted)]">{tr("Belum ada kegiatan mendatang yang belum selesai.")}</p>}</section>;
}
export function PersonalBudgetSummary({ budget }) {
  const { t: tr, locale } = useLanguage();
  const configured = budget.configured_count > 0;
  const limit = configured ? BigInt(budget.budget_idr) : 0n;
  const spent = BigInt(budget.budgeted_spent_idr);
  const over = configured && spent > limit;
  const ratio = limit > 0n ? Number((spent * 100n / limit) > 100n ? 100n : spent * 100n / limit) : (over ? 100 : 0);
  return <section className={panel}><SectionTitle icon={Wallet} title={tr("Anggaran pribadi")} note={tr("Hanya milikmu · perjalanan belum diakhiri")} to="/app/finance" linkLabel={tr("Kelola")}/><p className="mb-4 flex items-center gap-2 text-xs text-[var(--muted)]"><LockKeyhole size={14} aria-hidden="true"/>{" " + tr("Privat — tidak dibagikan kepada anggota lain")}</p><dl className="space-y-4"><Metric label={tr("Pengeluaran pribadi seluruh perjalanan belum diakhiri")} value={formatIdr(budget.total_spent_idr)} large/>{configured ? <><div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><Metric label={tr("Anggaran yang ditetapkan")} value={formatIdr(budget.budget_idr)}/><Metric label={tr("Sisa anggaran teralokasi")} value={formatIdr(budget.remaining_idr)}/></div><Metric label={tr("Pengeluaran pada perjalanan beranggaran")} value={formatIdr(budget.budgeted_spent_idr)}/>{limit > 0n && <div role="progressbar" aria-label={tr("Pemakaian anggaran teralokasi")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={ratio} className="h-2 overflow-hidden rounded-full bg-[var(--surface-muted)]"><div style={{width:`${ratio}%`}} className="h-full rounded-full bg-[var(--primary)]"/></div>}{over && <p className="text-sm font-semibold">{tr("Total pengeluaran beranggaran melebihi anggaran.")}</p>}</> : <p className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm text-[var(--muted)]">{tr("Anggaran belum diatur.")}</p>}</dl><p className="mt-4 text-sm leading-5 text-[var(--muted)]">{budget.configured_count}{" " + tr("perjalanan dengan anggaran ·") + " "}{budget.unconfigured_count}{" " + tr("belum mengatur anggaran. Sisa dihitung hanya untuk perjalanan yang memiliki anggaran.")}</p></section>;
}
export function PaymentSummary({ payments }) {
  const { t: tr } = useLanguage();
  const metrics = [
    { category: 'outgoing', label: 'Kewajiban belum terkonfirmasi', value: payments.outgoing_idr, count: payments.pending_outgoing, note: 'pengajuan menunggu konfirmasi' },
    { category: 'incoming', label: 'Tagihan masuk belum terkonfirmasi', value: payments.incoming_idr, count: payments.pending_incoming, note: 'pengajuan perlu ditinjau' },
  ];
  return <section aria-labelledby="dashboard-payment-heading" className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-5">
    <h2 id="dashboard-payment-heading" className="flex items-center gap-2 text-sm font-medium tracking-tight sm:text-base"><ReceiptText size={18} strokeWidth={1.75} className="shrink-0" aria-hidden="true"/>{tr("Tagihan & pembayaran saya")}</h2>
    <p className="mt-1 text-xs leading-relaxed text-[var(--muted)] sm:text-sm">{tr("Seluruh perjalanan · hanya pembayaran yang melibatkanmu.")}</p>
    <div data-layout="fixed-grid" className="mt-2 grid min-w-0 grid-cols-2 gap-2 sm:mt-3 sm:gap-3">
      {metrics.map(({ category, label, value, count, note }) => <Link key={category} to={`/app/finance/details/${category}`} aria-label={tr(label)} className={`${focus} min-w-0 rounded-xl bg-[var(--surface-muted)] p-2.5 transition-shadow hover:shadow-md sm:p-4`}>
        <p className="break-words text-xs font-medium leading-snug text-[var(--muted)] sm:text-sm">{tr(label)}</p>
        <p className="mt-1 min-w-0 break-words [overflow-wrap:anywhere] text-base leading-tight font-semibold tabular-nums sm:text-xl">{formatIdr(value)}</p>
        <p className="mt-1 break-words text-xs leading-snug text-[var(--muted)]">{count}{" " + tr(note)}</p>
      </Link>)}
    </div>
    <p className="mt-2 text-xs leading-relaxed text-[var(--muted)] sm:mt-3">{tr("Pembayaran menunggu dan ditolak masih termasuk kewajiban. Nominal masuk dan keluar tidak saling dikurangi.")}</p>
  </section>;
}
export function RecentExpenses({ items }) {
  const { t: tr, locale } = useLanguage();
  return <section className={panel}><SectionTitle icon={ReceiptText} title={tr("Aktivitas pribadi terbaru")} note={tr("Catatan pengeluaran pribadi yang terakhir dibuat, bukan log seluruh aktivitas.")}/>{items.length ? <ul className="divide-y divide-[var(--border)]">{items.map(item => <li key={item.id} className="py-3 first:pt-0 last:pb-0"><Link to={`/app/trips/${item.trip_id}/finance/personal`} className={`${focus} flex flex-wrap items-start justify-between gap-2 hover:underline`}><div className="min-w-0 flex-1 basis-36"><p className="break-words text-sm font-semibold">{item.description}</p><p className="mt-1 break-words text-xs text-[var(--muted)]">{item.trip_title} · {tripDate(item.expense_date, locale)}</p></div><span className="max-w-full break-words [overflow-wrap:anywhere] text-sm font-semibold tabular-nums">{formatIdr(item.amount_idr)}</span></Link></li>)}</ul> : <p className="text-sm text-[var(--muted)]">{tr("Belum ada pengeluaran pribadi yang dicatat.")}</p>}</section>;
}
export function RecentTrips({ trips }) {
  const { t: tr, locale } = useLanguage();
  return <section><SectionTitle icon={Luggage} title={tr("Perjalanan terbaru")} note={tr("Perjalanan yang dapat kamu akses, termasuk riwayat.")} to="/app/trips"/>{trips.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{trips.map(t => <TripCard key={t.id} trip={t}/>)}</div> : <EmptyState title={tr("Belum ada perjalanan")} description={tr("Buat perjalanan pertamamu untuk mulai menyusun rencana.")}/>}</section>;
}
