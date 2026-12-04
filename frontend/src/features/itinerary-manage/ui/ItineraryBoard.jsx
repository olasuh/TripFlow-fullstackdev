import { useLanguage } from "../../../shared/lib/i18n/language";
import { useEffect, useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { addItineraryItem, editItineraryItem, getItinerary, getItineraryCalendar, orderItineraryItems, removeItineraryItem, setItineraryCompletion } from '../../../entities/itinerary/api/itinerary';
import { ActivityCard } from '../../../entities/itinerary/ui/ActivityCard';
import { ActivityForm } from './ActivityForm';
import { ItineraryCalendar } from './ItineraryCalendar';
import { weekMonths } from '../lib/week';
import { describeHttpError } from '../../../shared/api/client';
import { Button } from '../../../shared/ui/atoms/Button';
import { EmptyState } from '../../../shared/ui/molecules/EmptyState';
import { ConfirmDialog } from '../../../shared/ui/organisms/ConfirmDialog';

function labelDay(date, locale) {
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${date}T12:00:00Z`));
}

export function ItineraryBoard({ trip }) {
  const { t: tr, locale } = useLanguage();
  const [selectedDate, setSelectedDate] = useState(trip.start_date);
  const [items, setItems] = useState([]);
  const [calendar, setCalendar] = useState(null);
  const [calendarRefresh, setCalendarRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [operationError, setOperationError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const months = weekMonths(selectedDate, trip).join(',');
  const calendarKey = `${trip.id}:${months}:${refresh}:${calendarRefresh}`;
  const currentCalendar = calendar?.key === calendarKey ? calendar : null;
  const active = trip.status === 'active';
  const canManage = Boolean(trip.is_owner && active);

  useEffect(() => {
    const controller = new AbortController();
    setItems([]);
    setLoading(true);
    setError('');
    getItinerary(trip.id, selectedDate, controller.signal)
      .then((result) => { if (!controller.signal.aborted) setItems(result); })
      .catch((reason) => { if (!controller.signal.aborted) setError(describeHttpError(reason, 'Gagal memuat kegiatan.').message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [trip.id, selectedDate, refresh]);

  useEffect(() => {
    const controller = new AbortController();
    setCalendar(null);
    Promise.all(months.split(',').filter(Boolean).map(async month => {
      const summary = await getItineraryCalendar(trip.id, month, controller.signal);
      if (summary?.month !== month || !Array.isArray(summary.days)) throw new Error('Invalid calendar response');
      return summary;
    }))
      .then(summaries => { if (!controller.signal.aborted) setCalendar({ key: calendarKey, summaries, error: '' }); })
      .catch(reason => { if (!controller.signal.aborted) setCalendar({ key: calendarKey, summaries: null, error: describeHttpError(reason, 'Gagal memuat kalender.').message }); });
    return () => controller.abort();
  }, [trip.id, months, calendarKey]);

  function chooseDate(date) {
    if (date >= trip.start_date && date <= trip.end_date) {
      setOperationError('');
      setSelectedDate(date);
    }
  }
  async function saveActivity(payload) {
    if (!active) return;
    if (editing) await editItineraryItem(trip.id, editing.id, payload);
    else await addItineraryItem(trip.id, payload);
    setShowForm(false);
    setEditing(null);
    setOperationError('');
    if (payload.activity_date !== selectedDate) chooseDate(payload.activity_date);
    setRefresh((n) => n + 1);
  }
  async function deleteActivity() {
    if (!canManage || !deleting) return;
    setBusy(true);
    try {
      await removeItineraryItem(trip.id, deleting.id);
      setRefresh((n) => n + 1);
      setOperationError('');
    } catch (reason) {
      setOperationError(describeHttpError(reason, 'Kegiatan gagal dihapus.').message);
      throw reason;
    } finally { setBusy(false); }
  }
  async function markCompleted(item, completed) {
    if (!active || busy) return;
    setBusy(true);
    setOperationError('');
    try {
      const saved = await setItineraryCompletion(trip.id, item.id, completed);
      setItems((previous) => previous.map((entry) => entry.id === item.id
        ? { ...entry, is_completed: Boolean(saved.is_completed) } : entry));
      setCalendarRefresh((n) => n + 1);
    } catch (reason) {
      setOperationError(describeHttpError(reason, 'Status kegiatan gagal diperbarui.').message);
    } finally {
      setBusy(false);
    }
  }
  async function moveActivity(item, offset) {
    if (!canManage || busy) return;
    const index = items.findIndex((entry) => entry.id === item.id);
    const target = index + offset;
    if (index < 0 || target < 0 || target >= items.length) return;
    const ids = items.map((entry) => entry.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setBusy(true);
    setOperationError('');
    try { await orderItineraryItems(trip.id, selectedDate, ids); setRefresh((n) => n + 1); }
    catch (reason) { setOperationError(describeHttpError(reason, 'Urutan kegiatan gagal disimpan.').message); }
    finally { setBusy(false); }
  }

  return <section aria-label={tr("Itinerary perjalanan")} className="min-w-0 space-y-3 sm:space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h2 className="text-xl font-semibold sm:text-[22px]">Itinerary</h2><p className="mt-1 text-sm text-[var(--muted)]">{tr("Kegiatan berdasarkan hari, waktu WIB.")}</p></div>
      {active && <Button onClick={() => { setEditing(null); setShowForm(true); }}><Plus size={17} />{" " + tr("Tambah kegiatan")}</Button>}
    </div>
    <ItineraryCalendar
      trip={trip}
      selectedDate={selectedDate}
      summaries={currentCalendar?.summaries ?? null}
      loading={!currentCalendar}
      error={currentCalendar?.error ?? ''}
      onSelectDate={chooseDate}
      onRetry={() => setCalendarRefresh((n) => n + 1)}
    />
    <h3 className="text-sm font-semibold text-[var(--text)]" aria-live="polite" aria-atomic="true">{tr("Kegiatan") + " "}{labelDay(selectedDate, locale)}
    </h3>
    {operationError && <p role="alert" className="rounded-xl border border-red-600/30 p-3 text-sm text-red-700 dark:text-red-300">{tr(operationError)}</p>}
    {loading && <p role="status" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm">{tr("Memuat kegiatan…")}</p>}
    {!loading && error && <div role="alert" className="space-y-3 rounded-xl border border-[var(--border)] p-5"><p>{tr(error)}</p><Button variant="outline" onClick={() => setRefresh((n) => n + 1)}><RotateCcw size={16} />{" " + tr("Coba lagi")}</Button></div>}
    {!loading && !error && items.length === 0 && <EmptyState compact title={tr("Belum ada kegiatan")} description={active ? tr('Belum ada kegiatan pada hari ini. Tambahkan kegiatan untuk mulai menyusun perjalanan.') : tr('Tidak ada kegiatan yang tercatat pada hari ini. Perjalanan ini hanya-baca.')} action={active ? <Button onClick={() => { setEditing(null); setShowForm(true); }}><Plus size={16} />{" " + tr("Tambah kegiatan")}</Button> : null} />}
    {!loading && !error && items.length > 0 && <ol aria-label={tr(`Aktivitas ${labelDay(selectedDate, locale)}`)} className="space-y-2">
      {items.map((item, index) => <ActivityCard key={item.id} item={item} canManage={canManage} canCheck={active} busy={busy} isFirst={index === 0} isLast={index === items.length - 1} onEdit={(selected) => { setEditing(selected); setShowForm(true); }} onDelete={setDeleting} onMove={moveActivity} onCheck={markCompleted} />)}
    </ol>}
    {showForm && active && <ActivityForm trip={trip} selectedDate={selectedDate} item={editing} onClose={() => { setShowForm(false); setEditing(null); }} onSave={saveActivity} />}
    {canManage && <ConfirmDialog open={Boolean(deleting)} title={tr("Hapus kegiatan ini?")} description={deleting ? tr(`Kegiatan “${deleting.title}” akan dihapus dari itinerary.`) : ''} confirmLabel={tr("Ya, hapus kegiatan")} destructive onClose={() => setDeleting(null)} onConfirm={deleteActivity} />}
  </section>;
}
