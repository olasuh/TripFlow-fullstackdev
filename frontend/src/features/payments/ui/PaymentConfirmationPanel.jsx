import { PaymentNavigation } from './PaymentNavigation';
import { useLanguage } from "../../../shared/lib/i18n/language";
import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, FileImage, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { Link } from 'react-router';
import { listIncomingPayments, getIncomingPayment, decideIncomingPayment } from '../../../entities/payment/api/paymentConfirmations';
import { downloadPaymentProof } from '../../../entities/payment/api/payments';
import { formatIdr } from '../../../entities/personal-finance/model/money';
import { describeHttpError } from '../../../shared/api/client';
import { ConfirmDialog } from '../../../shared/ui/organisms/ConfirmDialog';

const btn = 'inline-flex min-h-11 min-w-0 max-w-full flex-wrap items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[var(--focus)] disabled:opacity-50 hover:bg-[var(--surface-muted)]';
const solid = 'coastal-press inline-flex min-h-11 min-w-0 max-w-full flex-wrap items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[var(--focus)] disabled:opacity-50 hover:bg-[var(--focus)] bg-[var(--primary)] text-[var(--on-primary)]';
const rejectAction = `${btn} coastal-press bg-[var(--danger-surface)] text-[var(--danger-ink)] border border-[var(--danger-ink)]`;
const labelByMethod = { bank_transfer: 'Transfer Bank', e_wallet: 'E-Wallet', cash: 'Tunai', other: 'Lainnya' };
const statusText = { pending_confirmation: 'Menunggu Konfirmasi', confirmed: 'Terkonfirmasi', rejected: 'Ditolak' };
const reasonMin = 10;

export function PaymentConfirmationPanel({ trip }) {
  const { t: tr } = useLanguage();
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [inbox, setInbox] = useState(null);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [proofError, setProofError] = useState('');
  const [reason, setReason] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [decision, setDecision] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);setListError('');
    listIncomingPayments(trip.id, page, controller.signal).then(value => { if (!controller.signal.aborted) setInbox(value); }).catch(error => {
      if (!controller.signal.aborted) setListError(describeHttpError(error, 'Gagal memuat pembayaran masuk.').message);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [trip.id, page, reload]);

  useEffect(() => {
    if (selected === null) { setDetail(null); return; }
    const controller = new AbortController();
    setDetail(null);setDetailError('');setDetailLoading(true);
    getIncomingPayment(trip.id, selected, controller.signal).then(value => { if (!controller.signal.aborted) setDetail(value); }).catch(error => {
      if (!controller.signal.aborted) setDetailError(describeHttpError(error, 'Detail pembayaran tidak dapat dimuat.').message);
    }).finally(() => { if (!controller.signal.aborted) setDetailLoading(false); });
    return () => controller.abort();
  }, [trip.id, selected, reload]);

  useEffect(() => {
    if (!detail?.id || !detail.proof?.available) { setProofUrl(''); return; }
    let live = true;
    let objectUrl = '';
    setProofUrl('');setProofError('');
    downloadPaymentProof(trip.id, detail.id).then(blob => {
      if (!live) return;
      if (!['image/jpeg', 'image/png', 'application/pdf'].includes(blob.type)) {
        setProofError('Format bukti tidak dapat ditampilkan.'); return;
      }
      objectUrl = URL.createObjectURL(blob);
      setProofUrl(objectUrl);
    }).catch(() => { if (live) setProofError('Bukti tidak dapat dimuat. Coba periksa koneksi dan izin akses.'); });
    return () => { live = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [trip.id, detail?.id, detail?.proof?.available, reload]);

  function closeDetail() {
    setSelected(null);setDetail(null);setReason('');setRejecting(false);setDecision(null);setDetailError('');
  }
  function openDetail(id) {
    if (id === selected) { setReload(x => x + 1); return; }
    setSelected(id);setReason('');setRejecting(false);setNotice('');
  }
  async function confirmAction() {
    if (!detail || detail.status !== 'pending_confirmation' || !decision) return;
    if (decision === 'reject' && reason.trim().length < reasonMin) {
      setDetailError('Jelaskan alasan penolakan minimal 10 karakter.');
      throw new Error('Alasan penolakan belum valid.');
    }
    setDetailError('');
    try {
      const result = await decideIncomingPayment(trip.id, detail.id, decision, reason.trim());
      setDetail(current => current?.id === detail.id ? { ...current, ...result } : current);
      setNotice(result.message || (decision === 'approve' ? 'Pembayaran telah dikonfirmasi.' : 'Pembayaran telah ditolak.'));
      setRejecting(false);setReason('');setDecision(null);setReload(x => x + 1);
    } catch (error) {
      setDetailError(describeHttpError(error, 'Keputusan belum tersimpan. Periksa status lalu coba lagi.').message);
      throw error;
    }
  }

  return <section aria-label={tr("Konfirmasi Pembayaran")} className="min-w-0 space-y-4">
    <Link to={`/app/trips/${trip.id}/finance`} className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)]"><ArrowLeft size={16}/>{" " + tr("Ringkasan Keuangan")}</Link>
    <PaymentNavigation tripId={trip.id} current="incoming"/>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-semibold">{tr("Konfirmasi Pembayaran")}</h2><p className="mt-1 text-sm text-[var(--muted)]">{tr("Periksa bukti transfer atau pembayaran dari anggota sebelum membuat keputusan.")}</p></div>
      {(listError || detailError || proofError) && <button type="button" className={btn} onClick={()=>setReload(x=>x+1)} disabled={loading}><RefreshCw size={16}/>{" " + tr("Coba lagi")}</button>}
    </div>
    {notice && <p role="status" className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-sm font-semibold">{tr(notice)}</p>}
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
      <h3 className="font-semibold">{tr("Menunggu pemeriksaan") + " "}{inbox ? `(${inbox.pagination.total})` : ''}</h3>
      {loading && <p role="status" className="mt-3 text-sm text-[var(--muted)]">{tr("Memuat pembayaran masuk…")}</p>}
      {listError && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{tr(listError)}</p>}
      {!loading && !listError && inbox?.payments?.length === 0 && <p className="mt-3 text-sm text-[var(--muted)]">{tr("Belum ada pembayaran yang perlu dikonfirmasi.")}</p>}
      <ul className="mt-3 divide-y divide-[var(--border)]">{(inbox?.payments ?? []).map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div className="min-w-0"><p className="break-words text-sm font-semibold">{item.description}</p><p className="mt-1 text-xs text-[var(--muted)]">{tr("Dari") + " "}{item.debtor_name}{" " + tr("· Pengajuan ke-")}{item.attempt_no}</p><p className="mt-1 break-all text-sm font-semibold tabular-nums">{formatIdr(item.amount_idr)}</p></div>
        <button type="button" className={btn} onClick={()=>openDetail(item.id)} aria-label={tr(`Periksa pembayaran dari ${item.debtor_name}`)}><FileImage size={16}/>{" " + tr("Periksa bukti")}</button>
      </li>)}</ul>
      {inbox?.pagination?.last_page > 1 && <div className="mt-3 flex items-center flex-wrap justify-between gap-3 text-sm"><button className={btn} disabled={page<=1} onClick={()=>{closeDetail();setPage(p=>p-1);}}>{tr("Sebelumnya")}</button><span>{tr("Halaman") + " "}{page}/{inbox.pagination.last_page}</span><button className={btn} disabled={page>=inbox.pagination.last_page} onClick={()=>{closeDetail();setPage(p=>p+1);}}>{tr("Berikutnya")}</button></div>}
    </div>
    {selected !== null && <section aria-label={tr("Rincian pembayaran")} className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-base font-semibold">{tr("Rincian pembayaran")}</h3><button className={btn} type="button" onClick={closeDetail}>{tr("Tutup rincian")}</button></div>
      {detailLoading && <p role="status">{tr("Memuat detail pembayaran…")}</p>}
      {detailError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{tr(detailError)}</p>}
      {detail && <>
        <div className="grid gap-3 rounded-xl bg-[var(--surface-muted)] p-4 text-sm sm:grid-cols-2">
          <p><span className="block text-[var(--muted)]">{tr("Pengeluaran")}</span><strong className="break-words">{detail.description}</strong></p>
          <p><span className="block text-[var(--muted)]">{tr("Dibayarkan oleh")}</span><strong>{detail.debtor_name}</strong></p>
          <p><span className="block text-[var(--muted)]">{tr("Nominal tagihan")}</span><strong>{formatIdr(detail.amount_idr)}</strong></p>
          <p><span className="block text-[var(--muted)]">{tr("Tanggal bayar")}</span><strong>{detail.payment_date}</strong></p>
          <p><span className="block text-[var(--muted)]">{tr("Metode")}</span><strong>{tr(labelByMethod[detail.payment_method] || detail.payment_method)}</strong></p>
          <p><span className="block text-[var(--muted)]">{tr("Nomor referensi")}</span><strong>{detail.reference_number || tr('Tidak dicantumkan')}</strong></p>
          {detail.note && <p className="sm:col-span-2"><span className="block text-[var(--muted)]">{tr("Keterangan")}</span><span className="whitespace-pre-wrap break-words">{detail.note}</span></p>}
        </div>
        <div className="space-y-2"><h4 className="font-semibold">{tr("Bukti pembayaran")}</h4>
          {proofUrl && detail.proof?.mime_type?.startsWith('image/') && <img className="max-h-80 w-full rounded-xl border border-[var(--border)] object-contain" src={proofUrl} alt={tr("Pratinjau bukti pembayaran")}/>}
          {proofUrl && detail.proof?.mime_type === 'application/pdf' && <iframe title={tr("Pratinjau PDF bukti pembayaran")} className="h-80 w-full rounded-xl border border-[var(--border)]" src={proofUrl} sandbox=""/>}
          {proofUrl && <a href={proofUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-semibold underline">{tr("Buka atau unduh bukti")}</a>}
          {!proofUrl && !proofError && <p role="status" className="text-sm text-[var(--muted)]">{tr("Memuat bukti privat…")}</p>}
          {proofError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{tr(proofError)}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-4">
          <span className="text-sm font-semibold">{tr("Status:") + " "}{tr(statusText[detail.status] || detail.status)}</span>
          {detail.status === 'confirmed' && <CheckCircle2 size={18} aria-label={tr("Terkonfirmasi")}/>}
          {detail.status === 'rejected' && <XCircle size={18} aria-label={tr("Ditolak")}/>}
        </div>
        {detail.status === 'rejected' && detail.rejection_reason && <p className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm">{tr("Alasan penolakan:") + " "}{detail.rejection_reason}</p>}
        {detail.status === 'pending_confirmation' && <div className="space-y-3">
          <p className="flex items-center gap-2 text-xs text-[var(--muted)]"><ShieldCheck size={16}/>{" " + tr("Pastikan bukti, nama pembayar, dan nominal sesuai sebelum memutuskan.")}</p>
          {rejecting && <div><label htmlFor="payment-reject-reason" className="text-sm font-semibold">{tr("Alasan penolakan")}</label><textarea id="payment-reject-reason" maxLength={1000} value={reason} onChange={e=>{setReason(e.target.value);setDetailError('');}} rows={3} className="mt-1 w-full rounded-xl border border-[var(--control-border)] bg-[var(--surface)] p-3 text-sm" placeholder={tr("Contoh: Nominal pada bukti berbeda dengan tagihan.")}/><p className="mt-1 text-xs text-[var(--muted)]">{tr("Minimal 10 karakter agar pembayar tahu apa yang perlu diperbaiki.")}</p></div>}
          <div className="flex flex-wrap gap-2">
            <button className={solid} disabled={!proofUrl} type="button" onClick={()=>setDecision('approve')}>{tr("Setujui pembayaran")}</button>
            {!rejecting ? <button className={rejectAction} type="button" onClick={()=>setRejecting(true)}>{tr("Tolak pembayaran")}</button>
              : <><button className={btn} type="button" onClick={()=>{setRejecting(false);setReason('');}}>{tr("Batal menolak")}</button><button className={rejectAction} type="button" disabled={reason.trim().length<reasonMin || !proofUrl} onClick={()=>setDecision('reject')}>{tr("Lanjutkan penolakan")}</button></>}
          </div>
        </div>}
      </>}
    </section>}
    <ConfirmDialog open={decision!==null} onClose={()=>setDecision(null)} onConfirm={confirmAction}
      title={decision === 'reject' ? tr('Tolak pembayaran ini?') : tr('Konfirmasi pembayaran ini?')}
      description={decision === 'reject' ? tr(`Pembayar akan menerima alasan penolakan: ${reason.trim()}`) : tr('Setelah disetujui, tagihan ini akan dianggap lunas. Keputusan tidak bisa diubah.')}
      confirmLabel={decision === 'reject' ? tr('Ya, tolak pembayaran') : tr('Ya, konfirmasi lunas')} destructive={decision === 'reject'}/>
  </section>;
}
