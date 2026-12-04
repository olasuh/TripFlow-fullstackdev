import { PaymentNavigation } from './PaymentNavigation';
import { useLanguage } from "../../../shared/lib/i18n/language";
import { useEffect, useState } from 'react';
import { ArrowLeft, FileImage, FileText, RefreshCw, UploadCloud } from 'lucide-react';
import { Link } from 'react-router';
import { listMyBills, submitBillPayment, downloadPaymentProof } from '../../../entities/payment/api/payments';
import { formatIdr } from '../../../entities/personal-finance/model/money';
import { describeHttpError } from '../../../shared/api/client';
import { Modal } from '../../../shared/ui/organisms/Modal';
import { DateInput } from '../../../shared/ui/atoms/DateInput';
import { formatIsoDate, parseDateDraft } from '../../../shared/lib/dateInput';
import { useUnsavedChangesGuard } from '../../../shared/lib/useUnsavedChangesGuard';

const field = 'mt-1 min-h-11 w-full min-w-0 rounded-xl border border-[var(--control-border)] bg-[var(--surface)] px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[var(--focus)]';
const primary = 'coastal-press inline-flex min-h-11 min-w-0 max-w-full flex-wrap items-center justify-center rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--on-primary)] focus-visible:outline-2 focus-visible:outline-[var(--focus)] disabled:opacity-50 hover:bg-[var(--focus)]';
const secondary = 'inline-flex min-h-11 min-w-0 max-w-full flex-wrap items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[var(--focus)] disabled:opacity-50 hover:bg-[var(--surface-muted)]';
const statuses = { unpaid: 'Belum dibayar', rejected: 'Ditolak — ajukan ulang', pending_confirmation: 'Menunggu konfirmasi penerima', confirmed: 'Lunas' };
const methods = [
  { value:'bank_transfer', label:'Transfer Bank' },
  { value:'e_wallet', label:'E-Wallet' },
  { value:'cash', label:'Tunai' },
  { value:'other', label:'Lainnya' },
];
function todayWib() {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part=>[part.type,part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function RejectionNotice({ reason }) {
  const { t: tr } = useLanguage();
  return <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3" aria-label={tr("Alasan penolakan pembayaran")}>
    <p className="text-sm font-semibold">{tr("Alasan penolakan dari penerima")}</p>
    <p className="mt-1 whitespace-pre-wrap break-words text-sm">{typeof reason === 'string' && reason.trim()
      ? reason
      : tr('Alasan belum tersedia. Hubungi penerima pembayaran sebelum mengajukan ulang.')}</p>
  </div>;
}

export function PaymentForm({ tripId, bill, onClose, onSaved }) {
  const { t: tr } = useLanguage();
  const [paymentDate, setPaymentDate] = useState(() => formatIsoDate(todayWib()));
  const [method, setMethod] = useState('bank_transfer');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [proof, setProof] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const dirty = proof !== null || method !== 'bank_transfer' || reference !== '' || note !== '' || paymentDate !== formatIsoDate(todayWib());
  useUnsavedChangesGuard(dirty && !sending, 'Catatan pembayaran belum dikirim. Tinggalkan halaman?');

  useEffect(() => {
    if (!proof || !['image/jpeg','image/png','application/pdf'].includes(proof.type)) { setPreviewUrl(''); return; }
    const link = URL.createObjectURL(proof);
    setPreviewUrl(link);
    return () => URL.revokeObjectURL(link);
  }, [proof]);

  function close() {
    if (sending) return;
    if (dirty && !window.confirm(tr('Data pembayaran yang belum dikirim akan hilang. Tutup formulir?'))) return;
    onClose();
  }
  function changeFile(file) {
    setProof(file ?? null); setErrors((old) => ({ ...old, proof: undefined })); setConfirm(false); setError('');
  }
  function validate() {
    const next = {};
    const parsed = parseDateDraft(paymentDate);

    if (parsed.status === 'empty')
      next.payment_date = 'Tanggal pembayaran wajib diisi.';
    else if (parsed.status === 'invalid' || parsed.iso > todayWib())
      next.payment_date = 'Masukkan tanggal pembayaran yang valid dan tidak di masa depan (WIB).';
    if (!methods.some(x=>x.value===method)) next.payment_method = 'Pilih metode pembayaran.';
    if (method==='other' && !note.trim()) next.note = 'Jelaskan metode pembayaran Lainnya pada keterangan.';
    if (reference.length > 120) next.reference_number = 'Maksimal 120 karakter.';
    if (note.length > 2000) next.note = 'Maksimal 2.000 karakter.';
    if (!proof) next.proof = 'Bukti pembayaran wajib diunggah.';
    else if (!['image/jpeg','image/png','application/pdf'].includes(proof.type) || proof.size < 1 || proof.size > 5242880) next.proof = 'Gunakan JPG, PNG, atau PDF maksimal 5 MiB.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }
  function review(event) { event.preventDefault(); setError(''); if (validate()) setConfirm(true); }
  async function send() {
    if (sending || !confirm) return;

    if (!validate()) {
      setConfirm(false);
      return;
    }

    setSending(true); setError('');
    try {
      const result = await submitBillPayment(tripId, bill.id, {
        amount_idr: bill.amount_idr, payment_date: parseDateDraft(paymentDate).iso, payment_method: method,
        reference_number: reference, note, proof,
      });
      onSaved(result);
    } catch (reason) {
      const detail = describeHttpError(reason, 'Pengajuan pembayaran gagal. Silakan coba lagi.');
      setError(detail.message);
      setErrors(detail.errors);
      setConfirm(false);
    } finally { setSending(false); }
  }
  return <Modal open onClose={close} title={bill.status === 'rejected' ? tr('Perbaiki dan ajukan ulang') : tr('Catat pembayaran')} description={tr("Isi informasi pembayaran dan unggah bukti baru. Penerima akan memeriksa pengajuanmu.")}>
    <form onSubmit={review} className="min-w-0 space-y-4" noValidate>
      <div className="rounded-xl bg-[var(--surface-muted)] p-4 text-sm">
        <p className="font-semibold break-words">{bill.description}</p>
        <p className="mt-1 text-[var(--muted)]">{tr("Penerima:") + " "}{bill.creditor_name}</p>
        <p className="mt-2 break-all text-lg font-semibold tabular-nums">{formatIdr(bill.amount_idr)}</p>
        <p className="mt-1 text-xs text-[var(--muted)]">{tr("Pembayaran penuh, tidak dapat diubah sebagian.")}</p>
        {bill.status === 'rejected' && <RejectionNotice reason={bill.rejection_reason}/> }
      </div>
      <div><label htmlFor="payment-date" className="text-sm font-semibold">{tr("Tanggal pembayaran")}</label>
        <div className="mt-1">
          <DateInput
            id="payment-date"
            max={todayWib()}
            value={paymentDate}
            invalid={Boolean(errors.payment_date)}
            aria-describedby={errors.payment_date ? 'payment-date-error' : undefined}
            disabled={sending}
            calendarLabel={tr("Pilih tanggal")}
            onValueChange={(value) => {
              setPaymentDate(value);
              setErrors({});
              setConfirm(false);
              setError('');
            }}
          />
        </div>
        {errors.payment_date && <p id="payment-date-error" role="alert" className="mt-1 text-xs text-red-700 dark:text-red-300">{tr(errors.payment_date)}</p>}</div>
      <div><label htmlFor="payment-method" className="text-sm font-semibold">{tr("Metode pembayaran")}</label>
        <select id="payment-method" className={field} value={method} onChange={e=>{setMethod(e.target.value);setErrors({});setConfirm(false);}}>
          {methods.map(item=><option key={item.value} value={item.value}>{tr(item.label)}</option>)}
        </select>{errors.payment_method && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{tr(errors.payment_method)}</p>}</div>
      <div><label htmlFor="payment-reference" className="text-sm font-semibold">{tr("Nomor referensi") + " "}<span className="font-normal text-[var(--muted)]">{tr("(opsional)")}</span></label>
        <input id="payment-reference" className={field} maxLength={120} value={reference} onChange={e=>{setReference(e.target.value);setConfirm(false);}} placeholder={tr("Contoh: nomor transaksi")}/>
        {errors.reference_number && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{tr(errors.reference_number)}</p>}</div>
      <div><label htmlFor="payment-note" className="text-sm font-semibold">{tr("Keterangan") + " "}{method==='other' ? tr('(wajib)') : tr('(opsional)')}</label>
        <textarea id="payment-note" className={`${field} min-h-20`} maxLength={2000} value={note} onChange={e=>{setNote(e.target.value);setConfirm(false);}} placeholder={method==='other'?tr('Jelaskan metode pembayaran'):tr('Informasi tambahan jika diperlukan')}/>
        {errors.note && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{tr(errors.note)}</p>}</div>
      <div><label htmlFor="payment-proof" className="text-sm font-semibold">{tr("Bukti pembayaran") + " "}<span aria-hidden="true">*</span></label>
        <label htmlFor="payment-proof" className="mt-2 flex min-h-16 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border)] p-3 text-sm font-semibold hover:bg-[var(--surface-muted)]"><UploadCloud size={18}/> {proof ? tr('Ganti bukti') : tr('Pilih JPG, PNG, atau PDF')}</label>
        <input id="payment-proof" type="file" accept="image/jpeg,image/png,application/pdf" className="sr-only" onChange={e=>changeFile(e.target.files?.[0])}/>
        <p className="mt-1 text-xs text-[var(--muted)]">{tr("Wajib · maksimal 5 MiB · hanya tersimpan secara privat.")}</p>
        {proof && <div className="mt-2 rounded-xl border border-[var(--border)] p-3 text-sm"><p className="break-all font-semibold">{proof.name}</p><p className="text-xs text-[var(--muted)]">{(proof.size/1024/1024).toFixed(2)} MiB</p>
          {previewUrl && proof.type.startsWith('image/') && <img src={previewUrl} className="mt-2 max-h-48 max-w-full w-auto rounded-lg object-contain" alt={tr("Pratinjau bukti pembayaran yang dipilih")}/>}
          {previewUrl && proof.type==='application/pdf' && <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 underline"><FileText size={16}/>{" " + tr("Pratinjau PDF")}</a>}
        </div>}
        {errors.proof && <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-300">{tr(errors.proof)}</p>}
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-600/30 p-3 text-sm text-red-700 dark:text-red-300">{tr(error)}</p>}
      {!confirm ? <div className="flex flex-wrap gap-2 border-t border-[var(--border)] pt-4"><button type="button" className={secondary} onClick={close}>{tr("Batal")}</button><button type="submit" className={`${primary} flex-1`}>{tr("Review pembayaran")}</button></div> :
        <div className="space-y-3 rounded-xl border border-[var(--border)] p-4" aria-label={tr("Ringkasan pembayaran")}>
          <h4 className="font-semibold">{tr("Periksa sebelum mengirim")}</h4>
          <p className="text-sm">{tr("Nominal:") + " "}<strong>{formatIdr(bill.amount_idr)}</strong></p>
          <p className="text-sm">{tr("Penerima:") + " "}<strong>{bill.creditor_name}</strong></p>
          <p className="text-sm">{tr("Tanggal:") + " "}<strong>{paymentDate}</strong> · {tr(methods.find(x=>x.value===method)?.label)}</p>
          <p className="break-all text-sm">{tr("Bukti:") + " "}<strong>{proof?.name}</strong></p>
          <p className="text-xs text-[var(--muted)]">{tr("Setelah dikirim, status menjadi Menunggu Konfirmasi Penerima.")}</p>
          <div className="flex flex-wrap gap-2"><button type="button" className={secondary} disabled={sending} onClick={()=>setConfirm(false)}>{tr("Perbaiki")}</button><button type="button" className={`${primary} flex-1`} disabled={sending} onClick={send}>{sending?tr('Mengirim…'):tr('Kirim pembayaran & bukti')}</button></div>
        </div>}
    </form>
  </Modal>;
}

export function PaymentBillsPanel({ trip, refreshKey = 0, onPaymentSaved = () => {} }) {
  const { t: tr } = useLanguage();
  const [result, setResult] = useState(null);
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState(null);
  const [downloading, setDownloading] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);setError('');
    listMyBills(trip.id, page, controller.signal).then(data=>{
      if (!controller.signal.aborted) setResult(data);
    }).catch(reason=>{
      if (!controller.signal.aborted) setError(describeHttpError(reason, 'Gagal memuat tagihanmu.').message);
    }).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  }, [trip.id, page, refreshKey, reload]);
  async function openProof(submissionId) {
    setDownloading(submissionId);setError('');
    try {
      const blob = await downloadPaymentProof(trip.id, submissionId);
      const ext = blob.type==='application/pdf'?'pdf':blob.type==='image/png'?'png':'jpg';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');a.href=url;a.download=`bukti-pembayaran.${ext}`;document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch (reason) {setError(describeHttpError(reason, 'Tidak dapat membuka bukti pembayaran.').message);}
    finally {setDownloading(null);}
  }
  const bills = (result?.bills ?? []).filter(bill=>bill.status!=='confirmed');
  return <section aria-label={tr("Tagihan yang harus dibayar")} className="min-w-0 space-y-4">
    <Link to={`/app/trips/${trip.id}/finance`} className="inline-flex items-center gap-2 text-sm font-semibold hover:underline"><ArrowLeft size={16}/>{" " + tr("Kembali ke ringkasan keuangan")}</Link>
    <PaymentNavigation tripId={trip.id} current="bills"/>
    <div className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">{tr("Tagihan Saya")}</h3><p className="mt-1 text-xs text-[var(--muted)]">{tr("Tagihan dari pengeluaran bersama yang harus kamu selesaikan.")}</p></div>
      {(error) && <button type="button" className={secondary} onClick={()=>setReload(v=>v+1)}><RefreshCw size={15} className="mr-2"/>{" " + tr("Coba lagi")}</button>}</div>
    {loading && <p role="status" className="mt-3 text-sm">{tr("Memuat tagihan…")}</p>}
    {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{tr(error)}</p>}
    {!loading && result && bills.length===0 && <p className="mt-4 text-sm text-[var(--muted)]">{tr("Tidak ada tagihan yang perlu dibayar.")}</p>}
    <ul className="mt-3 divide-y divide-[var(--border)]">{bills.map(bill=><li key={bill.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
      <div className="min-w-0"><p className="break-words text-sm font-semibold">{bill.description}</p><p className="mt-1 text-xs text-[var(--muted)]">{tr("Kepada") + " "}{bill.creditor_name} · {bill.expense_date}</p>
        <p className="mt-1 text-xs font-medium">{tr(statuses[bill.status] || 'Status tidak diketahui')}</p>
        {bill.status === 'rejected' && <RejectionNotice reason={bill.rejection_reason}/>}
      </div>
      <div className="flex flex-wrap items-center gap-2"><strong className="min-w-0 break-all text-sm tabular-nums">{formatIdr(bill.amount_idr)}</strong>
        {bill.can_submit && <button type="button" className={primary} onClick={()=>{setSelected(bill);setNotice('');}}>{bill.status === 'rejected' ? tr('Ajukan ulang pembayaran') : tr('Catat pembayaran')}</button>}
        {bill.last_attempt_no && bill.status==='pending_confirmation' && <button type="button" className={secondary} disabled={downloading!==null} onClick={()=>openProof(bill.last_submission_id)}><FileImage size={16} className="mr-1"/>{" " + tr("Lihat bukti")}</button>}
      </div>
    </li>)}</ul>
    {result?.pagination?.last_page>1 && <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm"><button type="button" className={secondary} disabled={page===1} onClick={()=>setPage(p=>p-1)}>{tr("Sebelumnya")}</button><span>{tr("Halaman") + " "}{page}/{result.pagination.last_page}</span><button type="button" className={secondary} disabled={page>=result.pagination.last_page} onClick={()=>setPage(p=>p+1)}>{tr("Berikutnya")}</button></div>}
    {notice && <p role="status" className="mt-3 rounded-xl bg-[var(--surface-muted)] p-3 text-sm font-semibold">{tr(notice)}</p>}
    </div>
    {selected && <PaymentForm tripId={trip.id} bill={selected} onClose={()=>setSelected(null)} onSaved={()=>{
      setSelected(null);setNotice('Bukti berhasil dikirim. Pembayaran menunggu konfirmasi penerima.');setReload(v=>v+1);onPaymentSaved();
    }}/>}
  </section>;
}
