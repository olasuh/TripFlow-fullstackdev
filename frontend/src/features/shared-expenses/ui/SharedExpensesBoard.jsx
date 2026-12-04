import { useLanguage } from "../../../shared/lib/i18n/language";
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ArrowDownLeft, CalendarDays, FilePenLine, ScanLine, ChevronDown, ChevronUp, ChevronRight, Pencil, Plus, RotateCcw, Trash2, X, Wallet, HandCoins, ClipboardCheck, History, Utensils, Car, BedDouble, ShoppingBag, Ticket, ReceiptText } from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../../../entities/session/model/AuthProvider';
import { getItinerary } from '../../../entities/itinerary/api/itinerary';
import { createSharedExpense, deleteSharedExpense, getSharedExpense, listSharedExpenses, previewSharedExpense, updateSharedExpense } from '../../../entities/shared-expense/api/sharedExpenses';
import { formatIdr, validMoneyInput } from '../../../entities/personal-finance/model/money';
import { describeHttpError } from '../../../shared/api/client';
import { useUnsavedChangesGuard } from '../../../shared/lib/useUnsavedChangesGuard';
import { ReceiptScanPanel } from './ReceiptScanPanel';
import { Modal } from '../../../shared/ui/organisms/Modal';
import { DateInput } from '../../../shared/ui/atoms/DateInput';
import { formatIsoDate, parseDateDraft } from '../../../shared/lib/dateInput';
import { ConfirmDialog } from '../../../shared/ui/organisms/ConfirmDialog';

const chargeLabels = {tax:'Pajak',service:'Service charge',admin:'Biaya admin',rounding:'Pembulatan'};
const chargeTypes = Object.keys(chargeLabels);
const chargeMoney = value => /^-?(0|[1-9][0-9]*)$/.test(String(value)) ? formatIdr(value) : '—';
const methods = [
  { value: 'equal', title: 'Equal Split', detail: 'Biaya dibagi sama rata kepada peserta terpilih.' },
  { value: 'item', title: 'Itemized Split', detail: 'Setiap item dibagi rata kepada peserta item.' },
  { value: 'custom', title: 'Custom Split', detail: 'Tentukan bagian Rupiah tiap peserta.' },
];
const fieldClass = 'mt-1 w-full min-w-0 min-h-11 rounded-xl border border-[var(--control-border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] focus-visible:outline-2 focus-visible:outline-[var(--focus)]';
const buttonClass = 'coastal-press inline-flex min-h-11 min-w-0 max-w-full flex-wrap items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--on-primary)] disabled:cursor-not-allowed disabled:opacity-50 hover:bg-[var(--focus)] focus-visible:outline-2 focus-visible:outline-[var(--focus)]';
const secondaryButton = 'inline-flex min-h-11 min-w-0 max-w-full flex-wrap items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold hover:bg-[var(--surface-muted)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[var(--focus)]';
const money = (value) => validMoneyInput(value) ? formatIdr(value) : '—';
// Informational draft subtotals use BigInt; final split always comes from the server.
function sumDraft(values) {
  if (values.some((value) => !validMoneyInput(value))) return '—';
  return formatIdr(values.reduce((total, value) => total + BigInt(value), 0n));
}
function itemSubtotal(item) {
  if (!validMoneyInput(item.unit_price_idr) || !/^[1-9][0-9]*$/.test(String(item.quantity))) return null;
  return (BigInt(item.unit_price_idr) * BigInt(item.quantity)).toString();
}

/** Clear, localized messages for Laravel 422 errors. Never show raw API field paths. */
function splitValidationMessage(error, members, selected) {
  const detail = describeHttpError(error, 'Periksa kembali pembagian pengeluaran.');
  if (detail.status !== 422) return detail.message;
  const [path, original] = Object.entries(detail.errors ?? {})[0] ?? [];
  if (!path) return 'Data pembagian belum valid. Periksa peserta, nominal, dan total pengeluaran.';

  const allocation = /^custom_allocations\.(\d+)\.share_amount_idr$/.exec(path);
  if (allocation) {
    const memberId = selected[Number(allocation[1])];
    const name = members.find((member) => member.id === memberId)?.name ?? 'anggota tersebut';
    return /required|wajib|harus diisi/i.test(original) ? `Masukkan nominal bagian ${name}.` :
      `Nominal bagian ${name} harus berupa Rupiah bulat, minimal Rp0.`;
  }
  const item = /^items\.(\d+)\.(.+)$/.exec(path);
  if (item) {
    const index = Number(item[1]) + 1;
    if (item[2] === 'name') return `Isi nama item ke-${index}.`;
    if (item[2] === 'unit_price_idr') return `Harga item ke-${index} harus berupa Rupiah bulat, minimal Rp0.`;
    if (item[2] === 'quantity') return `Jumlah item ke-${index} harus bilangan bulat lebih dari nol.`;
    return `Pilih peserta item ke-${index} tanpa anggota ganda.`;
  }
  if (path.startsWith('participant_user_ids')) return 'Pilih minimal satu peserta yang merupakan anggota perjalanan.';
  if (path.startsWith('additional_charges')) return 'Periksa jenis, nominal dan alokasi biaya tambahan.';
  if (path.startsWith('custom_allocations')) return 'Periksa alokasi manual untuk seluruh peserta.';
  if (path === 'total_amount_idr') return 'Total pengeluaran harus Rupiah bulat lebih dari Rp0.';
  if (path === 'expense_date') return 'Pilih tanggal pengeluaran yang valid dan tidak di masa depan (WIB).';
  if (path === 'paid_by_user_id') return 'Pilih pembayar awal dari anggota perjalanan.';
  if (path === 'description') return 'Isi deskripsi pengeluaran (maksimal 255 karakter).';
  if (path === 'itinerary_item_id') return 'Pilih kegiatan itinerary yang valid dari perjalanan ini.';
  if (path === 'category') return 'Pilih kategori pengeluaran yang tersedia.';
  if (path === 'items') return 'Tambahkan minimal satu item dengan alokasi peserta yang valid.';
  if (path === 'split_method') return 'Pembagian belum valid. Pastikan metode, peserta, dan jumlah alokasi sesuai total pengeluaran.';
  return 'Data pengeluaran belum valid. Periksa kembali setiap isian.';
}

function customDraftError(memberIds, members, allocations, total) {
  for (const id of memberIds) {
    const name = members.find((member) => member.id === id)?.name ?? 'anggota';
    const value = allocations[id] ?? '';
    if (value === '') return `Masukkan nominal bagian ${name}.`;
    if (!validMoneyInput(value)) return `Nominal bagian ${name} harus berupa Rupiah bulat, minimal Rp0.`;
  }
  if (!validMoneyInput(total, { allowZero: false })) return 'Isi total pengeluaran dalam Rupiah bulat lebih dari Rp0.';
  const allocated = memberIds.reduce((sum, id) => sum + BigInt(allocations[id]), 0n);
  const target = BigInt(total);
  if (allocated !== target) {
    const delta = allocated > target ? allocated - target : target - allocated;
    return `Total alokasi ${formatIdr(allocated)} belum sesuai dengan total pengeluaran ${formatIdr(target)}. ${allocated < target ? 'Kurang' : 'Lebih'} ${formatIdr(delta)}.`;
  }
  return '';
}

function todayInWib() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

function Field({ label, htmlFor, children, error }) {
  const { t: tr } = useLanguage();
  return <div><label className="text-sm font-semibold" htmlFor={htmlFor}>{tr(label)}</label>{children}{error && <p id={`${htmlFor}-error`} className="mt-1 text-xs text-red-700 dark:text-red-300" role="alert">{tr(error)}</p>}</div>;
}

function Participants({ label, members, chosen, onToggle, onSelectAll }) {
  const { t: tr, language } = useLanguage();
  return <fieldset className="min-w-0 rounded-xl border border-[var(--border)] p-3">
    <legend className="px-1 text-sm font-semibold">{tr(label)}</legend>
    <div className="tf-receipt-item-list">
      <div className="tf-receipt-item-participants">
        <label className="tf-receipt-select-all"><input type="checkbox" checked={members.length>0 && members.every(member=>chosen.includes(member.id))} disabled={!members.length} onChange={e=>onSelectAll(e.target.checked)}/><span>{language==='en'?'All':'Semua'}</span></label>
        <div className="tf-receipt-participant-chips">{members.map(member=><label key={member.id} className={`tf-receipt-participant-chip${chosen.includes(member.id)?' is-selected':''}`}><input type="checkbox" className="sr-only" checked={chosen.includes(member.id)} onChange={()=>onToggle(member.id)}/><span>{member.name}</span></label>)}</div>
        <span className="tf-receipt-participant-count" aria-live="polite">{chosen.length}/{members.length}<span className="sr-only"> {tr('peserta dipilih')}</span></span>
      </div>
    </div>
  </fieldset>;
}

function ChargeBreakdown({ data, names }) {
  const { t: tr } = useLanguage();
  if (!data.additional_charges?.length) return null;
  return <div className="space-y-2 rounded-xl border border-[var(--border)] p-4 text-sm"><h4 className="font-semibold">{tr("Rincian biaya tambahan")}</h4><p>{tr("Subtotal konsumsi:") + " "}{money(data.items_subtotal_idr)}</p>{data.additional_charges.map(c=><div key={c.type}><p className="flex justify-between gap-2"><strong>{tr(chargeLabels[c.type])}</strong><strong>{chargeMoney(c.amount_idr)}</strong></p><ul className="text-xs text-[var(--muted)]">{c.shares.map(part=><li key={part.user_id}>{names.get(part.user_id)??tr(`Anggota #${part.user_id}`)} — {chargeMoney(part.amount_idr)}</li>)}</ul></div>)}</div>;
}

function AllocationBreakdown({ preview, members, payerId }) {
  const { t: tr } = useLanguage();
  const names = new Map(members.map((member) => [member.id, member.name]));
  return <div className="space-y-3">
    <ChargeBreakdown data={preview} names={names}/>
    <div className="rounded-xl border border-[var(--border)] p-3">
      <h4 className="font-semibold">{tr("Alokasi tiap peserta")}</h4>
      <ul className="mt-2 divide-y divide-[var(--border)]">
        {preview.allocations.map((part) => <li key={part.user_id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
          <span>{names.get(part.user_id) ?? tr(`Anggota #${part.user_id}`)}{part.user_id === payerId ? tr(' (pembayar awal)') : ''}</span>
          <strong>{money(part.share_amount_idr)}</strong>
        </li>)}
      </ul>
      <p className="mt-2 flex flex-wrap justify-between gap-3 border-t border-[var(--border)] pt-2 text-sm font-semibold"><span>{tr("Total alokasi")}</span><span>{money(preview.total_allocated_idr)}</span></p>
    </div>
    <div className="rounded-xl border border-[var(--border)] p-3">
      <h4 className="font-semibold">{tr("Kewajiban dan penerima tagihan")}</h4>
      {preview.bills.length === 0 ? <p className="mt-2 text-sm text-[var(--muted)]">{tr("Tidak ada tagihan. Hanya pembayar awal yang menanggung biaya.")}</p> :
        <ul className="mt-2 divide-y divide-[var(--border)]">{preview.bills.map((bill) =>
          <li key={bill.debtor_user_id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
            <span>{names.get(bill.debtor_user_id)} → {names.get(bill.creditor_user_id)}</span><strong>{money(bill.amount_idr)}</strong>
          </li>)}</ul>}
      <p className="mt-2 text-sm text-[var(--muted)]">{tr("Bagian pembayar sendiri:") + " "}{money(preview.payer_share_amount_idr)}{" " + tr("(bukan utang kepada dirinya).")}</p>
    </div>
  </div>;
}

function visibleOcrWarnings(draft) {
  const items = draft?.items ?? [];
  const redundant = new Set();
  for (const item of items) {
    if (item.quantity == null && typeof item.raw === 'string') {
      redundant.add('Jumlah item belum terbaca; isi sesuai foto: ' + item.raw);
    } else if (item.unit_price_idr == null && typeof item.raw === 'string') {
      redundant.add('Harga satuan belum pasti: ' + item.raw);
    }
  }
  if (items.some(item => item.quantity == null || item.unit_price_idr == null)) {
    redundant.add('Total baris OCR hanya petunjuk; lengkapi jumlah dan harga satuan sebelum menyimpan.');
  }
  return (draft?.warnings ?? []).filter(warning => !redundant.has(warning));
}

function ExpenseWizard({ trip, members, categories, initialExpense = null, onSaved, onClose }) {
  const { t: tr, language } = useLanguage();
  const { user } = useAuth();
  const defaultPayer = members.find((member) => member.id === Number(user?.id))?.id ?? members[0]?.id ?? '';
  const memberIds = useMemo(() => members.map((member) => member.id), [members]);
  const [step, setStep] = useState(initialExpense ? (initialExpense.split_method === 'item' ? 1 : 0) : -1);
  const [reviewOpen,setReviewOpen] = useState(false);
  const [reviewError,setReviewError] = useState('');
  const wizardRef=useRef(null), itemListRef=useRef(null);
  useEffect(()=>{ if(step>=0) (step===1 && itemListRef.current ? itemListRef.current : wizardRef.current)?.scrollIntoView?.({block:'start',behavior:'auto'}); },[step]);
  const [receiptPhoto,setReceiptPhoto] = useState(null);
  const [photoUrl,setPhotoUrl] = useState('');
  const [showPhoto,setShowPhoto] = useState(false);
  useEffect(()=>{
    if (!receiptPhoto || typeof URL.createObjectURL!=='function') { setPhotoUrl(''); return; }
    const url=URL.createObjectURL(receiptPhoto); setPhotoUrl(url);
    return ()=>URL.revokeObjectURL(url);
  },[receiptPhoto]);
  const [touched, setTouched] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  // Preserve explicit descriptions, but replace automatic OCR suggestions on every accepted scan.
  const descriptionEdited = useRef(Boolean(initialExpense));
  const [details, setDetails] = useState(() => ({
    description: initialExpense?.description ?? '',
    category: initialExpense?.category ?? 'other',
    expense_date: formatIsoDate(initialExpense?.expense_date ?? todayInWib()),
    total_amount_idr: initialExpense?.total_amount_idr ?? '',
    paid_by_user_id: initialExpense?.paid_by_user_id ?? defaultPayer,
    itinerary_item_id: initialExpense?.itinerary_item_id ?? null,
  }));
  const [source, setSource] = useState(initialExpense?.itinerary ? 'itinerary' : 'other');
  const [activityDateDraft, setActivityDateDraft] = useState(() =>
    formatIsoDate(initialExpense?.itinerary?.activity_date ?? trip.start_date ?? '')
  );

  const parsedActivityDate = parseDateDraft(activityDateDraft);

  const activityDate =
    parsedActivityDate.status === 'valid' &&
    parsedActivityDate.iso >= trip.start_date &&
    parsedActivityDate.iso <= trip.end_date
      ? parsedActivityDate.iso
      : null;

  const expenseDate = parseDateDraft(details.expense_date);

  const expenseDateError =
    expenseDate.status === 'empty'
      ? 'Tanggal pengeluaran wajib diisi.'
      : expenseDate.status === 'invalid' || expenseDate.iso > todayInWib()
        ? 'Pilih tanggal pengeluaran yang valid dan tidak di masa depan (WIB).'
        : '';

  const activityDateError = source === 'itinerary' && !activityDate
    ? 'Pilih tanggal kegiatan dalam rentang perjalanan.'
    : '';
  const [activities, setActivities] = useState([]);
  const [activitiesLoading, setActivitiesLoading] = useState(false);
  const [activitiesError, setActivitiesError] = useState('');
  const [activityRetry, setActivityRetry] = useState(0);
  const [method, setMethod] = useState(initialExpense?.split_method ?? 'equal');
  const [charges, setCharges] = useState(() => Object.fromEntries((initialExpense?.additional_charges ?? []).map(c=>[c.type,c.amount_idr])));
  const [roundConfirmed,setRoundConfirmed] = useState(Boolean(initialExpense));
  const [scanBusy,setScanBusy] = useState(false);
  const [ocrDraft,setOcrDraft] = useState(null);
  const ocrWarnings = useMemo(() => visibleOcrWarnings(ocrDraft), [ocrDraft]);
  const [receiptReviewed,setReceiptReviewed] = useState(false);
  const [selected, setSelected] = useState(() => initialExpense
    ? initialExpense.allocations.map((row) => Number(row.user_id)).sort((a, b) => a - b)
    : memberIds);
  const [items, setItems] = useState(() => initialExpense?.split_method === 'item'
    ? initialExpense.items.map((item) => ({
        name: item.name, unit_price_idr: item.unit_price_idr,
        quantity: String(item.quantity),
        participant_user_ids: item.shares.map((share) => Number(share.user_id)),
      }))
    : [{ name: '', unit_price_idr: '', quantity: '1', participant_user_ids: [] }]);
  const [custom, setCustom] = useState(() => Object.fromEntries(
    (initialExpense?.allocations ?? []).map((row) => [row.user_id, row.share_amount_idr]),
  ));
  const [preview, setPreview] = useState(null);
  const [previewPayload,setPreviewPayload] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  useUnsavedChangesGuard(touched);

  // Load only activities of the selected day and the current trip. No mock data in UI.
  useEffect(() => {
    if (source !== 'itinerary' || !activityDate || activityDate < trip.start_date || activityDate > trip.end_date) {
      setActivities([]); setActivitiesError(''); setActivitiesLoading(false);
      return;
    }
    const controller = new AbortController();
    setActivities([]); setActivitiesError(''); setActivitiesLoading(true);
    getItinerary(trip.id, activityDate, controller.signal)
      .then((list) => { if (!controller.signal.aborted) setActivities(Array.isArray(list) ? list : []); })
      .catch((error) => { if (!controller.signal.aborted) setActivitiesError(describeHttpError(error, 'Gagal memuat kegiatan itinerary.').message); })
      .finally(() => { if (!controller.signal.aborted) setActivitiesLoading(false); });
    return () => controller.abort();
  }, [trip.id, trip.start_date, trip.end_date, source, activityDate, activityDateDraft, activityRetry]);

  const changeDetails = (key, value) => { setSaveError(''); setTouched(true); if (key==='description') descriptionEdited.current=true; if (key==='total_amount_idr') { setReceiptReviewed(false); setRoundConfirmed(false); } setDetails((old) => ({ ...old, [key]: value })); };
  function changeSource(value) {
    setTouched(true); setSource(value); setSaveError(''); setFieldErrors({});
    setDetails((old) => ({ ...old, itinerary_item_id: null }));
  }
  function changeActivityDate(value) {
    setTouched(true);
    setActivityDateDraft(value);
    setActivities([]);
    setActivitiesError('');
    setActivitiesLoading(false);
    setSaveError('');
    setFieldErrors({});
    setDetails((old) => ({ ...old, itinerary_item_id: null }));
  }
  function chooseActivity(value) {
    const id = value ? Number(value) : null;
    const activity = activities.find((item) => Number(item.id) === id);
    if (!details.description.trim() && activity) descriptionEdited.current=true;
    setTouched(true); setSaveError(''); setFieldErrors((old) => ({ ...old, itinerary_item_id: undefined }));
    setDetails((old) => ({
      ...old, itinerary_item_id: id,
      description: !old.description.trim() && activity ? activity.title : old.description,
    }));
  }
  const setSplitMethod = (value) => { setSaveError(''); setTouched(true); setMethod(value); setReceiptReviewed(false); };
  function acceptScan(draft,photo) {
    setTouched(true); setOcrDraft(draft); setReceiptReviewed(false); setRoundConfirmed(false);
    setReceiptPhoto(photo ?? null); setShowPhoto(false); setStep(1);
    setItems(draft.items.length ? draft.items.map(i=>({name:i.name,quantity:i.quantity ?? '',unit_price_idr:i.unit_price_idr ?? '',line_total_idr:i.line_total_idr ?? '',participant_user_ids:[]})) : [{name:'',quantity:'1',unit_price_idr:'',participant_user_ids:[]}]);
    setCharges(Object.fromEntries(draft.additional_charges.map(c=>[c.type,c.amount_idr])));
    const itemNames=new Set(draft.items.map(i=>i.name.trim().toLowerCase()));
    const nonHeading=/^(?:sub\s*total|grand\s*total|total|amount|balance|tax|pajak|pb1|ppn|service|biaya|cash|tunai|change|kembali|payment|paid|date|tanggal|time|waktu|table|phone|tel|server|print|receipt|no\.?|order|guest|pos|jl\.?|jalan|ruko|alamat|address|invoice|kasir|nama\s+item|qty|jumlah|item|struk|nota|transaksi|detail\s+(?:pesanan|pembayaran)|terima kasih|terbayar|dibayar|lunas|customer|pelanggan|cashier|poin|points|subtotal|status|detail\s+order)\b/i;
    const heading=draft.lines?.slice(0,4).find(l=>l.confidence>=0.95 && /^[^0-9]{4,80}$/.test(l.text.trim()) && /[a-z]{3}/i.test(l.text) && !nonHeading.test(l.text.trim()) && !itemNames.has(l.text.trim().toLowerCase()));
    const preserveDescription=descriptionEdited.current;
    setDetails(old=>({...old,description:preserveDescription ? old.description : (heading?.text.trim() || ''),total_amount_idr:draft.total_amount_idr ?? ''}));
  }
  function changeCharge(type,value) {
    setSaveError(''); setTouched(true); setReceiptReviewed(false); setRoundConfirmed(false);
    setCharges(old=>({...old,[type]:value}));
  }
  const toggleParticipant = (id) => {
    setSaveError(''); setTouched(true);
    const next = selected.includes(id) ? selected.filter((value) => value !== id) : [...selected, id].sort((a, b) => a - b);
    setSelected(next);
    // Item participants are independent of the manual participant selection.
  };
  const lineTotal = item => item.line_total_idr ?? itemSubtotal(item) ?? '';
  const changeItem = (index, values) => {
    setSaveError(''); setTouched(true);
    if (!('participant_user_ids' in values)) { setReceiptReviewed(false); setRoundConfirmed(false); }
    setItems(old=>old.map((item,i)=>{
      if(i!==index) return item;
      const next={...item,...values};
      if ('quantity' in values || 'line_total_idr' in values) {
        const line=lineTotal(item);
        next.line_total_idr=values.line_total_idr ?? line;
        const qty=/^[1-9][0-9]{0,9}$/.test(String(next.quantity)) ? BigInt(next.quantity) : 0n;
        next.unit_price_idr=validMoneyInput(next.line_total_idr) && qty>0n && qty<=4294967295n && BigInt(next.line_total_idr)%qty===0n ? (BigInt(next.line_total_idr)/qty).toString() : '';
      }
      return next;
    }));
  };
  const addItem=()=>{setSaveError('');setTouched(true);setReceiptReviewed(false);setRoundConfirmed(false);setItems(old=>[...old,{name:'',quantity:'1',line_total_idr:'',unit_price_idr:'',participant_user_ids:[]}]);};
  const removeItem=index=>{setSaveError('');setTouched(true);setReceiptReviewed(false);setRoundConfirmed(false);setItems(old=>old.filter((_,i)=>i!==index));};
  const availableMembers = members.filter((member) => selected.includes(member.id));
  const chargeRows = useMemo(()=>chargeTypes.filter(type=>charges[type]!==undefined && charges[type]!=='').map(type=>({type,amount_idr:charges[type]})),[charges]);
  const chargeError = method==='item' && chargeRows.some(c=>c.type==='rounding' ? !/^(0|-?[1-9][0-9]{0,3})$/.test(c.amount_idr) || BigInt(c.amount_idr)<-1000n || BigInt(c.amount_idr)>1000n : !validMoneyInput(c.amount_idr)) ? 'Nominal biaya harus Rupiah bulat; pembulatan maksimal ±Rp1.000.' : '';
  const lineAmounts=items.map(lineTotal);
  const itemSum=items.length && lineAmounts.every(v=>validMoneyInput(v)) ? lineAmounts.reduce((sum,v)=>sum+BigInt(v),0n) : null;
  const calculatedTotal=method==='item' && itemSum!==null && !chargeError ? (itemSum+chargeRows.reduce((sum,c)=>sum+BigInt(c.amount_idr),0n)).toString() : '';
  const finalTotal=method==='item' ? calculatedTotal : details.total_amount_idr;
  const needsReference=Boolean(ocrDraft || details.total_amount_idr);
  const totalsMatch=validMoneyInput(calculatedTotal,{allowZero:false}) && (!needsReference || (validMoneyInput(details.total_amount_idr,{allowZero:false}) && calculatedTotal===details.total_amount_idr));
  // Show a candidate when the monetary difference is within bounds; only enable it for valid items.
  const roundingInvalidItems = items.flatMap((i, index) => (
    !i.name.trim() || i.name.trim().length > 255 ||
    !/^[1-9][0-9]{0,9}$/.test(String(i.quantity)) ||
    BigInt(i.quantity) > 4294967295n || !validMoneyInput(lineTotal(i)) ||
    itemSubtotal(i) !== lineTotal(i)) ? [index + 1] : []);
  const roundingSuggestion = useMemo(() => {
    if (method !== 'item' || !ocrDraft || chargeError ||
        ![undefined, '', '0'].includes(charges.rounding) || !items.length ||
        !validMoneyInput(calculatedTotal, {allowZero: false}) ||
        !validMoneyInput(details.total_amount_idr, {allowZero: false})) return null;
    const delta = BigInt(details.total_amount_idr) - BigInt(calculatedTotal);
    return delta !== 0n && delta >= -1000n && delta <= 1000n ? delta.toString() : null;
  }, [method, ocrDraft, chargeError, charges.rounding, items.length, calculatedTotal, details.total_amount_idr]);
  function confirmSuggestedRounding() {
    if (roundingSuggestion === null || roundingInvalidItems.length || saving || scanBusy) return;
    setCharges(previous => ({...previous, rounding: roundingSuggestion}));
    setRoundConfirmed(true); // The click is an explicit confirmation of this exact amount.
    setSaveError(''); setTouched(true);
    // Keep the separate full-receipt review requirement; never mark it as reviewed here.
  }
  const correctionError=method==='item' ? (chargeError || (!items.length || items.some(i=>!i.name.trim() || i.name.trim().length>255 || !/^[1-9][0-9]{0,9}$/.test(String(i.quantity)) || BigInt(i.quantity)>4294967295n || !validMoneyInput(lineTotal(i)) || itemSubtotal(i)!==lineTotal(i)) ? 'Isi nama, qty dan total per baris. Total harus dapat dibagi qty secara tepat; bila perlu pecah baris.' : '') || (!totalsMatch ? 'Total item dan biaya harus positif dan sama dengan total struk yang telah diperiksa.' : '') || (chargeRows.some(c=>c.type==='rounding' && c.amount_idr!=='0') && !roundConfirmed ? 'Konfirmasi pembulatan sesuai struk terlebih dahulu.' : '') || (ocrDraft && !receiptReviewed ? 'Periksa seluruh item, jumlah, harga, biaya dan total struk sebelum melanjutkan.' : '')) : '';
  const payload = useMemo(() => ({
    ...details, expense_date: expenseDate.iso, total_amount_idr:finalTotal,
    split_method: method,
    participant_user_ids: method === 'item' ? [...new Set(items.flatMap(i=>i.participant_user_ids))].sort((a,b)=>a-b) : selected,
    ...(method === 'item' ? { items: items.map(({name,quantity,unit_price_idr,participant_user_ids})=>({name,quantity,unit_price_idr,participant_user_ids})), additional_charges: chargeRows } : {}),
    ...(method === 'custom' ? { custom_allocations: selected.map((id) => ({ user_id: id, share_amount_idr: custom[id] ?? '' })) } : {}),
  }), [details, expenseDate.iso, finalTotal, method, selected, items, custom, chargeRows]);
  const editingForm = method==='item' ? step===1 : step===0;
  const detailsError = !details.description.trim() || details.description.trim().length>255 || !validMoneyInput(finalTotal,{allowZero:false}) || Boolean(expenseDateError) || !memberIds.includes(Number(details.paid_by_user_id)) ? 'Lengkapi nama, total, tanggal dan pembayar.' : '';
  const itineraryError = source==='itinerary' && (!activityDate || activityDate<trip.start_date || activityDate>trip.end_date || activitiesLoading || activitiesError || !details.itinerary_item_id || !activities.some(i=>Number(i.id)===Number(details.itinerary_item_id))) ? 'Pilih kegiatan itinerary yang tersedia.' : '';
  const draftError=editingForm ? (method==='item' ? correctionError || (items.some(i=>!i.participant_user_ids.length) ? 'Pilih minimal satu peserta pada setiap item.' : '') : method==='custom' ? (selected.length ? customDraftError(selected,members,custom,finalTotal) : 'Pilih minimal satu peserta pengeluaran.') : selected.length ? '' : 'Pilih minimal satu peserta pengeluaran.') : '';
  const shouldPreview = editingForm && !draftError && !detailsError && !itineraryError;
  useEffect(() => {
    if (!shouldPreview) {
      setPreview(null);
      setPreviewError('');
      setPreviewLoading(false);
      return;
    }
    let active = true;
    const controller = new AbortController();
    setPreview(null);
    setPreviewError('');
    setPreviewLoading(true);
    const timer = window.setTimeout(() => {
      previewSharedExpense(trip.id, payload, controller.signal)
        .then((result) => { if (active) { setPreview(result); setPreviewPayload(payload); } })
        .catch((error) => { if (active) setPreviewError(splitValidationMessage(error, members, selected)); })
        .finally(() => { if (active) setPreviewLoading(false); });
    }, 350);
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [payload, shouldPreview, trip.id]);

  function next() {
    setSaveError(''); setFieldErrors({}); setReviewError('');
    if (expenseDateError) {
      setFieldErrors({expense_date: expenseDateError});
      return;
    }

    if (detailsError) {setSaveError(method==='item' && correctionError ? correctionError : detailsError);return;}
    if (itineraryError) {setFieldErrors({itinerary_item_id:itineraryError});return;}
    if (draftError) {if(method==='item' && !receiptReviewed)setSaveError(draftError);return;}
    if (!preview || previewPayload!==payload || previewLoading || previewError) {
      if (!previewError) setSaveError('Tunggu sampai pembagian dari server selesai dihitung.');
      return;
    }
    setReviewOpen(true);
  }

  async function save() {
    if (!reviewOpen || detailsError || itineraryError || draftError || !preview || previewPayload !== payload || previewLoading || saving) return;
    setSaving(true); setSaveError(''); setReviewError(''); setFieldErrors({});
    try {
      const result = initialExpense
        ? await updateSharedExpense(trip.id, initialExpense.id, payload)
        : await createSharedExpense(trip.id, payload);
      setTouched(false);
      await onSaved(result);
    } catch (error) {
      const detail = describeHttpError(error, 'Tidak dapat menyimpan pengeluaran.');
      setReviewError(detail.status === 422 ? splitValidationMessage(error, members, selected) : detail.message);
      // No raw Laravel attribute names in end-user field messages.
      setFieldErrors({});
    } finally { setSaving(false); }
  }

  function cancel() {
    if (saving || scanBusy) return;
    if (touched) { setConfirmClose(true); return; }
    onClose();
  }

  function confirmDiscard() {
    setTouched(false);
    onClose();
  }

  return <section ref={wizardRef} aria-label={tr("Form pengeluaran bersama")} className="min-w-0 scroll-mt-28 space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="text-lg font-semibold">{initialExpense ? tr('Ubah pengeluaran bersama') : tr('Catat pengeluaran bersama')}</h3><p className="mt-1 text-xs text-[var(--muted)]">{initialExpense ? tr('Perubahan akan menghitung ulang item, alokasi, dan tagihan. Tidak bisa diubah setelah ada pengajuan pembayaran.') : tr('Catat biaya dan bagi tagihan dengan anggota perjalanan.')}</p></div><button type="button" className={secondaryButton} onClick={cancel} disabled={saving || scanBusy}><X size={16}/>{" " + tr("Tutup")}</button></div>
    {step>=0 && <h4 className="text-base font-semibold">{method==='item' ? (step===0?tr('Scan Bill'):tr('Periksa hasil scan')) : tr('Input Manual')}</h4>}
    {step===-1 && <div className="grid gap-3 sm:grid-cols-2"><p className="text-sm text-[var(--muted)] sm:col-span-2">{tr("Pilih cara mencatat pengeluaran.")}</p>{[{value:'equal',title:'Input Manual',detail:'Masukkan total dan bagi tagihan kepada anggota.',Icon:FilePenLine},{value:'item',title:'Scan Bill',detail:'Pindai struk dan bagi tagihan berdasarkan item.',Icon:ScanLine}].map(({value,title,detail,Icon})=><button key={value} type="button" aria-label={tr(title)} className="coastal-press flex w-full min-w-0 items-center gap-3 rounded-xl border border-[var(--border)] p-3 text-left hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--focus)]" onClick={()=>{setMethod(value);setStep(0);}}><span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--primary)]"><Icon size={23}/></span><span className="min-w-0 flex-1"><strong className="block">{tr(title)}</strong><span className="mt-1 block text-xs text-[var(--muted)]">{tr(detail)}</span></span><span aria-hidden="true">›</span></button>)}</div>}
    {step===0 && method==='item' && <div className="space-y-3"><ReceiptScanPanel tripId={trip.id} onDraft={acceptScan} onDirty={()=>setTouched(true)} onBusy={setScanBusy} hasDraft={Boolean(ocrDraft || initialExpense || items.some(i=>i.name || lineTotal(i)) || chargeRows.length)} onManual={(photo,existing)=>{if(!existing && photo) setReceiptPhoto(photo);setStep(1);setSaveError('');}} primaryButton={buttonClass} secondaryButton={secondaryButton}/></div>}
    {step===1 && method==='item' && <div className="min-w-0 space-y-3">
      <div className="flex min-w-0 items-start gap-3">{photoUrl && <button type="button" aria-label={tr("Perbesar foto struk")} onClick={()=>setShowPhoto(v=>!v)} className="shrink-0 rounded-lg focus-visible:outline-2"><img src={photoUrl} alt={tr("Thumbnail struk")} className="h-16 w-12 rounded-lg border border-[var(--border)] object-cover"/></button>}<div className="min-w-0 flex-1"><p className="break-words font-bold">{details.description || tr('Rincian struk pengeluaran')}</p><p className="mt-1 text-sm text-[var(--muted)]">{ocrDraft?tr(`${ocrDraft.items.length} item terdeteksi`):tr(`${items.length} item`)}</p>{photoUrl && <button type="button" className="mt-1 text-sm underline" onClick={()=>setShowPhoto(v=>!v)} aria-expanded={showPhoto}>{showPhoto?tr('Sembunyikan foto struk'):tr('Lihat foto struk')}</button>}</div></div>
      {photoUrl && showPhoto && <img src={photoUrl} alt={tr("Foto struk lengkap")} className="mx-auto max-h-[65vh] max-w-full rounded-xl object-contain"/>}
      <p className="flex items-start gap-2 text-sm text-[var(--muted)]"><ScanLine size={17} className="shrink-0"/>{tr("Periksa item dan pilih siapa yang memesannya.")}</p>
      <div ref={ocrDraft?itemListRef:null} className="flex scroll-mt-28 flex-wrap items-center justify-between gap-2"><h4 className="font-semibold">{tr("Daftar item")}</h4></div>
      {ocrDraft && ocrDraft.items.length===0 && <p role="status" className="text-sm text-amber-700 dark:text-amber-300">{tr("Item belum terbaca; masukkan item secara manual.")}</p>}
      <p className="text-xs text-[var(--muted)]">{tr("Jika jumlah pesanan tiap orang berbeda, pisahkan menjadi beberapa baris.")}</p>
      <div className="tf-receipt-item-list">
        {items.map((item,index)=><div key={index} className="tf-receipt-item-card">
          <div className="tf-receipt-item-fields">
            <label className="tf-receipt-item-name min-w-0"><span className="tf-receipt-item-label">{tr("Nama item")}</span><input aria-label={tr(`Nama item ${index+1}`)} value={item.name} onChange={e=>changeItem(index,{name:e.target.value})} className={`${fieldClass} tf-receipt-item-input tf-receipt-item-name-input`} maxLength={255} title={item.name}/></label>
            <label className="tf-receipt-item-qty min-w-0"><span className="tf-receipt-item-label">Qty</span><input aria-label={`Qty ${index+1}`} value={item.quantity} placeholder="?" inputMode="numeric" onChange={e=>changeItem(index,{quantity:e.target.value})} className={`${fieldClass} tf-receipt-item-input`}/></label>
            <label className="tf-receipt-item-total min-w-0"><span className="tf-receipt-item-label">{tr("Total (Rp)")}</span><input aria-label={tr(`Total (Rp) ${index+1}`)} value={lineTotal(item)} inputMode="numeric" onChange={e=>changeItem(index,{line_total_idr:e.target.value})} className={`${fieldClass} tf-receipt-item-input`}/></label>
            <button type="button" aria-label={tr(`Hapus item ${index+1}`)} disabled={items.length===1} className="tf-receipt-item-remove" onClick={()=>removeItem(index)}><Trash2 size={17}/></button>
          </div>
          <fieldset className="tf-receipt-item-participants"><legend className="sr-only">{tr("Peserta item") + " "}{index+1}</legend>
            <label className="tf-receipt-select-all"><input type="checkbox" checked={memberIds.length>0 && memberIds.every(id=>item.participant_user_ids.includes(id))} disabled={!memberIds.length} onChange={e=>changeItem(index,{participant_user_ids:e.target.checked?[...memberIds].sort((a,b)=>a-b):[]})}/><span>{language==='en'?'All':'Semua'}</span></label>
            <div className="tf-receipt-participant-chips">{members.map(member=><label key={member.id} className={`tf-receipt-participant-chip${item.participant_user_ids.includes(member.id)?' is-selected':''}`}><input type="checkbox" className="sr-only" checked={item.participant_user_ids.includes(member.id)} onChange={()=>changeItem(index,{participant_user_ids:item.participant_user_ids.includes(member.id)?item.participant_user_ids.filter(x=>x!==member.id):[...item.participant_user_ids,member.id].sort((a,b)=>a-b)})}/><span>{member.name}</span></label>)}</div>
            <span className="tf-receipt-participant-count" aria-live="polite">{item.participant_user_ids.length}/{members.length}<span className="sr-only"> {tr('peserta dipilih')}</span></span>
          </fieldset>
          {(!item.quantity || !validMoneyInput(item.unit_price_idr)) && <p className="col-span-full text-xs text-amber-700 dark:text-amber-300">{!item.quantity?tr('Qty belum terbaca — isi sesuai foto.'):tr('Periksa qty dan total; harga satuan harus Rupiah bulat.')}</p>}
        </div>)}
      </div>
      <div className="tf-receipt-list-footer border-b border-[var(--border)] pb-3">
        <button type="button" className={`${secondaryButton} coastal-press border border-[var(--border)]`} onClick={addItem}><Plus size={15}/>{" " + tr("Item")}</button>
        <div className="tf-receipt-subtotal"><p className="text-sm font-semibold">Subtotal</p><p className="font-bold">{itemSum===null?'—':formatIdr(itemSum)}</p></div>
      </div>
      {ocrWarnings.length>0 && <ul aria-label={tr("catatan OCR perlu diperiksa")} className="list-disc space-y-1 break-words rounded-xl border border-amber-500/40 py-2 pl-7 pr-3 text-xs text-amber-700 dark:text-amber-300">{ocrWarnings.map((w,i)=><li key={i}>{w}</li>)}</ul>}
      {ocrDraft?.lines?.length>0 && <details className="text-xs text-[var(--muted)]"><summary className="w-fit cursor-pointer underline focus-visible:outline-2">{tr("Teks asli OCR")}</summary><ul className="mt-2 max-h-60 overflow-auto break-words">{ocrDraft.lines.map((l,i)=><li key={i}>{l.text}</li>)}</ul></details>}
      <div className="tf-receipt-charges border-b border-[var(--border)] pb-3"><h4 className="font-semibold">{tr("Biaya tambahan")}</h4>{['service','tax','admin','rounding'].map(type=><div key={type} className="tf-receipt-charge-row"><div className="tf-receipt-charge-caption"><label htmlFor={`charge-${type}`} className="text-sm">{type==='tax'?tr('Pajak / PB1'):tr(chargeLabels[type])}</label>{ocrDraft?.additional_charges?.find(c=>c.type===type)?.raw_amount && <p className="tf-receipt-charge-hint text-xs text-[var(--muted)]">{tr("Nominal dari OCR:") + " "}{ocrDraft.additional_charges.find(c=>c.type===type).raw_amount}{" " + tr("— periksa dengan foto.")}</p>}</div><input id={`charge-${type}`} aria-label={`${chargeLabels[type]} (Rp)`} className={`${fieldClass} tf-receipt-charge-input`} inputMode={type==='rounding'?'text':'numeric'} placeholder={tr("0 / kosong")} value={charges[type]??''} onChange={e=>changeCharge(type,e.target.value)}/></div>)}
        <p className="text-xs text-[var(--muted)]">{tr("Biaya di luar harga item saja. Pembulatan maksimal ±Rp1.000; bukan diskon atau item yang hilang.")}</p>
        {charges.rounding && charges.rounding!=='0' && <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={roundConfirmed} onChange={e=>{setSaveError('');setRoundConfirmed(e.target.checked);setTouched(true);}}/>{" " + tr("Saya memastikan pembulatan sesuai struk, bukan item hilang atau diskon.")}</label>}
      </div>
      <div className="space-y-2"><p className="flex flex-wrap justify-between gap-2 font-bold"><span>{tr("Total pengeluaran")}</span><span>{chargeMoney(calculatedTotal)}</span></p><div className="grid grid-cols-[minmax(0,1fr)_minmax(6rem,9rem)] items-center gap-2"><label htmlFor="shared-total" className="text-sm">{ocrDraft?tr('Total pada struk (Rp)'):tr('Total acuan (Rp, opsional)')}</label><input id="shared-total" className={fieldClass} inputMode="numeric" value={details.total_amount_idr} onChange={e=>changeDetails('total_amount_idr',e.target.value)}/></div>
        {ocrDraft && <p className="text-xs text-[var(--muted)]">{tr("Total terbaca awal:") + " "}{money(ocrDraft.total_amount_idr)}</p>}
        {needsReference && <p className={`text-sm font-semibold ${totalsMatch?'text-green-700 dark:text-green-300':'text-amber-700 dark:text-amber-300'}`} role="status">{totalsMatch?tr('Total sesuai dengan acuan'):validMoneyInput(details.total_amount_idr) && /^-?[0-9]+$/.test(calculatedTotal)?tr(`Selisih ${BigInt(calculatedTotal)<BigInt(details.total_amount_idr)?'kurang':'lebih'} ${formatIdr(BigInt(calculatedTotal)<BigInt(details.total_amount_idr)?BigInt(details.total_amount_idr)-BigInt(calculatedTotal):BigInt(calculatedTotal)-BigInt(details.total_amount_idr))} — periksa kembali`):tr('Periksa total pada struk.')}</p>}
        {roundingSuggestion !== null && <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-sm">
          <p className="font-semibold">{tr("Kemungkinan pembulatan") + " "}{BigInt(roundingSuggestion)>0n?'+':''}{formatIdr(roundingSuggestion)}</p>
          <p className="text-[var(--muted)]">{tr("Periksa struk: selisih ini hanya boleh dicatat sebagai pembulatan jika bukan item hilang, diskon, atau biaya yang belum dimasukkan.")}</p>
          {roundingInvalidItems.length > 0 && <p className="text-amber-700" role="status">{language === 'en' ? 'Check name, quantity and line total for item(s):' : 'Periksa nama, qty dan total pada item:'} {roundingInvalidItems.join(', ')}. {language === 'en' ? 'Line total must be exactly divisible by quantity.' : 'Total harus dapat dibagi qty secara tepat.'}</p>}
          <button type="button" className={`${secondaryButton} coastal-press border border-[var(--border)]`} disabled={saving || scanBusy || roundingInvalidItems.length > 0} onClick={confirmSuggestedRounding}>{tr("Konfirmasi pembulatan") + " "}{BigInt(roundingSuggestion)>0n?'+':''}{formatIdr(roundingSuggestion)}</button>
        </div>}
      </div>
      {ocrDraft && <label className="flex items-start gap-2 rounded-xl border border-[var(--border)] p-3 text-sm"><input type="checkbox" checked={receiptReviewed} onChange={e=>{setSaveError('');setReceiptReviewed(e.target.checked);setTouched(true);}}/>{" " + tr("Saya telah memeriksa seluruh item, kuantitas, harga, biaya, diskon dan total terhadap struk asli.")}</label>}
    </div>}
    {((method!=='item' && step===0) || (method==='item' && step===1)) && <div className="grid gap-4 sm:grid-cols-2">{method==='item' && <h4 className="border-t border-[var(--border)] pt-4 font-bold sm:col-span-2">{tr("Detail pengeluaran")}</h4>}
      <div className="sm:col-span-2"><Field label={tr("Deskripsi pengeluaran")} htmlFor="shared-desc" error={fieldErrors.description}><input id="shared-desc" className={fieldClass} maxLength={255} value={details.description} onChange={(e) => changeDetails('description', e.target.value)} placeholder={tr("Contoh: Makan malam bersama")}/></Field></div>
      <Field label={tr("Kategori")} htmlFor="shared-category" error={fieldErrors.category}><select id="shared-category" className={fieldClass} value={details.category} onChange={(e) => changeDetails('category', e.target.value)}>{categories.map(({ value, label }) => <option key={value} value={value}>{tr(label)}</option>)}</select></Field>
      <Field label={tr("Tanggal pengeluaran sebenarnya (WIB)")} htmlFor="shared-date" error={fieldErrors.expense_date}><div className="mt-1">
          <DateInput
            id="shared-date"
            max={todayInWib()}
            value={details.expense_date}
            invalid={Boolean(fieldErrors.expense_date)}
            aria-describedby={fieldErrors.expense_date ? 'shared-date-error' : undefined}
            disabled={saving}
            calendarLabel={tr("Pilih tanggal")}
            onValueChange={(value) => {
              changeDetails('expense_date', value);
              setFieldErrors(old => ({...old, expense_date: undefined}));
            }}
          />
        </div></Field>
      {method!=='item' && <Field label={tr("Total (Rupiah bulat)")} htmlFor="shared-total" error={fieldErrors.total_amount_idr}><input id="shared-total" className={fieldClass} inputMode="numeric" value={details.total_amount_idr} onChange={(e) => changeDetails('total_amount_idr', e.target.value)} placeholder="100000"/></Field>}
      <Field label={tr("Pembayar awal")} htmlFor="shared-payer" error={fieldErrors.paid_by_user_id}><select id="shared-payer" className={fieldClass} value={details.paid_by_user_id} onChange={(e) => changeDetails('paid_by_user_id', Number(e.target.value))}>{members.map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}</select></Field>
      <fieldset className="sm:col-span-2 space-y-3">
        <legend className="text-sm font-semibold">{tr("Kegiatan itinerary") + " "}<span className="font-normal text-[var(--muted)]">{tr("(opsional)")}</span></legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${source === 'itinerary' ? 'border-[var(--text)] bg-[var(--surface-muted)]' : 'border-[var(--border)]'}`}>
            <input type="radio" name="shared-expense-source" value="itinerary" checked={source === 'itinerary'} onChange={() => changeSource('itinerary')} className="mt-1 accent-[var(--primary)]"/>
            <span><strong className="block">{tr("Dari itinerary")}</strong></span>
          </label>
          <label className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${source === 'other' ? 'border-[var(--text)] bg-[var(--surface-muted)]' : 'border-[var(--border)]'}`}>
            <input type="radio" name="shared-expense-source" value="other" checked={source === 'other'} onChange={() => changeSource('other')} className="mt-1 accent-[var(--primary)]"/>
            <span><strong className="block">{tr("Di luar itinerary")}</strong></span>
          </label>
        </div>
      </fieldset>
      {source === 'itinerary' && <div className="sm:col-span-2 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
        <Field label={tr("Tanggal kegiatan di itinerary")} htmlFor="shared-activity-date" error={fieldErrors.itinerary_item_id && activityDateError ? activityDateError : undefined}>
          <div className="mt-1">
            <DateInput
              id="shared-activity-date"
              min={trip.start_date}
              max={trip.end_date}
              value={activityDateDraft}
              onValueChange={changeActivityDate}
              invalid={Boolean(fieldErrors.itinerary_item_id && activityDateError)}
              aria-describedby={fieldErrors.itinerary_item_id && activityDateError ? 'shared-activity-date-error' : undefined}
              disabled={saving}
              calendarLabel={tr("Pilih tanggal")}
            />
          </div>
        </Field>
        <Field label={tr("Kegiatan itinerary")} htmlFor="shared-itinerary-item" error={!activityDateError ? fieldErrors.itinerary_item_id : undefined}>
          <select id="shared-itinerary-item" className={fieldClass} value={details.itinerary_item_id ?? ''} disabled={!activityDate || activitiesLoading || Boolean(activitiesError) || activities.length === 0} onChange={(e) => chooseActivity(e.target.value)}>
            <option value="">{tr("Pilih kegiatan")}</option>
            {activities.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </Field>
        <p className="text-xs text-[var(--muted)]">{tr("Estimasi biaya itinerary tidak mengubah nominal pengeluaran.")}</p>
        {activitiesLoading && <p role="status" className="text-xs text-[var(--muted)]">{tr("Memuat kegiatan itinerary…")}</p>}
        {activitiesError && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{tr(activitiesError)} <button type="button" className="underline" onClick={() => setActivityRetry((value) => value + 1)}>{tr("Coba lagi")}</button></p>}
        {activityDate && !activitiesLoading && !activitiesError && activities.length === 0 && <p className="text-xs text-[var(--muted)]">{tr("Tidak ada kegiatan pada tanggal ini. Pilih tanggal lain atau gunakan Di luar itinerary.")}</p>}
      </div>}
    </div>}
    {editingForm && <div className="space-y-4">
      {method!=='item' && <div className="space-y-3 border-t border-[var(--border)] pt-4"><h4 className="font-semibold">{tr("Pembagian pengeluaran")}</h4><label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" className="accent-[var(--primary)]" checked={method==='equal'} onChange={e=>setSplitMethod(e.target.checked?'equal':'custom')}/>{" " + tr("Bagi rata otomatis")}</label><Participants label={tr("Peserta pengeluaran")} members={members} chosen={selected} onToggle={toggleParticipant} onSelectAll={checked=>{setTouched(true);setSaveError('');setSelected(checked?[...memberIds].sort((a,b)=>a-b):[]);}}/></div>}
      {method === 'custom' && <fieldset className="space-y-3"><legend className="font-semibold">{tr("Nominal manual per peserta")}</legend>
        {availableMembers.map((member) => <Field key={member.id} label={tr(`Bagian ${member.name} (Rp)`)} htmlFor={`custom-${member.id}`}><input id={`custom-${member.id}`} inputMode="numeric" className={fieldClass} value={custom[member.id] ?? ''} placeholder="0" onChange={(e) => { setSaveError(''); setTouched(true); setCustom((old) => ({ ...old, [member.id]: e.target.value })); }}/></Field>)}
        <p className="text-sm font-semibold">{tr("Total alokasi manual:") + " "}{sumDraft(selected.map((id) => custom[id] ?? ''))}{" " + tr("/ total pengeluaran") + " "}{money(details.total_amount_idr)}</p>
      </fieldset>}
      {previewLoading && <p role="status" className="text-sm text-[var(--muted)]">{tr("Menghitung pembagian…")}</p>}
      {(previewError || (!detailsError && !itineraryError && draftError && (method!=='item' || receiptReviewed) && !saveError)) && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{tr("Alokasi belum valid:") + " "}{tr(previewError || draftError)}</p>}
      {preview && previewPayload===payload && !previewLoading && !draftError && !detailsError && !itineraryError && <div className="space-y-2 rounded-xl bg-[var(--surface-muted)] p-4 text-sm"><div className="flex justify-between gap-2 font-semibold"><span>{tr("Total pengeluaran")}</span><span>{money(finalTotal)}</span></div><ul className="divide-y divide-[var(--border)]">{preview.allocations.map(part=><li key={part.user_id} className="flex flex-wrap justify-between gap-2 py-2"><span>{members.find(m=>m.id===part.user_id)?.name ?? tr(`Anggota #${part.user_id}`)}</span><strong>{money(part.share_amount_idr)}</strong></li>)}</ul><p className="text-xs text-[var(--muted)]">{tr("Bagian pembayar sendiri:") + " "}{money(preview.payer_share_amount_idr)}{" " + tr("(bukan utang).")}</p></div>}
    </div>}
    {saveError && <p role="alert" className="rounded-xl border border-red-600/30 p-3 text-sm text-red-700 dark:text-red-300">{tr(saveError)}</p>}
    {step>=0 && <div className="grid grid-cols-1 gap-2 border-t border-[var(--border)] pt-4 sm:flex sm:flex-wrap">
      {!initialExpense && <button type="button" className={secondaryButton} disabled={saving || scanBusy} onClick={()=>{setSaveError('');if(step===0 && touched){cancel();return;}setStep(step===1?0:-1);}}><ArrowLeft size={16}/>{" " + tr(method==='item' && step===1 ? 'Pindai ulang struk' : 'Kembali')}</button>}
      {editingForm && <button type="button" className={`${buttonClass} flex-1`} onClick={next} disabled={saving || scanBusy || previewLoading}>{tr("Review & simpan")}</button>}
    </div>}
    <Modal wide open={reviewOpen} onClose={()=>{if(!saving)setReviewOpen(false);}} title={tr("Periksa sebelum simpan")} footer={<div className="flex min-w-0 flex-wrap gap-2"><button type="button" className={secondaryButton} disabled={saving} onClick={()=>setReviewOpen(false)}>{tr("Kembali koreksi")}</button><button type="button" className={`${buttonClass} flex-1`} disabled={saving || previewLoading || Boolean(detailsError || itineraryError || draftError) || !preview || previewPayload!==payload} onClick={save}>{saving?tr('Menyimpan…'):initialExpense?tr('Simpan perubahan pengeluaran'):tr('Simpan pengeluaran & tagihan')}</button></div>}>
      <div className="min-w-0 space-y-3"><div className="space-y-1 text-sm"><p className="font-semibold break-words">{details.description}</p><p>{details.expense_date} · {members.find(m=>m.id===Number(details.paid_by_user_id))?.name}{" " + tr("membayar")}</p><p className="text-xs text-[var(--muted)]">{source==='itinerary' ? activities.find(i=>Number(i.id)===Number(details.itinerary_item_id))?.title : tr('Di luar itinerary')}</p><p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-x border-transparent px-3 text-sm font-semibold"><span>{tr("Total pengeluaran")}</span><span className="ml-auto min-w-0 max-w-full break-words text-right text-lg tabular-nums">{money(finalTotal)}</span></p></div>{preview && previewPayload===payload && <AllocationBreakdown preview={preview} members={members} payerId={Number(details.paid_by_user_id)}/>}</div>
      {reviewError && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{tr(reviewError)}</p>}
    </Modal>
    <ConfirmDialog
      open={confirmClose}
      onClose={() => setConfirmClose(false)}
      onConfirm={confirmDiscard}
      title={tr("Buang perubahan yang belum disimpan?")}
      description={tr("Data yang kamu ubah pada formulir ini belum disimpan. Jika keluar, perubahan tersebut akan hilang.")}
      confirmLabel={tr("Ya, buang perubahan")}
      destructive
    />
  </section>;
}

function SavedExpenseDetails({ expense }) {
  const { t: tr } = useLanguage();
  return <div className="space-y-3 border-t border-[var(--border)] p-4 text-sm">
    <p>{tr("Pencatat:") + " "}<strong>{expense.created_by_name}</strong>{" " + tr("· Pembayar awal:") + " "}<strong>{expense.paid_by_name}</strong></p>
    <p>{tr("Metode:") + " "}<strong>{tr(methods.find((m) => m.value === expense.split_method)?.title)}</strong>{" " + tr("· Total alokasi:") + " "}<strong>{money(expense.total_allocated_idr)}</strong></p>
    <p>{tr("Sumber:") + " "}{expense.itinerary ? <strong>{tr("Dari itinerary —") + " "}{expense.itinerary.title} ({expense.itinerary.activity_date})</strong> : <span>{tr("Di luar itinerary")}</span>}</p>
    {expense.items.length > 0 && <div><h4 className="font-semibold">{tr("Rincian item")}</h4><ul>{expense.items.map((item) => <li key={item.id}>{item.name} ({item.quantity} × {money(item.unit_price_idr)})</li>)}</ul></div>}
    <ChargeBreakdown data={expense} names={new Map(expense.allocations.map(p=>[p.user_id,p.user_name]))}/>
    <h4 className="font-semibold">{tr("Bagian anggota")}</h4>
    <ul className="divide-y divide-[var(--border)]">{expense.allocations.map((part) => <li key={part.user_id} className="flex flex-wrap justify-between gap-2 py-2"><span>{part.user_name}{part.is_payer_share ? tr(' (pembayar, bukan utang)') : ''}</span><strong>{money(part.share_amount_idr)}</strong></li>)}</ul>
    <h4 className="font-semibold">{tr("Tagihan kepada") + " "}{expense.paid_by_name}</h4>
    {expense.bills.length ? <ul className="divide-y divide-[var(--border)]">{expense.bills.map((bill) => <li key={bill.id} className="flex flex-wrap justify-between gap-2 py-2"><span>{bill.debtor_name} — {tr(({unpaid:'Belum dibayar',pending_confirmation:'Menunggu konfirmasi',confirmed:'Terkonfirmasi',rejected:'Ditolak'})[bill.payment_status] ?? 'Status tidak diketahui')}</span><strong>{money(bill.amount_idr)}</strong></li>)}</ul> : <p>{tr("Tidak ada tagihan untuk dibayar.")}</p>}
    <p className="text-[var(--muted)]">{tr("Total kewajiban anggota lain:") + " "}{money(expense.total_bills_idr)}{tr(". Catat pembayaran melalui Keuangan → Tagihan & Pembayaran.")}</p>
  </div>;
}

// Dashboard totals are server aggregates, independent of the current history page.
const categoryColors = ['#49778c','#83b5bb','#d9b582','#a6a6c1','#83a78f','#c5949e','#aeb8c1','#c2ad91'];
const categoryIcons = {food_drink: Utensils, transport: Car, accommodation: BedDouble, shopping: ShoppingBag, entertainment: Ticket, tourism: Ticket};
function GroupFinanceSummary({ trip, view }) {
  const { t: tr, language } = useLanguage();
  const t = (id, en) => language === 'en' ? en : id;
  const summary = view?.summary;
  const base = `/app/trips/${trip.id}/finance`;
  const amount = (value) => /^\d+$/.test(String(value)) ? `Rp${BigInt(value).toLocaleString('id-ID')}` : '—';
  const total = summary && /^\d+$/.test(String(summary.total_idr)) ? BigInt(summary.total_idr) : 0n;
  const categories = (summary?.by_category ?? []).filter(row => /^\d+$/.test(String(row.total_idr)) && BigInt(row.total_idr)>0n)
    .map((row,index) => ({...row, label: tr(view.categories?.find(c=>c.value===row.category)?.label ?? 'Lainnya'), color: categoryColors[index % categoryColors.length], pct: total>0n ? Number(BigInt(row.total_idr)*10000n/total)/100 : 0}));
  const percentage = n => `${new Intl.NumberFormat(language==='en'?'en-US':'id-ID',{maximumFractionDigits:2}).format(n)}%`;
  let start = 0;
  const stops = categories.map((row,index) => {const from=start; start += row.pct; return `${row.color} ${from}% ${index===categories.length-1?100:start}%`;});
  const links = [
    {suffix:'bills',icon:ArrowUpRight,label:tr('Bayar tagihan'),desc:summary ? `${summary.outgoing_count} ${t('tagihan belum lunas','outstanding bills')}` : t('Lihat tagihan saya','View my bills'),value:amount(summary?.outgoing_idr)},
    {suffix:'status',icon:ArrowDownLeft,label:t('Tagihan yang saya terima','Bills owed to me'),desc:summary ? `${summary.incoming_count} ${t('tagihan belum lunas','outstanding bills')} · ${t('Lihat status perjalanan','View trip payment status')}` : t('Lihat status perjalanan','View trip payment status'),value:amount(summary?.incoming_idr)},
    {suffix:'incoming',icon:ClipboardCheck,label:tr('Konfirmasi masuk'),desc:t('Periksa bukti pembayaran anggota','Review members’ payment proofs'),value:summary ? `${summary.pending_incoming} ${t('menunggu','pending')}` : '—'},
    {suffix:'status',icon:History,label:tr('Riwayat & status'),desc:t('Pantau seluruh status pembayaran','Track all payment statuses'),value:null},
  ];
  return <>
    <section aria-label={t('Ringkasan pengeluaran kelompok','Group expense summary')} className="space-y-3 py-2">
      <div><p className="text-sm text-[var(--muted)]">{t('Total pengeluaran kelompok','Total group expenses')}</p><p className="mt-1 break-words text-3xl font-semibold tracking-tight tabular-nums text-[var(--primary)] sm:text-4xl">{amount(summary?.total_idr)}</p><p className="mt-1 text-xs text-[var(--muted)]">{view.pagination?.total ?? '—'} {t('transaksi','transactions')}</p></div>
      <div className="grid max-w-2xl grid-cols-2 gap-2 sm:gap-3">
        <div className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4">
          <p className="flex min-w-0 items-start justify-between gap-2 text-xs font-medium text-[var(--muted)] sm:text-sm"><span className="min-w-0 break-words">{t('Pengeluaran saya','My expenses')}</span><Wallet size={20} className="shrink-0 text-[var(--primary)]" aria-hidden="true"/></p>
          <p className="mt-2 break-words text-lg font-semibold tracking-tight tabular-nums sm:text-xl">{amount(summary?.own_share_idr)}</p>
        </div>
        <div className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4">
          <p className="flex min-w-0 items-start justify-between gap-2 text-xs font-medium text-[var(--muted)] sm:text-sm"><span className="min-w-0 break-words">{t('Yang saya talangi','Outstanding advances')}</span><HandCoins size={20} className="shrink-0 text-[var(--primary)]" aria-hidden="true"/></p>
          <p className="mt-2 break-words text-lg font-semibold tracking-tight tabular-nums sm:text-xl">{amount(summary?.incoming_idr)}</p>
        </div>
      </div>
      {!summary && <p className="text-xs text-[var(--muted)]">{t('Ringkasan belum tersedia. Muat ulang setelah pembaruan server.','Summary unavailable. Reload after updating the server.')}</p>}
    </section>
    <section aria-label={tr('Tagihan & Pembayaran')} className="space-y-2 border-t border-[var(--border)] pt-4">
      <h3 className="font-semibold">{tr('Tagihan & Pembayaran')}</h3>
      <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)]">{links.map(({suffix,icon:Icon,label,desc,value})=><Link key={label} to={`${base}/${suffix}`} className="flex min-h-14 min-w-0 items-center gap-3 rounded-xl p-3 hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--focus)] sm:p-4"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-muted)] text-[var(--primary)]"><Icon size={20} aria-hidden="true"/></span><span className="min-w-0 flex-1"><span className="block break-words text-sm font-medium">{label}</span><span className="block text-xs text-[var(--muted)]">{desc}</span></span>{value!==null && <strong className="max-w-[38%] break-words text-right text-sm tabular-nums">{value}</strong>}<ChevronRight size={16} className="shrink-0 text-[var(--muted)]" aria-hidden="true"/></Link>)}</div>
    </section>
    <section aria-label={t('Pengeluaran per kategori','Expenses by category')} className="space-y-3 border-t border-[var(--border)] pt-4">
      <h3 className="font-semibold">{t('Pengeluaran per kategori','Expenses by category')}</h3>
      {categories.length>0 && total>0n ? <>
        <div className="grid min-w-0 items-center gap-5 md:grid-cols-[minmax(180px,240px)_minmax(0,1fr)]">
          <div className="relative mx-auto aspect-square w-full max-w-[220px] rounded-full" style={{background:`conic-gradient(${stops.join(',')})`}} aria-hidden="true"><div className="absolute inset-[16%] flex min-w-0 flex-col items-center justify-center rounded-full bg-[var(--surface)] p-3 text-center"><span className="text-xs text-[var(--muted)]">{t('Total pengeluaran','Total expenses')}</span><strong className="max-w-full break-all text-base tabular-nums sm:text-lg">{amount(summary.total_idr)}</strong></div></div>
          <ul className="min-w-0 space-y-3">{categories.map(row=><li key={row.category} className="space-y-1"><div className="flex items-center gap-2 text-sm"><span className="size-2.5 shrink-0 rounded-full" style={{background:row.color}} aria-hidden="true"/><span className="min-w-0 flex-1 break-words">{row.label}</span><strong className="break-words text-right tabular-nums">{amount(row.total_idr)}</strong></div><div className="flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-muted)]"><div className="h-full rounded-full" style={{background:row.color,width:`${row.pct}%`}}/></div><span className="min-w-12 text-right text-xs tabular-nums text-[var(--muted)]">{percentage(row.pct)}</span></div></li>)}</ul>
        </div><p className="text-sm text-[var(--muted)]">{t('Pengeluaran terbesar:','Largest expense category:')} <strong className="text-[var(--text)]">{categories[0].label} ({percentage(categories[0].pct)})</strong></p>
      </> : <p className="text-sm text-[var(--muted)]">{summary ? t('Belum ada transaksi untuk divisualisasikan.','No transactions to visualize yet.') : t('Data kategori belum tersedia.','Category data unavailable.')}</p>}
    </section>
  </>;
}

export function SharedExpensesBoard({ trip, quickCreate = false, onQuickCreateHandled }) {
  const { t: tr, language } = useLanguage();
  const [page, setPage] = useState(1);
  const [view, setView] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [actionId, setActionId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    listSharedExpenses(trip.id, page, controller.signal).then((result) => {
      if (!controller.signal.aborted) setView(result);
    }).catch((e) => { if (!controller.signal.aborted) setError(describeHttpError(e, 'Gagal memuat pengeluaran bersama.').message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [trip.id, page, retry]);

  // The server's can_create flag remains authoritative for quick entry.
  useEffect(() => {
    if (!quickCreate || loading || error || !view) return;
    if (trip.status === 'active' && view.can_create) {
      if (actionId !== null || showForm || deleteTarget) return;
      setNotice(''); setEditingExpense(null); setShowForm(true);
    } else {
      setNotice(language==='en'?'You cannot record a shared expense in this trip.':'Kamu tidak dapat mencatat pengeluaran bersama di perjalanan ini.');
    }
    onQuickCreateHandled?.();
  }, [quickCreate, loading, error, view, trip.status, actionId, showForm, deleteTarget, language, onQuickCreateHandled]);

  async function saved(result) {
    const isEdit = Boolean(editingExpense);
    setShowForm(false);
    setEditingExpense(null);
    setDetail(null); setDetailId(null);
    setNotice(`Pengeluaran "${result.description}" berhasil ${isEdit ? 'diperbarui' : 'disimpan'}.`);
    setPage(1); setRetry((v) => v + 1);
  }

  async function beginEdit(id) {
    if (actionId || showForm) return;
    setActionId(id); setError(''); setNotice('');
    try {
      const current = await getSharedExpense(trip.id, id);
      if (!current.can_manage) {
        setError('Pengeluaran ini tidak dapat diedit. Periksa izin atau riwayat pembayarannya.'); return;
      }
      setEditingExpense(current); setShowForm(true);
    } catch (e) { setError(describeHttpError(e, 'Tidak dapat membuka pengeluaran untuk diedit.').message); }
    finally { setActionId(null); }
  }

  function requestDelete(expense) {
    if (actionId !== null || showForm) return;
    setError(''); setNotice('');
    setDeleteTarget(expense);
  }

  async function removeExpense() {
    if (!deleteTarget || actionId !== null || showForm) {
      throw new Error('Penghapusan tidak dapat dilanjutkan.');
    }
    const { id, description } = deleteTarget;
    setActionId(id); setError('');
    try {
      await deleteSharedExpense(trip.id, id);
      setDetail(null); setDetailId(null);
      setNotice(`Pengeluaran “${description}” beserta alokasi dan tagihan terkait berhasil dihapus.`);
      setPage(1); setRetry((v) => v + 1);
    } catch (e) {
      setError(describeHttpError(e, 'Gagal menghapus pengeluaran bersama.').message);
      throw e; // Keep confirmation open and show a failure notice.
    } finally {
      setActionId(null);
    }
  }

  async function openDetail(id) {
    if (detailId === id) { setDetailId(null); setDetail(null); return; }
    setDetailId(id); setDetail(null); setDetailError(''); setDetailLoading(true);
    try { setDetail(await getSharedExpense(trip.id, id)); }
    catch (e) { setDetailError(describeHttpError(e, 'Gagal memuat rincian.').message); }
    finally { setDetailLoading(false); }
  }

  if (loading && !view) return <p role="status">{tr("Memuat pengeluaran bersama…")}</p>;
  return <div className="min-w-0 space-y-4">
    <Link to={`/app/trips/${trip.id}`} className="inline-flex items-center gap-2 text-sm font-semibold hover:underline"><ArrowLeft size={16}/>{" " + tr("Detail perjalanan")}</Link>
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">{tr("Pengeluaran Bersama")}</h2><p className="mt-1 text-sm text-[var(--muted)]">{tr("Pengeluaran, alokasi, dan kewajiban anggota perjalanan kelompok.")}</p></div>
      <div className="flex flex-wrap gap-2">{error && <button type="button" className={secondaryButton} onClick={() => setRetry((v) => v + 1)}><RotateCcw size={16}/>{" " + tr("Coba lagi")}</button>}
        {view?.can_create && !showForm && <button type="button" className={buttonClass} onClick={() => { setNotice(''); setEditingExpense(null); setShowForm(true); }}><Plus size={16}/>{" " + tr("Catat pengeluaran")}</button>}
      </div>
    </div>
    {error && <div role="alert" className="rounded-xl border border-red-600/30 p-3 text-sm text-red-700 dark:text-red-300">{tr(error)}</div>}
    {notice && <div role="status" className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-sm font-semibold">{tr(notice)}</div>}
    {trip.status === 'ended' && <p className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm">{tr("Perjalanan berakhir: pengeluaran bersama hanya dapat dibaca. Tagihan lama tetap tersimpan.")}</p>}
    {view && showForm && <ExpenseWizard key={`${trip.id}-${editingExpense?.id ?? 'create'}`} trip={trip} members={view.members} categories={view.categories} initialExpense={editingExpense} onSaved={saved} onClose={() => { setShowForm(false); setEditingExpense(null); }}/>}
    {view && !showForm && <GroupFinanceSummary trip={trip} view={view}/>}
    <section aria-label={tr("Daftar pengeluaran bersama")} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
      <div className="flex items-center justify-between gap-2 p-4"><h3 className="font-semibold">{language==='en'?'Expense history':'Riwayat pengeluaran'}</h3><span className="text-xs text-[var(--muted)]">{language==='en'?'Newest first':'Terbaru'}</span></div>
      {view && view.expenses.length === 0 ? <p className="border-t border-[var(--border)] p-5 text-sm text-[var(--muted)]">{tr("Belum ada pengeluaran bersama yang tercatat.")}</p> :
      <ul className="divide-y divide-[var(--border)]">{(view?.expenses ?? []).map((expense) => { const CategoryIcon = categoryIcons[expense.category] ?? ReceiptText; return <li key={expense.id}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 max-[359px]:flex-col max-[359px]:items-stretch">
          <div className="flex min-w-0 flex-1 items-center gap-3 max-[359px]:w-full"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-muted)] text-[var(--primary)]"><CategoryIcon size={19} aria-hidden="true"/></span><div className="min-w-0"><p className="break-words font-semibold">{expense.description}</p><p className="mt-1 text-xs text-[var(--muted)]">{expense.expense_date} · {expense.paid_by_name}{" " + tr("membayar ·") + " "}{tr(methods.find((m) => m.value === expense.split_method)?.title)}</p>
            {expense.itinerary && <p className="mt-1 flex items-center gap-1 text-xs text-[var(--muted)]"><CalendarDays size={13} aria-hidden="true"/>{expense.itinerary.title} · {expense.itinerary.activity_date}</p>}</div></div>
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 max-[359px]:w-full max-[359px]:justify-end"><strong className="break-words text-sm tabular-nums max-[359px]:mr-auto">{money(expense.total_amount_idr)}</strong>
            {expense.can_manage && !showForm && <>
              <button type="button" className={secondaryButton} disabled={actionId !== null} onClick={() => beginEdit(expense.id)}><Pencil size={16}/>{" " + tr("Ubah")}</button>
              <button type="button" className={`${secondaryButton} text-[var(--danger-ink)]`} disabled={actionId !== null} onClick={() => requestDelete(expense)}><Trash2 size={16}/>{" " + tr("Hapus")}</button>
            </>}
            <button type="button" aria-expanded={detailId === expense.id} className={secondaryButton} onClick={() => openDetail(expense.id)}>{detailId === expense.id ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}{" " + tr("Rincian")}</button>
          </div>
        </div>
        {detailId === expense.id && <div>{detailLoading && <p role="status" className="p-4">{tr("Memuat rincian…")}</p>}{detailError && <p role="alert" className="p-4 text-red-700 dark:text-red-300">{tr(detailError)}</p>}{detail && <SavedExpenseDetails expense={detail}/>}</div>}
      </li>; })}</ul>}
    </section>
    {view?.pagination?.last_page > 1 && <nav aria-label={tr("Halaman pengeluaran")} className="flex flex-wrap items-center justify-between gap-3">
      <button type="button" className={secondaryButton} disabled={page <= 1} onClick={() => setPage((v) => v - 1)}>{tr("Sebelumnya")}</button>
      <span className="text-xs text-[var(--muted)]">{tr("Halaman") + " "}{page}{" " + tr("dari") + " "}{view.pagination.last_page}</span>
      <button type="button" className={secondaryButton} disabled={page >= view.pagination.last_page} onClick={() => setPage((v) => v + 1)}>{tr("Berikutnya")}</button>
    </nav>}
    <ConfirmDialog
      open={Boolean(deleteTarget)}
      onClose={() => { if (actionId === null) setDeleteTarget(null); }}
      onConfirm={removeExpense}
      title={tr("Hapus pengeluaran bersama?")}
      description={deleteTarget ? tr(`Pengeluaran “${deleteTarget.description}” (${money(deleteTarget.total_amount_idr)}) beserta seluruh alokasi dan tagihan terkait akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`) : ''}
      confirmLabel={tr("Ya, hapus pengeluaran")}
      destructive
    />
  </div>;
}
