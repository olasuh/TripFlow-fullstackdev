import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Clock3, ReceiptText, Wallet, UsersRound } from 'lucide-react';
import { getDashboard } from '../../../entities/dashboard/api/dashboard';
import { formatIdr } from '../../../entities/personal-finance/model/money';
import { useLanguage } from '../../../shared/lib/i18n/language';
import { Button } from '../../../shared/ui/atoms/Button';
import { Skeleton } from '../../../shared/ui/atoms/Skeleton';

const amount = value => typeof value === 'string' && /^\d+$/.test(value);
function valid(data) {
  const f = data?.finance_summary, p = data?.payments;
  return [f?.personal_expenses_idr, f?.shared_share_idr, p?.outgoing_idr, p?.incoming_idr].every(amount)
    && [p?.pending_outgoing, p?.pending_incoming].every(n => Number.isSafeInteger(n) && n >= 0);
}

export function GlobalFinanceSummary() {
  const { t } = useLanguage();
  const [state, setState] = useState({kind:'loading'});
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState({kind:'loading'});
    getDashboard(controller.signal).then(data => {
      if (!controller.signal.aborted) setState(valid(data) ? {kind:'ready',data} : {kind:'error'});
    }).catch(() => { if (!controller.signal.aborted) setState({kind:'error'}); });
    return () => controller.abort();
  }, [retry]);
  const f = state.data?.finance_summary, p = state.data?.payments;
  const cards = state.kind === 'ready' ? [
    ['Tagihan yang harus dibayar',p.outgoing_idr,ReceiptText,'outgoing'],
    ['Tagihan yang akan diterima',p.incoming_idr,ReceiptText,'incoming'],
    ['Pengeluaran pribadi',f.personal_expenses_idr,Wallet,'personal'],
    ['Bagian biaya bersama saya',f.shared_share_idr,UsersRound,'shared'],
  ] : [];
  return <section aria-labelledby="global-finance-heading" className="min-w-0 space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:space-y-3 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="global-finance-heading" className="flex items-center gap-2 text-sm font-medium sm:text-base"><ReceiptText size={18} strokeWidth={1.75} aria-hidden="true"/>{t('Ringkasan keuangan saya')}</h2></div>
    <p className="text-xs leading-relaxed text-[var(--muted)]">{t('Seluruh perjalanan yang masih dapat diakses, termasuk perjalanan selesai dan disembunyikan.')}</p>
    {state.kind==='loading' && <div role="status" aria-label={t('Memuat ringkasan keuangan')} className="grid min-w-0 grid-cols-2 gap-2 xl:grid-cols-4">{[1,2,3,4].map(i=><Skeleton key={i} className="h-20 rounded-xl sm:h-24"/>)}</div>}
    {state.kind==='error' && <div role="alert" className="rounded-xl border border-[var(--border)] p-3 text-sm"><p>{t('Ringkasan keuangan belum dapat dimuat.')}</p><Button className="mt-2" variant="outline" onClick={()=>{setState({kind:'loading'});setRetry(n=>n+1);}}>{t('Coba lagi')}</Button></div>}
    {state.kind==='ready' && <><div data-layout="fixed-grid" className="grid min-w-0 grid-cols-2 gap-2 xl:grid-cols-4">{cards.map(([label,value,Icon,category],index)=><Link key={category} to={`/app/finance/details/${category}`} aria-label={t(label)} className={`min-w-0 space-y-1 rounded-xl border border-[var(--border)] p-2.5 transition-shadow sm:space-y-1.5 sm:p-3 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] ${index<2?'bg-[var(--surface-muted)]':'bg-[var(--surface)]'}`}><Icon size={16} strokeWidth={1.75} className="text-[var(--primary)]" aria-hidden="true"/><h3 className="text-xs leading-snug text-[var(--muted)]">{t(label)}</h3><p className="min-w-0 break-words [overflow-wrap:anywhere] text-base font-semibold tabular-nums sm:text-xl">{formatIdr(value)}</p></Link>)}</div>
      <div className="rounded-xl border border-[var(--border)] p-2.5 sm:p-3"><h3 className="flex items-center gap-2 text-sm font-semibold"><Clock3 size={16} aria-hidden="true"/>{t('Menunggu konfirmasi')}</h3><div className="mt-2 grid grid-cols-2 gap-2 text-sm">{[['Pembayaran saya',p.pending_outgoing,'pending-outgoing'],['Perlu saya konfirmasi',p.pending_incoming,'pending-incoming']].map(([label,count,category])=><Link key={category} to={`/app/finance/details/${category}`} aria-label={t(label)} className="min-w-0 rounded-lg p-2 hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--focus)]"><p className="text-xs text-[var(--muted)]">{t(label)}</p><p className="font-semibold tabular-nums">{count}</p></Link>)}</div></div>
      <p className="text-xs leading-relaxed text-[var(--muted)]">{t('Bagian biaya bersama adalah alokasi milikmu, bukan total biaya kelompok. Tagihan belum terkonfirmasi ditampilkan terpisah.')}</p></>}
  </section>;
}
