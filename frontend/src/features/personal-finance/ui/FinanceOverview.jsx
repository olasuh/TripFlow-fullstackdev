import { useLanguage } from '../../../shared/lib/i18n/language';
import { ReceiptText, UsersRound, Wallet } from 'lucide-react';
import { Link } from 'react-router';

const expenseSections = [
  { label: 'Pribadi', linkLabel: 'Keuangan Pribadi', desc: 'Kelola anggaran, pengeluaran, dan sisa anggaran milik akunmu.', icon: Wallet, suffix: 'personal' },
  { label: 'Pengeluaran Bersama', linkLabel: 'Pengeluaran Bersama', desc: 'Catat biaya kelompok, bagi tagihan dan periksa kewajiban anggota.', icon: UsersRound, suffix: 'shared' },
];
const paymentSections = [
  { label: 'Tagihan & Pembayaran', linkLabel: 'Tagihan & Pembayaran', desc: 'Kelola tagihan, konfirmasi, dan riwayat pembayaran.', icon: ReceiptText, suffix: 'bills' },
];

function FinanceLinks({ tripId, label, items }) {
  const { t: tr } = useLanguage();
  return <section aria-label={tr(label)} className="min-w-0 space-y-2">
    <h3 className="text-base font-semibold">{tr(label)}</h3>
    <ul className="grid min-w-0 gap-2 md:grid-cols-2">
      {items.map(({label: title, linkLabel, desc, icon: Icon, suffix}) => <li key={suffix} className="min-w-0">
        <Link to={`/app/trips/${tripId}/finance/${suffix}`} aria-label={`${tr('Buka')} ${tr(linkLabel)}`} className="flex h-full min-h-16 min-w-0 items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] sm:p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-muted)] text-[var(--primary)]"><Icon size={20} aria-hidden="true"/></span>
          <div className="min-w-0 flex-1"><h4 className="font-editorial break-words text-sm font-normal tracking-[-0.025em] sm:text-base">{tr(title)}</h4><p className="mt-1 break-words text-xs leading-relaxed text-[var(--muted)] sm:text-sm">{tr(desc)}</p></div>
        </Link>
      </li>)}
    </ul>
  </section>;
}

/** Group hub only. Personal trips continue to open PersonalBudgetBoard directly. */
export function FinanceOverview({ trip }) {
  const { t: tr } = useLanguage();
  const group = trip.trip_type === 'group';
  return <section aria-label={tr('Ringkasan Keuangan')} className="min-w-0 space-y-4">
    <div><h2 className="text-lg font-semibold">{tr('Ringkasan Keuangan')}</h2><p className="mt-1 text-sm text-[var(--muted)]">{tr('Pilih bagian keuangan yang ingin kamu kelola.')}</p></div>
    <FinanceLinks tripId={trip.id} label={group ? "Pengeluaran" : "Anggaran dan pengeluaran"} items={group ? expenseSections.slice(1) : expenseSections.slice(0,1)}/>
    {group && <FinanceLinks tripId={trip.id} label="Tagihan dan pembayaran" items={paymentSections}/>}
  </section>;
}
