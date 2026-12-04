import { Link } from 'react-router';
import { useLanguage } from '../../../shared/lib/i18n/language';

const destinations = [
  { key: 'bills', label: 'Bayar tagihan' },
  { key: 'incoming', label: 'Konfirmasi masuk' },
  { key: 'status', label: 'Riwayat & status' },
];

export function PaymentNavigation({ tripId, current }) {
  const { t } = useLanguage();
  return <nav aria-label={t('Navigasi pembayaran')} className="my-2 grid grid-cols-3 gap-1 rounded-xl p-1">
    {destinations.map(({ key, label }) => <Link key={key} to={`/app/trips/${tripId}/finance/${key}`} aria-current={key===current?'page':undefined} className={`flex min-h-11 min-w-0 items-center justify-center break-words rounded-lg px-1 py-2 text-center text-xs font-medium focus-visible:outline-2 focus-visible:outline-[var(--focus)] ${key===current?'bg-[var(--primary)] text-[var(--on-primary)]':'text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]'}`}>{t(label)}</Link>)}
  </nav>;
}
