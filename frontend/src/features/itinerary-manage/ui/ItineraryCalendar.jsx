import { useLanguage } from "../../../shared/lib/i18n/language";
import { ChevronLeft, ChevronRight, ClipboardList, Clock3, CheckCircle2 } from 'lucide-react';
import { inTrip, nextWeekDate, weekCounts, weekDates } from '../lib/week';

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const asDate = date => new Date(`${date}T12:00:00Z`);

export function ItineraryCalendar({ trip, selectedDate, summaries, loading, error, onSelectDate, onRetry }) {
  const { t: tr, locale } = useLanguage();
  const days = weekDates(selectedDate);
  const monthFormat = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const dateFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const firstMonth = monthFormat.format(asDate(days[0]));
  const lastMonth = monthFormat.format(asDate(days[6]));
  const title = firstMonth === lastMonth ? firstMonth : `${firstMonth} – ${lastMonth}`;
  const previous = nextWeekDate(selectedDate, -1, trip);
  const next = nextWeekDate(selectedDate, 1, trip);
  const ready = !loading && !error && summaries !== null;
  const stats = weekCounts(selectedDate, trip, ready ? summaries : []);
  const navClass = 'inline-flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--focus)] disabled:cursor-not-allowed disabled:opacity-40';

  return <section aria-label={tr("Kalender kegiatan perjalanan")} className="tf-itinerary-calendar rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4">
    <div className="tf-itinerary-calendar-layout">
    <div className="tf-itinerary-calendar-days min-w-0">
    <div className="flex items-center justify-between gap-2">
      <button type="button" aria-label={tr("Minggu sebelumnya")} disabled={!previous} onClick={() => onSelectDate(previous)} className={navClass}><ChevronLeft size={18} aria-hidden="true" /></button>
      <h3 aria-live="polite" className="min-w-0 text-center text-sm font-semibold capitalize sm:text-base">{title}</h3>
      <button type="button" aria-label={tr("Minggu berikutnya")} disabled={!next} onClick={() => onSelectDate(next)} className={navClass}><ChevronRight size={18} aria-hidden="true" /></button>
    </div>
    <div role="group" aria-label={tr("Tanggal dalam minggu ini")} className="mt-1.5 grid grid-cols-7 gap-0.5 sm:gap-2">
      {days.map((date, index) => {
        const enabled = inTrip(date, trip);
        const data = stats.byDate.get(date);
        const total = Number(data?.total ?? 0);
        const completed = Number(data?.completed ?? 0);
        const selected = selectedDate === date;
        const label = dateFormat.format(asDate(date));
        const accessible = !enabled ? tr(`${label}, di luar perjalanan`) : ready ? tr(`${label}, ${total} kegiatan, ${completed} selesai`) : label;
        return <button key={date} type="button" disabled={!enabled} aria-pressed={selected} aria-label={accessible}
          onClick={() => onSelectDate(date)}
          className={`flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1.5 text-sm font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus)] ${selected
            ? 'bg-[var(--primary)] text-[var(--on-primary)]'
            : enabled ? 'text-[var(--text)] hover:bg-[var(--surface-muted)]' : 'cursor-not-allowed text-[var(--muted)] opacity-35'}`}>
          <span className="text-[10px] font-medium sm:text-xs">{tr(WEEKDAYS[index])}</span>
          <span>{Number(date.slice(-2))}</span>
          <span aria-hidden="true" className={`size-1.5 rounded-full ${enabled && total > 0 ? selected ? 'bg-current' : completed === total ? 'bg-[var(--text)]' : 'bg-[var(--muted)]' : 'bg-transparent'}`} />
        </button>;
      })}
    </div>
    </div>
    <div className="tf-itinerary-calendar-summary min-w-0">
    {loading && <p role="status" className="mt-2 text-xs text-[var(--muted)]">{tr("Memuat ringkasan kalender…")}</p>}
    {error && <div role="alert" className="mt-2 flex flex-wrap items-center gap-2 text-sm"><span>{tr(error)}</span><button type="button" onClick={onRetry} className="font-semibold underline focus-visible:outline-2 focus-visible:outline-[var(--focus)]">{tr("Coba lagi")}</button></div>}
    <div aria-label={tr("Ringkasan kegiatan minggu ini")} className="mt-2 grid grid-cols-3 gap-1 border-t border-[var(--border)] pt-2 sm:gap-3">
      {[{label:'Total', value:stats.total, Icon:ClipboardList}, {label:'Belum selesai', value:stats.remaining, Icon:Clock3}, {label:'Selesai', value:stats.completed, Icon:CheckCircle2}].map(({label,value,Icon}) => <div key={label} className="min-w-0 text-center">
        <Icon size={15} className="mx-auto mb-1 text-[var(--muted)]" aria-hidden="true" />
        <p className="text-[10px] leading-4 text-[var(--muted)] sm:text-xs">{tr(label)}</p>
        <p className="text-base font-semibold tabular-nums">{ready ? value : '–'}</p>
      </div>)}
    </div>
    </div>
    </div>
  </section>;
}
