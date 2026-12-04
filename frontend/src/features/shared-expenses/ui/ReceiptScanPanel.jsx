import { ConfirmDialog } from "../../../shared/ui/organisms/ConfirmDialog";
import { ReceiptPhotoEditor } from "./ReceiptPhotoEditor";
import { useLanguage } from "../../../shared/lib/i18n/language";
import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Camera, Crop, ImagePlus, LoaderCircle, ScanLine, ShieldCheck, Upload, X } from 'lucide-react';
import { scanReceipt } from '../../../entities/shared-expense/api/receiptScan';
import { describeHttpError } from '../../../shared/api/client';

// Only known OCR error codes are displayed; do not expose arbitrary 5xx messages.
const scanErrors = {
  OCR_UNAVAILABLE: 'Layanan OCR belum siap atau terputus. Coba lagi setelah layanan siap.',
  OCR_INVALID_RESPONSE: 'Hasil pembacaan struk tidak dapat divalidasi. Coba foto lain atau isi item manual.',
  OCR_BUSY: 'Layanan OCR sedang memproses struk lain. Coba lagi sebentar.',
  OCR_TIMEOUT: 'Pembacaan struk melewati batas waktu. Coba lagi dengan foto yang lebih jelas.',
};
function scanError(error) {
  const code = error?.response?.data?.code;
  const status = error?.response?.status;
  if (typeof code === 'string' && Object.hasOwn(scanErrors,code)) return `${scanErrors[code]} (${code})`;
  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') return 'Waktu permintaan scan habis. Coba lagi.';
  if (status === 413) return 'Foto terlalu besar untuk diproses server. Pilih foto maksimal 5 MiB.';
  const safe = describeHttpError(error,'Scan gagal. Coba lagi.');
  return safe.errors?.image || safe.message;
}

export function ReceiptScanPanel({ tripId, onDraft, onDirty, onBusy, hasDraft, onManual, primaryButton, secondaryButton }) {
  const { t: tr, language } = useLanguage();
  const [file,setFile] = useState(null);
  const [preview,setPreview] = useState('');
  const [corrected,setCorrected] = useState(null);
  const [correctedPreview,setCorrectedPreview] = useState('');
  const [editing,setEditing] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [confirmReplace,setConfirmReplace] = useState(false);
  const [dragging,setDragging] = useState(false);
  const fileInput=useRef(null), cameraInput=useRef(null), controller=useRef(null);
  useEffect(()=>()=>{controller.current?.abort();},[]);
  useEffect(()=>{
    if (!file || typeof URL.createObjectURL!=='function') {setPreview('');return;}
    const url=URL.createObjectURL(file); setPreview(url);
    return ()=>URL.revokeObjectURL(url);
  },[file]);
  useEffect(()=>{
    if (!corrected || typeof URL.createObjectURL!=='function') {setCorrectedPreview('');return;}
    const url=URL.createObjectURL(corrected);setCorrectedPreview(url);
    return ()=>URL.revokeObjectURL(url);
  },[corrected]);
  function choose(image) {
    if (busy || !image) return;
    setError('');setConfirmReplace(false);setCorrected(null);setEditing(false);
    if (!['image/png','image/jpeg'].includes(image.type) || image.size>5242880 || !image.size) {
      setFile(null);setError('Pilih foto JPG atau PNG, maksimal 5 MiB.');return;
    }
    setFile(image);onDirty();
  }
  function picked(e) {choose(e.target.files?.[0]);e.target.value='';}
  function clear() {setFile(null);setCorrected(null);setEditing(false);setConfirmReplace(false);setError('');}
  function confirmPhoto(photo) {setCorrected(photo);setEditing(false);setConfirmReplace(false);setError('');onDirty();}
  function openEditor() {setConfirmReplace(false);setError('');setEditing(true);}
  function requestScan() {
    if (!file || busy || editing || controller.current) return;
    if (hasDraft) setConfirmReplace(true);
    else void run();
  }
  async function run() {
    if (!file || editing || controller.current) return;
    const request=new AbortController();controller.current=request;
    setBusy(true);onBusy(true);setError('');setConfirmReplace(false);
    try {
      const draft=await scanReceipt(tripId,corrected ?? file,request.signal);
      if (!request.signal.aborted) {
        if (hasDraft && draft.items.length === 0) {
          setError(language === 'en' ? 'No items found. Your previous draft is unchanged. Try another photo or return to the draft.' : 'Item belum terbaca. Draft sebelumnya tetap utuh. Coba foto lain atau kembali ke draft item.');
        } else onDraft(draft,file);
      }
    } catch(e) {
      if (!request.signal.aborted) setError(scanError(e));
    } finally {
      controller.current=null;
      if (!request.signal.aborted) {setBusy(false);onBusy(false);}
    }
  }
  return <section className="min-w-0 space-y-3 rounded-xl border border-[var(--border)] p-3 sm:p-4" aria-label={tr("Scan struk")}>
    <div className="flex items-start gap-3">
      <ScanLine size={22} className="mt-0.5 shrink-0" aria-hidden="true"/>
      <div className="min-w-0"><h4 className="text-sm font-semibold">{tr("Scan struk")}</h4><p className="mt-1 text-xs text-[var(--muted)]">{tr("Pastikan seluruh struk terlihat jelas.")}</p></div>
    </div>
    <input ref={fileInput} type="file" accept="image/jpeg,image/png" aria-label={tr("Pilih foto struk")} className="sr-only" tabIndex={-1} disabled={busy} onChange={picked}/>
    <input ref={cameraInput} type="file" accept="image/jpeg,image/png" capture="environment" aria-label={tr("Ambil foto dengan kamera")} className="sr-only" tabIndex={-1} disabled={busy} onChange={picked}/>
    {editing && file ? <div className="min-w-0 space-y-2">
      {preview && <ReceiptPhotoEditor key={preview} src={preview} originalFile={file} tr={tr} primaryButton={primaryButton} secondaryButton={secondaryButton} onCancel={()=>setEditing(false)} onApply={confirmPhoto}/>}
      <button type="button" className={`${secondaryButton} w-full`} onClick={()=>confirmPhoto(null)}>{tr("Gunakan foto asli")}</button>
      {!preview && <button type="button" className={`${secondaryButton} w-full`} onClick={()=>setEditing(false)}>{tr("Batal")}</button>}
    </div> : <>
    {!file ? <div className={`min-w-0 rounded-xl border border-dashed p-4 text-center transition-colors ${dragging?'border-[var(--primary)] bg-[var(--surface-muted)]':'border-[var(--border)]'}`} onDragOver={e=>{e.preventDefault();if(!busy)setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);choose(e.dataTransfer.files?.[0]);}}>
      <span className="mx-auto flex size-11 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--primary)]"><Upload size={24} aria-hidden="true"/></span>
      <p className="mt-3 text-sm font-semibold">{tr("Unggah foto struk")}</p>
      <p className="mt-1 text-xs text-[var(--muted)]">{tr("Tarik foto ke sini atau pilih dari perangkat.")}</p>
      <p className="mt-1 text-xs text-[var(--muted)]">{tr("JPG / PNG · Maksimal 5 MiB")}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button type="button" className={primaryButton} disabled={busy} onClick={()=>fileInput.current?.click()}><ImagePlus size={17}/>{" " + tr("Pilih foto")}</button>
        <button type="button" className={`${secondaryButton} coastal-press border border-[var(--border)]`} disabled={busy} onClick={()=>cameraInput.current?.click()}><Camera size={17}/>{" " + tr("Kamera")}</button>
      </div>
    </div> : <div className="min-w-0 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3">
      {preview && <div className="flex justify-center rounded-lg bg-[var(--surface)] p-2"><img src={correctedPreview || preview} alt={tr("Pratinjau foto struk")} className="max-h-64 max-w-full rounded-md object-contain"/></div>}
      <div className="flex min-w-0 items-center gap-2"><ImagePlus size={20} className="shrink-0" aria-hidden="true"/><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold" title={file.name}>{file.name}</p><p className="text-xs text-[var(--muted)]">{(file.size/1024).toFixed(0)}{" " + tr("KB · Foto terpilih")}</p></div><button type="button" aria-label={tr("Hapus foto")} disabled={busy} onClick={clear} className="min-h-11 min-w-11 rounded-lg p-2 hover:bg-[var(--surface)] focus-visible:outline-2 disabled:opacity-50"><X size={18}/></button></div>
      {corrected && <p className="text-xs text-[var(--muted)]">{tr("Foto disesuaikan untuk scan. Foto asli tetap tersedia saat review.")}</p>}
      {corrected && <button type="button" className={secondaryButton} disabled={busy} onClick={()=>confirmPhoto(null)}>{tr("Gunakan foto asli")}</button>}
      <div className="flex flex-wrap gap-2"><button type="button" className={secondaryButton} disabled={busy} onClick={()=>fileInput.current?.click()}>{tr("Ganti foto")}</button><button type="button" className={`${secondaryButton} coastal-press border border-[var(--border)]`} disabled={busy} onClick={()=>cameraInput.current?.click()}><Camera size={16}/>{" " + tr("Kamera")}</button></div>
    </div>}
    {file && <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
      <button type="button" className={`${secondaryButton} coastal-press w-full border border-[var(--border)]`} disabled={busy} onClick={openEditor}><Crop size={17} aria-hidden="true"/>{tr("Sesuaikan foto")}</button>
      <button type="button" className={`${primaryButton} w-full`} disabled={busy} onClick={requestScan}>{busy?<LoaderCircle size={17} className="animate-spin" aria-hidden="true"/>:<ScanLine size={17} aria-hidden="true"/>}{busy?tr('Membaca struk…'):tr('Scan struk')}</button>
    </div>}
    {busy && <p role="status" className="text-center text-xs text-[var(--muted)]">{tr("Sedang membaca struk…")}</p>}
    {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-600/30 p-3 text-sm text-red-700 dark:text-red-300"><AlertCircle size={18} className="mt-0.5 shrink-0"/><div className="min-w-0 break-words">{tr(error)}<p className="mt-1 text-xs">{tr("Input item manual tetap tersedia.")}</p></div></div>}
    <p className="flex items-center gap-2 text-xs text-[var(--muted)]"><ShieldCheck size={16} className="shrink-0"/>{" " + tr("Foto tidak disimpan.")}</p>
    <button type="button" className={`${secondaryButton} w-full`} disabled={busy} onClick={()=>onManual(file,hasDraft)}>{hasDraft?tr('Kembali ke draft item'):tr('Masukkan item tanpa struk')}</button>
    </>}
    <ConfirmDialog
      open={confirmReplace}
      onClose={()=>setConfirmReplace(false)}
      onConfirm={()=>{setConfirmReplace(false);void run();}}
      title={language === 'en' ? 'Replace the previous draft?' : 'Ganti draft sebelumnya?'}
      description={language === 'en' ? 'A successful scan with detected items replaces the previous items, participant selections and extra charges. You can edit the new result before saving.' : 'Scan yang berhasil menemukan item akan mengganti item, pilihan peserta dan biaya tambahan sebelumnya. Hasil baru dapat dikoreksi sebelum disimpan.'}
      confirmLabel={language === 'en' ? 'Scan and replace draft' : 'Scan dan ganti draft'}
    />
  </section>;
}
