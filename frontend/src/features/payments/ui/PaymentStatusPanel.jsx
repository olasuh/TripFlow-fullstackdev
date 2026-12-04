import { PaymentNavigation } from './PaymentNavigation';
import { useLanguage } from "../../../shared/lib/i18n/language";
import { useEffect, useState } from 'react';
import { ArrowLeft, FileDown, RefreshCw } from 'lucide-react';
import { Link } from 'react-router';
import { listPaymentStatuses, getPaymentStatusDetail } from '../../../entities/payment/api/paymentStatuses';
import { downloadPaymentProof } from '../../../entities/payment/api/payments';
import { formatIdr } from '../../../entities/personal-finance/model/money';
import { describeHttpError } from '../../../shared/api/client';
import { PaymentForm } from './PaymentBillsPanel';

const button = 'inline-flex min-h-11 min-w-0 max-w-full flex-wrap items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[var(--focus)] disabled:opacity-50 hover:bg-[var(--surface-muted)]';
const action = 'coastal-press inline-flex min-h-11 min-w-0 max-w-full flex-wrap items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[var(--focus)] disabled:opacity-50 hover:bg-[var(--focus)] bg-[var(--primary)] text-[var(--on-primary)]';
const statusName = { unpaid: 'Belum Dibayar', pending_confirmation: 'Menunggu Konfirmasi', confirmed: 'Terkonfirmasi', rejected: 'Ditolak' };
const methodName = { bank_transfer: 'Transfer Bank', e_wallet: 'E-Wallet', cash: 'Tunai', other: 'Lainnya' };
const filters = [
  { value: 'all', label: 'Semua status' },
  { value: 'unpaid', label: 'Belum Dibayar' },
  { value: 'pending_confirmation', label: 'Menunggu Konfirmasi' },
  { value: 'confirmed', label: 'Terkonfirmasi' },
  { value: 'rejected', label: 'Ditolak' },
];

function StatusTag({ status }) {
  const { t: tr } = useLanguage();
  const tone = status === 'confirmed' ? 'border-[var(--success-ink)] bg-[var(--success-surface)] text-[var(--success-ink)]' : status === 'pending_confirmation' ? 'border-[var(--warning-ink)] bg-[var(--warning-surface)] text-[var(--warning-ink)]' : status === 'rejected' ? 'border-[var(--danger-ink)] bg-[var(--danger-surface)] text-[var(--danger-ink)]' : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]';
  return <span className={`inline-flex max-w-full break-words rounded-full border px-3 py-1 text-xs font-medium ${tone}`}>
    {tr(statusName[status] || 'Status tidak diketahui')}
  </span>;
}

/** Step 20: one simple status screen; only the involved parties can inspect attempts. */
export function PaymentStatusPanel({ trip }) {
  const { t: tr } = useLanguage();
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detailId, setDetailId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [downloadId, setDownloadId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setResult(null);
    listPaymentStatuses(trip.id, status, page, controller.signal)
      .then(value => { if (!controller.signal.aborted) setResult(value); })
      .catch(reason => { if (!controller.signal.aborted) setError(describeHttpError(reason, 'Gagal memuat status pembayaran.').message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [trip.id, status, page, reload]);

  useEffect(() => {
    if (detailId === null) { setDetail(null); return; }
    const controller = new AbortController();
    setDetail(null); setDetailError(''); setDetailLoading(true);
    getPaymentStatusDetail(trip.id, detailId, controller.signal)
      .then(value => { if (!controller.signal.aborted) setDetail(value); })
      .catch(reason => { if (!controller.signal.aborted) setDetailError(describeHttpError(reason, 'Riwayat tidak dapat dimuat.').message); })
      .finally(() => { if (!controller.signal.aborted) setDetailLoading(false); });
    return () => controller.abort();
  }, [trip.id, detailId, reload]);

  async function saveProof(attempt) {
    setDownloadId(attempt.id); setDetailError('');
    try {
      const blob = await downloadPaymentProof(trip.id, attempt.id);
      const extension = blob.type === 'application/pdf' ? 'pdf' : blob.type === 'image/png' ? 'png' : 'jpg';
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `bukti-pembayaran-${attempt.attempt_no}.${extension}`;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (reason) {
      setDetailError(describeHttpError(reason, 'Bukti pembayaran tidak dapat diunduh.').message);
    } finally { setDownloadId(null); }
  }

  const records = result?.payments ?? [];
  const summary = result?.summary;
  return <section aria-label={tr("Status dan Riwayat Pembayaran")} className="min-w-0 space-y-4">
    <Link to={`/app/trips/${trip.id}/finance`} className="inline-flex items-center gap-2 text-sm font-semibold hover:underline"><ArrowLeft size={16}/>{" " + tr("Ringkasan Keuangan")}</Link>
    <PaymentNavigation tripId={trip.id} current="status"/>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-semibold">{tr("Status Pembayaran")}</h2><p className="mt-1 text-sm text-[var(--muted)]">{tr("Pantau tagihan kelompok. Pembayaran baru lunas setelah dikonfirmasi penerima.")}</p></div>
      {(error || detailError) && <button type="button" className={button} onClick={() => setReload(x => x + 1)} disabled={loading}><RefreshCw size={16}/>{" " + tr("Coba lagi")}</button>}
    </div>
    {notice && <p role="status" className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-sm">{tr(notice)}</p>}
    {summary && <div aria-label={tr("Ringkasan pembayaran")} className="grid min-w-0 grid-cols-2 gap-2 max-[359px]:grid-cols-1 xl:grid-cols-4">
      <div className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 sm:p-4"><p className="text-xs text-[var(--muted)]">{tr("Belum terkonfirmasi")}</p><p className="mt-2 break-all text-lg font-semibold tabular-nums">{formatIdr(summary.outstanding_total_idr)}</p></div>
      <div className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4"><p className="text-xs text-[var(--muted)]">{tr("Sudah terkonfirmasi")}</p><p className="mt-2 break-all text-lg font-semibold tabular-nums">{formatIdr(summary.confirmed_total_idr)}</p></div>
      <div className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4"><p className="text-xs text-[var(--muted)]">{tr("Menunggu pemeriksaan")}</p><p className="mt-2 break-words text-lg font-semibold tabular-nums">{summary.pending_confirmation}{" " + tr("tagihan")}</p></div>
      <div className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4"><p className="text-xs text-[var(--muted)]">{tr("Ditolak")}</p><p className="mt-2 break-words text-lg font-semibold tabular-nums">{summary.rejected}{" " + tr("tagihan")}</p></div>
    </div>}
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">{tr("Tagihan perjalanan")}</h3>
        <label htmlFor="payment-status-filter" className="flex min-w-0 flex-wrap items-center gap-2 text-sm"><span>Filter</span>
          <select id="payment-status-filter" className="min-h-11 min-w-0 max-w-full rounded-xl border border-[var(--control-border)] bg-[var(--surface)] px-3" value={status} onChange={event => { setStatus(event.target.value); setPage(1); setDetailId(null); }}>
            {filters.map(filter => <option key={filter.value} value={filter.value}>{tr(filter.label)}</option>)}
          </select>
        </label>
      </div>
      {loading && <p role="status" className="mt-3 text-sm">{tr("Memuat status pembayaran…")}</p>}
      {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{tr(error)}</p>}
      {!loading && !error && records.length === 0 && <p className="mt-4 text-sm text-[var(--muted)]">{tr("Tidak ada tagihan dengan status ini.")}</p>}
      <ul className="mt-3 divide-y divide-[var(--border)]">{records.map(bill => <li key={bill.bill_id} className="flex flex-wrap items-center justify-between gap-4 py-4">
        <div className="min-w-0 space-y-1">
          <p className="break-words text-sm font-semibold">{bill.description}</p>
          <p className="text-xs text-[var(--muted)]">{tr("Pembayar:") + " "}{bill.debtor_name}{" " + tr("· Penerima:") + " "}{bill.creditor_name}</p>
          <div className="flex flex-wrap items-center gap-2"><StatusTag status={bill.status}/><strong className="min-w-0 break-all text-sm tabular-nums">{formatIdr(bill.amount_idr)}</strong></div>
          {bill.status === 'rejected' && bill.rejection_reason && <p className="whitespace-pre-wrap break-words text-sm">{tr("Alasan penolakan:") + " "}{bill.rejection_reason}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {bill.can_view_history && <button type="button" className={button} onClick={() => setDetailId(detailId === bill.bill_id ? null : bill.bill_id)}> {detailId === bill.bill_id ? tr('Tutup riwayat') : tr('Lihat riwayat')}</button>}
          {bill.can_submit && <button type="button" className={action} onClick={() => { setNotice(''); setSelected(bill); }}>
            {bill.status === 'rejected' ? tr('Perbaiki & ajukan ulang') : tr('Catat pembayaran')}
          </button>}
        </div>
      </li>)}</ul>
      {result?.pagination?.last_page > 1 && <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm"><button type="button" className={button} disabled={page <= 1} onClick={() => { setPage(x => x - 1); setDetailId(null); }}>{tr("Sebelumnya")}</button><span>{tr("Halaman") + " "}{page}/{result.pagination.last_page}</span><button type="button" className={button} disabled={page >= result.pagination.last_page} onClick={() => { setPage(x => x + 1); setDetailId(null); }}>{tr("Berikutnya")}</button></div>}
    </div>
    {detailId !== null && <section aria-label={tr("Riwayat pembayaran tagihan")} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold">{tr("Riwayat pembayaran")}</h3><button type="button" className={button} onClick={() => setDetailId(null)}>{tr("Tutup")}</button></div>
      {detailLoading && <p role="status" className="mt-3 text-sm">{tr("Memuat riwayat…")}</p>}
      {detailError && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{tr(detailError)}</p>}
      {detail && <div className="mt-3 space-y-3"><p className="text-sm font-semibold">{detail.description} · {formatIdr(detail.amount_idr)}</p>
        {detail.attempts.length === 0 && <p className="text-sm text-[var(--muted)]">{tr("Belum ada pengajuan pembayaran.")}</p>}
        {detail.attempts.map(attempt => <div key={attempt.id} className="space-y-2 rounded-xl border border-[var(--border)] p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2"><strong>{tr("Pengajuan ke-")}{attempt.attempt_no}</strong><StatusTag status={attempt.status}/></div>
          <p className="text-[var(--muted)]">{tr("Tanggal bayar:") + " "}{attempt.payment_date} · {methodName[attempt.payment_method] || tr('Metode lainnya')}</p>
          {attempt.reference_number && <p className="break-words">{tr("Referensi:") + " "}{attempt.reference_number}</p>}
          {attempt.rejection_reason && <p className="whitespace-pre-wrap break-words">{tr("Alasan penolakan:") + " "}{attempt.rejection_reason}</p>}
          {attempt.proof_available && <button type="button" className={button} disabled={downloadId !== null} onClick={() => saveProof(attempt)}><FileDown size={15}/>{" " + tr("Unduh bukti privat")}</button>}
        </div>)}
      </div>}
    </section>}
    {selected && <PaymentForm tripId={trip.id} bill={{...selected, id:selected.bill_id, creditor_name:selected.creditor_name}} onClose={() => setSelected(null)} onSaved={() => {
      setSelected(null); setDetailId(null); setNotice('Pengajuan berhasil dikirim. Status kembali Menunggu Konfirmasi.'); setReload(x => x + 1);
    }}/>}
  </section>;
}
