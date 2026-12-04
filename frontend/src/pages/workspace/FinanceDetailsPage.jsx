import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, ReceiptText } from 'lucide-react';
import { useAuth } from '../../entities/session/model/AuthProvider';
import { getFinanceDetails } from '../../entities/dashboard/api/dashboard';
import { formatIdr } from '../../entities/personal-finance/model/money';
import { tripDate } from '../../entities/trip/model/types';
import { useLanguage } from '../../shared/lib/i18n/language';
import { Button } from '../../shared/ui/atoms/Button';
import { Skeleton } from '../../shared/ui/atoms/Skeleton';

const categories = {
  outgoing: ['Tagihan yang harus dibayar', 'bills'],
  incoming: ['Tagihan yang akan diterima', 'status'],
  personal: ['Pengeluaran pribadi', 'personal'],
  shared: ['Bagian biaya bersama saya', 'shared'],
  'pending-outgoing': ['Pembayaran saya', 'status'],
  'pending-incoming': ['Perlu saya konfirmasi', 'incoming'],
};
const statuses = { unpaid: 'Belum dibayar', rejected: 'Ditolak', pending_confirmation: 'Menunggu konfirmasi' };
const amount = value => typeof value === 'string' && /^\d+$/.test(value);
const valid = (data, category, page) => data?.category === category && amount(data.total_idr)
  && Array.isArray(data.records) && data.records.every(row => row && Number.isSafeInteger(Number(row.id)) && Number(row.id)>0
    && Number.isSafeInteger(Number(row.trip_id)) && Number(row.trip_id)>0 && amount(row.amount_idr)
    && typeof row.trip_title === 'string' && typeof row.description === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.expense_date)
    && (['personal','shared'].includes(category) || Object.hasOwn(statuses,row.status)))
  && data.pagination?.current_page === page && Number.isSafeInteger(data.pagination.last_page) && data.pagination.last_page >= 1
  && Number.isSafeInteger(data.pagination.total) && data.pagination.total >= 0;

const card = 'block min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]';
function BackLink() {
  const { t } = useLanguage();
  return <Link to="/app/finance" className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--focus)]"><ArrowLeft size={17} aria-hidden="true"/>{t('Kembali ke keuangan')}</Link>;
}
function Details({ category }) {
  const { t, locale } = useLanguage();
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [state,setState] = useState(null);
  const key = `${page}:${retry}`;
  const current = state?.key === key ? state : null;
  const data = current?.data;
  const [title, suffix] = categories[category];
  useEffect(() => {
    const controller = new AbortController();
    getFinanceDetails(category,page,controller.signal).then(result => {
      if (!controller.signal.aborted) setState(valid(result,category,page) ? {key,data:result} : {key,error:true});
    }).catch(() => { if (!controller.signal.aborted) setState({key,error:true}); });
    return () => controller.abort();
  }, [category,page,retry,key]);
  return <section className="min-w-0 space-y-4" aria-labelledby="finance-detail-heading">
    <BackLink/>
    <header><h1 id="finance-detail-heading" className="flex items-center gap-2 text-2xl font-semibold tracking-tight"><ReceiptText size={22} className="shrink-0" aria-hidden="true"/>{t(title)}</h1><p className="mt-2 text-sm text-[var(--muted)]">{t('Seluruh perjalanan yang masih dapat diakses, termasuk perjalanan selesai dan disembunyikan.')}</p></header>
    {!current && <div role="status" aria-label={t('Memuat rincian keuangan')} className="space-y-3"><Skeleton className="h-24 rounded-2xl"/><Skeleton className="h-28 rounded-2xl"/></div>}
    {current?.error && <div role="alert" className="space-y-3 rounded-2xl bg-[var(--surface)] p-4"><p>{t('Rincian keuangan belum dapat dimuat.')}</p><Button variant="outline" onClick={()=>setRetry(n=>n+1)}>{t('Coba lagi')}</Button></div>}
    {data && <>
      <div className="rounded-2xl bg-[var(--surface-muted)] p-4"><p className="text-sm text-[var(--muted)]">{t('Total')}</p><p className="mt-1 break-all text-2xl font-semibold tabular-nums">{formatIdr(data.total_idr)}</p><p className="mt-1 text-xs text-[var(--muted)]">{data.pagination.total} {t('catatan')}</p></div>
      {data.records.length===0 && <p className="rounded-2xl bg-[var(--surface)] p-4 text-sm">{t('Tidak ada rincian pada kategori ini.')}</p>}
      <ul className="grid min-w-0 gap-3 sm:grid-cols-2">{data.records.map(row=><li key={row.id} className="min-w-0"><Link to={`/app/trips/${row.trip_id}/finance/${category==='incoming' && row.status==='pending_confirmation'?'incoming':suffix}`} className={card} aria-label={`${row.description} — ${row.trip_title}`}>
        <p className="break-words text-xs text-[var(--muted)]">{row.trip_title} · {tripDate(row.expense_date,locale)}</p><h2 className="mt-1 break-words text-base font-medium">{row.description}</h2><p className="mt-2 break-all text-lg font-semibold tabular-nums">{formatIdr(row.amount_idr)}</p>{row.status && <p className="mt-1 text-xs text-[var(--muted)]">{t(statuses[row.status])}</p>}
      </Link></li>)}</ul>
      {(data.pagination.last_page>1 || page>1) && <nav aria-label={t('Halaman rincian keuangan')} className="flex items-center justify-between gap-2"><Button variant="ghost" disabled={page<=1} onClick={()=>setPage(n=>n-1)}>{t('Sebelumnya')}</Button><span className="text-xs">{t('Halaman')} {page}/{data.pagination.last_page}</span><Button variant="ghost" disabled={page>=data.pagination.last_page} onClick={()=>setPage(n=>n+1)}>{t('Berikutnya')}</Button></nav>}
    </>}
  </section>;
}
export function FinanceDetailsPage() {
  const { category } = useParams();
  const { t } = useLanguage();
  const { user } = useAuth();
  if (!user?.id || user.role !== 'user') return null;
  return Object.hasOwn(categories,category) ? <Details key={`${user.id}:${category}`} category={category}/> : <div role="alert"><BackLink/><p>{t('Kategori rincian tidak tersedia.')}</p></div>;
}
