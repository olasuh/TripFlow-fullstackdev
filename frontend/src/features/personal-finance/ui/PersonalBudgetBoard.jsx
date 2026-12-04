import { useLanguage } from "../../../shared/lib/i18n/language";
import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, ChartNoAxesColumn, CircleAlert, ClipboardList, Pencil, Plus, ReceiptText, RotateCcw, Trash2, Wallet } from 'lucide-react';
import { Link } from 'react-router';
import { addPersonalExpense, editPersonalExpense, getPersonalFinance, removePersonalExpense, savePersonalBudget } from '../../../entities/personal-finance/api/personalFinance';
import { getItinerary } from '../../../entities/itinerary/api/itinerary';
import { barPercent, formatIdr, usagePercent, validMoneyInput } from '../../../entities/personal-finance/model/money';
import { todayWib, tripDate } from '../../../entities/trip/model/types';
import { describeHttpError } from '../../../shared/api/client';
import { Button } from '../../../shared/ui/atoms/Button';
import { Input } from '../../../shared/ui/atoms/Input';
import { DateInput } from '../../../shared/ui/atoms/DateInput';
import { formatIsoDate, parseDateDraft } from '../../../shared/lib/dateInput';
import { Skeleton } from '../../../shared/ui/atoms/Skeleton';
import { FormField } from '../../../shared/ui/molecules/FormField';
import { Modal } from '../../../shared/ui/organisms/Modal';
import { ConfirmDialog } from '../../../shared/ui/organisms/ConfirmDialog';
import { useUnsavedChangesGuard } from '../../../shared/lib/useUnsavedChangesGuard';

const EMPTY = { description: '', category: 'other', expense_date: todayWib(), amount_idr: '', itinerary_item_id: null };
const dateText = (date, locale) => date ? tripDate(date, locale) : '';

function BudgetForm({ initial, onClose, onSave }) {
  const { t: tr, locale } = useLanguage();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [saving, setSaving] = useState(false);
  const dirty = value !== initial;
  useUnsavedChangesGuard(dirty && !saving, 'Perubahan anggaran belum disimpan. Tinggalkan halaman?');
  const close = () => { if (!saving && (!dirty || window.confirm(tr('Anggaran belum disimpan. Tutup formulir?')))) onClose(); };
  async function submit(event) {
    event.preventDefault();
    if (!validMoneyInput(value)) { setFieldError('Masukkan bilangan Rupiah bulat minimal 0 (maksimal 64-bit).'); return; }
    setSaving(true); setError(''); setFieldError('');
    try { await onSave(value); } catch (reason) {
      const details = describeHttpError(reason, 'Gagal menyimpan anggaran.');
      setError(details.message); setFieldError(details.errors.amount_idr ?? '');
    } finally { setSaving(false); }
  }
  return <Modal open onClose={close} title={tr("Tetapkan anggaran pribadi")} description={tr("Anggaran ini hanya milik akunmu. Rp0 diperbolehkan.")}>
    <form onSubmit={submit} className="min-w-0 space-y-4" noValidate>
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{tr(error)}</p>}
      <FormField id="personal-budget-amount" label={tr("Anggaran perjalanan (Rp)")} required error={fieldError} helper={tr("Gunakan angka tanpa titik atau koma. Contoh: 1500000.")}>
        <Input id="personal-budget-amount" type="text" inputMode="numeric" value={value} onChange={(e) => {setValue(e.target.value); setFieldError('');}} placeholder={tr("Contoh: 1500000")} invalid={Boolean(fieldError)} />
      </FormField>
      <div className="flex flex-wrap justify-end gap-2"><Button variant="ghost" onClick={close} disabled={saving}>{tr("Batal")}</Button><Button type="submit" loading={saving}>{tr("Simpan anggaran")}</Button></div>
    </form>
  </Modal>;
}

function ExpenseForm({ expense, categories, trip, onClose, onSave }) {
  const { t: tr, locale } = useLanguage();
  const initial = expense ? {
    description: expense.description, category: expense.category ?? 'other',
    expense_date: formatIsoDate(expense.expense_date), amount_idr: String(expense.amount_idr),
    itinerary_item_id: expense.itinerary_item_id ?? null,
  } : { ...EMPTY, expense_date: formatIsoDate(todayWib()) };
  const [fields, setFields] = useState(initial);
  const [source, setSource] = useState(initial.itinerary_item_id ? 'itinerary' : 'other');
  const initialActivityDate = formatIsoDate(
    expense?.itinerary?.activity_date ?? trip.start_date
  );

  const [activityDateDraft, setActivityDateDraft] = useState(initialActivityDate);

  const parsedActivityDate = parseDateDraft(activityDateDraft);

  const activityDate =
    parsedActivityDate.status === 'valid' &&
    parsedActivityDate.iso >= trip.start_date &&
    parsedActivityDate.iso <= trip.end_date
      ? parsedActivityDate.iso
      : null;

  const expenseDate = parseDateDraft(fields.expense_date);
  const [activities, setActivities] = useState([]);
  const [activitiesBusy, setActivitiesBusy] = useState(false);
  const [activitiesError, setActivitiesError] = useState('');
  const [retryActivities, setRetryActivities] = useState(0);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(fields) !== JSON.stringify(initial) ||
    activityDateDraft !== initialActivityDate ||
    source !== (initial.itinerary_item_id ? 'itinerary' : 'other');
  useUnsavedChangesGuard(dirty && !saving, 'Pengeluaran belum disimpan. Tinggalkan halaman?');

  useEffect(() => {
    if (source !== 'itinerary' || !activityDate) {
      setActivities([]);
      setActivitiesBusy(false);
      setActivitiesError('');
      return;
    }
    const controller = new AbortController();
    setActivities([]);
    setActivitiesBusy(true);
    setActivitiesError('');
    getItinerary(trip.id, activityDate, controller.signal)
      .then((items) => { if (!controller.signal.aborted) setActivities(items); })
      .catch((reason) => {
        if (!controller.signal.aborted) setActivitiesError(describeHttpError(reason, 'Gagal memuat kegiatan pada tanggal ini.').message);
      })
      .finally(() => { if (!controller.signal.aborted) setActivitiesBusy(false); });
    return () => controller.abort();
  }, [trip.id, source, activityDate, activityDateDraft, retryActivities]);

  const close = () => { if (!saving && (!dirty || window.confirm(tr('Perubahan pengeluaran belum disimpan. Tutup formulir?')))) onClose(); };
  function update(key, value) {
    setFields((old) => ({...old, [key]: value}));
    setErrors((old) => ({...old, [key]: undefined}));
  }
  function changeSource(nextSource) {
    setSource(nextSource);
    if (nextSource === 'other') update('itinerary_item_id', null);
  }
  function changeActivityDate(value) {
    setActivityDateDraft(value);
    setActivities([]);
    setActivitiesError('');
    setActivitiesBusy(false);
    update('itinerary_item_id', null);
  }
  function chooseActivity(value) {
    const id = value ? Number(value) : null;
    const selected = activities.find((item) => Number(item.id) === id);
    setFields((old) => ({
      ...old,
      itinerary_item_id: id,
      // Offer a sensible title only before the user types their own expense name.
      description: !expense && !old.description.trim() && selected ? selected.title : old.description,
    }));
    setErrors((old) => ({...old, itinerary_item_id: undefined}));
  }
  async function submit(event) {
    event.preventDefault();
    const next = {};
    if (!fields.description.trim()) next.description = 'Nama pengeluaran wajib diisi.';
    if (fields.description.trim().length > 255) next.description = 'Maksimal 255 karakter.';
    if (!categories.some((c) => c.value === fields.category)) next.category = 'Pilih kategori yang tersedia.';
    if (expenseDate.status === 'empty')
      next.expense_date = 'Tanggal pengeluaran wajib diisi.';
    else if (expenseDate.status === 'invalid' || expenseDate.iso > todayWib())
      next.expense_date = 'Tanggal wajib valid dan tidak di masa depan (WIB).';
    if (!validMoneyInput(fields.amount_idr, {allowZero:false})) next.amount_idr = 'Nominal harus Rupiah bulat lebih besar dari Rp0.';
    if (source === 'itinerary') {
      if (!activityDate || activityDate < trip.start_date || activityDate > trip.end_date) next.itinerary_item_id = 'Pilih tanggal kegiatan dalam rentang perjalanan.';
      else if (!fields.itinerary_item_id || !activities.some((item) => Number(item.id) === Number(fields.itinerary_item_id))) next.itinerary_item_id = 'Pilih kegiatan itinerary yang tersedia.';
    }
    if (Object.keys(next).length) { setErrors(next); return; }
    setSaving(true); setError(''); setErrors({});
    try {
      await onSave({
        ...fields,
        expense_date: expenseDate.iso,
        description: fields.description.trim(),
        itinerary_item_id: source === 'itinerary' ? Number(fields.itinerary_item_id) : null,
      });
    } catch (reason) {
      const result = describeHttpError(reason, 'Pengeluaran gagal disimpan.');
      setError(result.message); setErrors(result.errors);
    } finally { setSaving(false); }
  }

  return <Modal wide open onClose={close} title={expense ? tr('Ubah pengeluaran') : tr('Tambah pengeluaran')} description={tr("Kaitkan transaksi dengan itinerary jika ada, atau catat pengeluaran spontan di luar jadwal.")}>
    <form onSubmit={submit} className="min-w-0 space-y-4 sm:space-y-3" noValidate>
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{tr(error)}</p>}
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">{tr("Sumber pengeluaran")}</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-sm transition-colors sm:py-2 ${source === 'itinerary' ? 'border-[var(--primary)] bg-[var(--surface-muted)]' : 'border-[var(--border)]'}`}>
            <input type="radio" name="expense-source" value="itinerary" checked={source === 'itinerary'} onChange={() => changeSource('itinerary')} className="mt-0.5 accent-[var(--primary)]" />
            <span><span className="block font-semibold">{tr("Dari itinerary")}</span><span className="mt-1 block text-xs text-[var(--muted)]">{tr("Pilih tanggal dan kegiatan")}</span></span>
          </label>
          <label className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-sm transition-colors sm:py-2 ${source === 'other' ? 'border-[var(--primary)] bg-[var(--surface-muted)]' : 'border-[var(--border)]'}`}>
            <input type="radio" name="expense-source" value="other" checked={source === 'other'} onChange={() => changeSource('other')} className="mt-0.5 accent-[var(--primary)]" />
            <span><span className="block font-semibold">{tr("Di luar itinerary")}</span><span className="mt-1 block text-xs text-[var(--muted)]">{tr("Parkir, jajan spontan, dan lainnya")}</span></span>
          </label>
        </div>
      </fieldset>
      {source === 'itinerary' && <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3">
        <FormField id="expense-activity-date" label={tr("Tanggal kegiatan di itinerary")} required error={errors.itinerary_item_id && (!activityDate || activityDate < trip.start_date || activityDate > trip.end_date) ? errors.itinerary_item_id : undefined}>
          <DateInput
            id="expense-activity-date"
            min={trip.start_date}
            max={trip.end_date}
            value={activityDateDraft}
            onValueChange={changeActivityDate}
            invalid={Boolean(errors.itinerary_item_id && !activityDate)}
            disabled={saving}
            calendarLabel={tr("Pilih tanggal")}
          />
        </FormField>
        <FormField id="expense-itinerary-item" label={tr("Kegiatan itinerary")} required error={activityDate ? errors.itinerary_item_id : undefined} helper={tr("Hanya kegiatan dari perjalanan ini. Tanggal pembayaran diatur terpisah di bawah.")}>
          <select id="expense-itinerary-item" value={fields.itinerary_item_id ?? ''} onChange={(e)=>chooseActivity(e.target.value)} disabled={!activityDate || activitiesBusy || Boolean(activitiesError) || !activities.length} className="min-h-11 w-full min-w-0 rounded-xl border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm focus-visible:outline-2 focus-visible:outline-[var(--focus)] disabled:opacity-60">
            <option value="">{tr("Pilih kegiatan")}</option>
            {activities.map((item)=><option key={item.id} value={item.id}>{item.start_time?.slice(0,5)} — {item.title}{item.location ? ` · ${item.location}` : ''}</option>)}
          </select>
        </FormField>
        {activitiesBusy && <p role="status" className="text-xs text-[var(--muted)]">{tr("Memuat kegiatan pada") + " "}{dateText(activityDate, locale)}…</p>}
        {!activitiesBusy && activitiesError && <div role="alert" className="text-sm"><p>{tr(activitiesError)}</p><Button type="button" variant="outline" size="sm" onClick={()=>setRetryActivities((x)=>x+1)}>{tr("Coba lagi")}</Button></div>}
        {activityDate && !activitiesBusy && !activitiesError && activities.length === 0 && <p className="text-xs text-[var(--muted)]">{tr("Tidak ada kegiatan pada") + " "}{dateText(activityDate, locale)}{tr(". Pilih tanggal lain atau pilih “Di luar itinerary”.")}</p>}
      </div>}
      <FormField id="expense-description" label={tr("Nama pengeluaran")} required error={errors.description} helper={tr("Contoh: Makan siang di Bu Inem, tiket museum, atau parkir.")}>
        <Input id="expense-description" maxLength={255} value={fields.description} onChange={(e)=>update('description',e.target.value)} placeholder={tr("Contoh: Makan siang")} invalid={Boolean(errors.description)}/>
      </FormField>
      <div className="grid min-w-0 gap-4 sm:grid-cols-2 sm:items-start sm:gap-3">
        <FormField id="expense-category" label={tr("Kategori")} error={errors.category} helper={tr("Opsional — pilih Lainnya bila tidak sesuai kategori lain.")}>
          <select id="expense-category" className="min-h-11 w-full rounded-xl border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm focus-visible:outline-2 focus-visible:outline-[var(--focus)]" value={fields.category} onChange={(e)=>update('category',e.target.value)}>
            {categories.map((category)=><option key={category.value} value={category.value}>{tr(category.label)}</option>)}
          </select>
        </FormField>
        <FormField id="expense-date" label={tr("Tanggal pengeluaran sebenarnya (WIB)")} required error={errors.expense_date} helper={tr("Tanggal uang dibayarkan, tidak harus sama dengan tanggal kegiatan.")}>
          <DateInput
            id="expense-date"
            max={todayWib()}
            value={fields.expense_date}
            onValueChange={(value) => update('expense_date', value)}
            invalid={Boolean(errors.expense_date)}
            disabled={saving}
            calendarLabel={tr("Pilih tanggal")}
          />
        </FormField>
      </div>
      <FormField id="expense-amount" label={tr("Nominal (Rp)")} required error={errors.amount_idr} helper={tr("Bilangan bulat lebih besar dari Rp0; tanpa titik atau koma. Tidak otomatis memakai estimasi itinerary.")}>
        <Input id="expense-amount" type="text" inputMode="numeric" value={fields.amount_idr} onChange={(e)=>update('amount_idr',e.target.value)} placeholder={tr("Contoh: 75000")} invalid={Boolean(errors.amount_idr)} />
      </FormField>
      <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border)] pt-3"><Button variant="ghost" disabled={saving} onClick={close}>{tr("Batal")}</Button><Button type="submit" loading={saving}>{expense ? tr('Simpan perubahan') : tr('Simpan pengeluaran')}</Button></div>
    </form>
  </Modal>;
}

function StatCard({ label, value, Icon, hint, danger = false }) {
  const { t: tr, locale } = useLanguage();
  return <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,auto)] items-start gap-x-3 gap-y-1 border-b border-[var(--border)] py-3 last:border-b-0 max-[359px]:grid-cols-1 sm:grid-cols-1 sm:rounded-2xl sm:border sm:last:border-b sm:bg-[var(--surface)] sm:p-4">
    <div className="flex min-w-0 items-center gap-2"><span className="text-sm text-[var(--muted)]">{tr(label)}</span><Icon size={18} className="text-[var(--muted)]" aria-hidden="true" /></div>
    <p className={`min-w-0 break-all text-xl font-semibold tabular-nums tracking-tight max-w-[9rem] text-right max-[359px]:max-w-none max-[359px]:text-left sm:max-w-none sm:text-left sm:text-2xl ${danger ? 'text-red-700 dark:text-red-300' : ''}`}>{value}</p>
    {hint && <p className="text-xs text-[var(--muted)] col-span-2 max-[359px]:col-span-1 sm:col-span-1">{tr(hint)}</p>}
  </div>;
}

export function PersonalBudgetBoard({ trip, quickCreate = false, onQuickCreateHandled }) {
  const { t: tr, locale, language } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [operationError, setOperationError] = useState('');
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [expenseForm, setExpenseForm] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const legacyGroup = trip.trip_type === 'group';
  const active = trip.status === 'active' && trip.trip_type === 'personal';
  const base = `/app/trips/${trip.id}/finance`;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setData(null);
    getPersonalFinance(trip.id, controller.signal)
      .then((value) => { if (!controller.signal.aborted) setData(value); })
      .catch((reason) => { if (!controller.signal.aborted) setError(describeHttpError(reason, 'Gagal memuat keuangan pribadimu.').message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [trip.id, refresh]);

  // Only the existing writable board can open a quick-create form.
  useEffect(() => {
    if (!quickCreate || loading || error || !data) return;
    if (active && !busy && !expenseForm && !budgetOpen && !deleting) {
      setExpenseForm({mode:'create'});
    } else if (!active) {
      setOperationError(language==='en'?'This trip is read-only.':'Perjalanan ini hanya dapat dilihat.');
    } else return;
    onQuickCreateHandled?.();
  }, [quickCreate, loading, error, data, active, busy, expenseForm, budgetOpen, deleting, language, onQuickCreateHandled]);

  async function savedBudget(amount) {
    if (!active) throw new Error(tr("Perjalanan ini hanya dapat dilihat."));
    setBusy(true);
    try {
      const result = await savePersonalBudget(trip.id, amount);
      setData(result); setBudgetOpen(false); setOperationError('');
    } finally { setBusy(false); }
  }
  async function savedExpense(payload) {
    if (!active) throw new Error(tr("Perjalanan ini hanya dapat dilihat."));
    setBusy(true);
    try {
      if (expenseForm?.id) await editPersonalExpense(trip.id, expenseForm.id, payload);
      else await addPersonalExpense(trip.id, payload);
      setExpenseForm(null); setOperationError(''); setRefresh((n)=>n+1);
    } finally { setBusy(false); }
  }
  async function deleteExpense() {
    if (!active || !deleting) return;
    setBusy(true);
    try { await removePersonalExpense(trip.id, deleting.id); setDeleting(null); setOperationError(''); setRefresh((n)=>n+1); }
    catch (reason) { setOperationError(describeHttpError(reason, 'Gagal menghapus pengeluaran.').message); throw reason; }
    finally { setBusy(false); }
  }

  return <section className="min-w-0 space-y-4 sm:space-y-5" aria-label={tr("Keuangan pribadi")}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><Link to={trip.trip_type === 'personal' ? `/app/trips/${trip.id}` : base} className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)]"><ArrowLeft size={16}/> {trip.trip_type === 'personal' ? tr('Detail perjalanan') : tr('Ringkasan Keuangan')}</Link><h2 className="mt-3 text-lg font-semibold">{tr("Anggaran & pengeluaran pribadi")}</h2><p className="mt-1 text-sm text-[var(--muted)]">{tr("Hanya data akunmu yang ditampilkan.")}</p></div>
      {active && <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>setBudgetOpen(true)}><Pencil size={16}/>{" " + tr("Atur anggaran")}</Button><Button disabled={busy} onClick={()=>setExpenseForm({mode:'create'})}><Plus size={16}/>{" " + tr("Tambah pengeluaran")}</Button></div>}
    </div>
    {!active && <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-sm">{tr(legacyGroup ? "Riwayat pribadi lama hanya dapat dilihat. Gunakan Pengeluaran Bersama untuk mencatat biaya perjalanan kelompok." : "Perjalanan berakhir: anggaran dan pengeluaran pribadi hanya dapat dilihat, tidak dapat diubah.")}</p>}
    {operationError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{tr(operationError)}</p>}
    {loading && <div role="status" aria-label={tr("Memuat keuangan pribadi")} className="grid gap-4 sm:grid-cols-3"><Skeleton className="h-32 rounded-2xl"/><Skeleton className="h-32 rounded-2xl"/><Skeleton className="h-32 rounded-2xl"/></div>}
    {!loading && error && <div role="alert" className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6"><p>{tr(error)}</p><Button variant="outline" onClick={()=>setRefresh((n)=>n+1)}><RotateCcw size={16}/>{" " + tr("Coba lagi")}</Button></div>}
    {!loading && data && <>
      <div className="grid min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 sm:grid-cols-3 sm:gap-3 sm:border-0 sm:bg-transparent sm:px-0">
        <StatCard label={tr("Anggaran")} value={formatIdr(data.summary.budget_idr)} hint={!data.budget.is_set ? tr('Belum ditetapkan') : tr('Batas yang kamu atur')} Icon={Wallet}/>
        <StatCard label={tr("Total pengeluaran")} value={formatIdr(data.summary.spent_idr)} hint={tr(`${data.summary.expense_count} transaksi`)} Icon={ReceiptText}/>
        <StatCard label={tr("Sisa anggaran")} value={formatIdr(data.summary.remaining_idr)} hint={!data.budget.is_set ? tr('Tetapkan anggaran untuk mulai memantau') : data.summary.over_budget ? tr('Pengeluaran melebihi anggaran') : tr('Sisa yang tersedia')} Icon={data.summary.over_budget ? CircleAlert : ChartNoAxesColumn} danger={data.budget.is_set && data.summary.over_budget}/>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label={tr("Penggunaan anggaran")}>
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{tr("Penggunaan anggaran")}</h3><span className="text-sm font-semibold">{data.budget.is_set ? `${usagePercent(data.summary.spent_idr, data.summary.budget_idr)}%` : tr('Belum ditetapkan')}</span></div>
          <div role="progressbar" aria-label={tr("Penggunaan anggaran")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={data.budget.is_set ? Number(BigInt(usagePercent(data.summary.spent_idr, data.summary.budget_idr)) > 100n ? 100n : BigInt(usagePercent(data.summary.spent_idr, data.summary.budget_idr))) : 0} className="mt-4 h-3 overflow-hidden rounded-full bg-[var(--surface-muted)]">
            <div className="h-full rounded-full bg-[var(--primary)] transition-[width]" style={{width: data.budget.is_set ? `${Number(BigInt(usagePercent(data.summary.spent_idr, data.summary.budget_idr)) > 100n ? 100n : BigInt(usagePercent(data.summary.spent_idr, data.summary.budget_idr)))}%` : '0%'}}/>
          </div>
          <p className="mt-3 text-sm text-[var(--muted)]">{!data.budget.is_set ? tr('Atur anggaran pribadi terlebih dahulu.') : data.summary.over_budget ? tr('Anggaran telah terlampaui. Pengeluaran tetap tercatat.') : data.summary.expense_count === 0 ? tr('Belum ada pengeluaran yang dicatat.') : tr(`${formatIdr(data.summary.spent_idr)} dari ${formatIdr(data.summary.budget_idr)} telah digunakan.`)}</p>
        </section>
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label={tr("Pengeluaran per kategori")}>
          <h3 className="font-semibold">{tr("Pengeluaran per kategori")}</h3>
          {data.summary.expense_count === 0 ? <p className="mt-4 text-sm text-[var(--muted)]">{tr("Belum ada transaksi untuk divisualisasikan.")}</p> : <div className="mt-4 space-y-3">{data.by_category.filter((row)=>BigInt(row.total_idr) > 0n).map((row)=><div key={row.category}>
            <div className="flex flex-wrap justify-between gap-3 text-sm"><span className="font-medium">{tr(row.label)}</span><span className="text-[var(--muted)]">{formatIdr(row.total_idr)}</span></div>
            <div className="mt-1 h-2 rounded-full bg-[var(--surface-muted)]"><div className="h-full rounded-full bg-[var(--primary)]" style={{width:`${barPercent(row.total_idr, data.summary.spent_idr)}%`}}/></div>
          </div>)}</div>}
        </section>
      </div>
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-4" aria-label={tr("Daftar transaksi pribadi")}>
        <div className="flex items-center justify-between gap-3"><div><h3 className="text-base font-semibold">{tr("Transaksi pribadi")}</h3><p className="mt-1 text-sm text-[var(--muted)]">{tr("Riwayat pengeluaran untuk perjalanan ini.")}</p></div><ClipboardList size={21} className="text-[var(--muted)]"/></div>
        {data.expenses.length === 0 ? <div className="mt-5 rounded-xl border border-dashed border-[var(--border)] p-4 text-center"><ReceiptText className="mx-auto text-[var(--muted)]"/><p className="mt-3 font-semibold">{tr("Belum ada pengeluaran")}</p><p className="mt-1 text-sm text-[var(--muted)]">{tr("Transaksi pribadi akan muncul di sini setelah dicatat.")}</p></div> : <ul aria-label={tr("Riwayat transaksi pribadi")} className="mt-3 divide-y divide-[var(--border)]">
          {data.expenses.map((item) => <li key={item.id} className="grid min-w-0 grid-cols-1 gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,auto)] sm:items-center sm:gap-4">
            <div className="min-w-0 space-y-1">
              <p className="break-words text-sm font-semibold">{item.description}</p>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 break-words text-xs text-[var(--muted)]"><span>{tripDate(item.expense_date, locale)}</span><span aria-hidden="true">·</span><span>{tr(data.categories.find((c)=>c.value===item.category)?.label ?? 'Lainnya')}</span></p>
              {item.itinerary && <p className="flex min-w-0 items-start gap-1 break-words text-xs text-[var(--muted)]"><CalendarDays size={13} className="mt-0.5 shrink-0" aria-hidden="true"/><span className="min-w-0 break-words">{item.itinerary.title} · {dateText(item.itinerary.activity_date, locale)}</span></p>}
            </div>
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 sm:justify-end">
              <p className="min-w-0 max-w-full break-words text-sm font-semibold tabular-nums">{formatIdr(item.amount_idr)}</p>
              {active && <div className="flex shrink-0 gap-1"><Button variant="ghost" size="sm" className="min-w-11 px-2" disabled={busy} onClick={()=>setExpenseForm(item)} aria-label={tr(`Ubah ${item.description}`)}><Pencil size={15}/></Button><Button variant="dangerGhost" size="sm" className="min-w-11 px-2" disabled={busy} onClick={()=>setDeleting(item)} aria-label={tr(`Hapus ${item.description}`)}><Trash2 size={15}/></Button></div>}
            </div>
          </li>)}
        </ul>}
      </section>
    </>}
    {active && budgetOpen && data && <BudgetForm key={data.budget.amount_idr} initial={data.budget.amount_idr} onClose={()=>setBudgetOpen(false)} onSave={savedBudget}/>}
    {active && expenseForm && data && <ExpenseForm key={expenseForm.id ?? 'new'} expense={expenseForm.mode === 'create' ? null : expenseForm} categories={data.categories} trip={trip} onClose={()=>setExpenseForm(null)} onSave={savedExpense}/>}
    {active && deleting && <ConfirmDialog open title={tr("Hapus pengeluaran?")} description={tr(`Pengeluaran “${deleting.description}” akan dihapus dari catatan pribadimu.`)} confirmLabel={tr("Ya, hapus")} destructive onClose={()=>setDeleting(null)} onConfirm={deleteExpense}/>}
  </section>;
}
