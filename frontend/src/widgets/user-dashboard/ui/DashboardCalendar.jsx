import { useEffect, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, CircleDot } from 'lucide-react';
import { motion } from 'motion/react';
import { useLanguage } from '../../../shared/lib/i18n/language';
import { useCoastalMotion } from '../../../shared/lib/coastalMotion';
import { Modal } from '../../../shared/ui/organisms/Modal';
import { todayWib, shiftDay, startWeek, weekDays, shiftMonth, monthCells, calendarFormat, weekLabel } from '../lib/calendar';

// Keep labels local to this independent read-only widget; use the existing language provider.
const copy = {
  id: { weekly: 'Kalender mingguan', monthly: 'Kalender bulanan', prevWeek: 'Minggu sebelumnya', nextWeek: 'Minggu berikutnya', today: 'Hari ini', open: 'Buka kalender bulanan', prevMonth: 'Bulan sebelumnya', nextMonth: 'Bulan berikutnya', close: 'Tutup', days: 'Tanggal minggu ini', monthDays: 'Tanggal dalam bulan' },
  en: { weekly: 'Weekly calendar', monthly: 'Monthly calendar', prevWeek: 'Previous week', nextWeek: 'Next week', today: 'Today', open: 'Open monthly calendar', prevMonth: 'Previous month', nextMonth: 'Next month', close: 'Close', days: 'Dates in this week', monthDays: 'Dates in month' },
};
const control = 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-0 text-[var(--primary)] transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]';
function CalendarControl({ label, icon: Icon, onClick, floating = false, ...props }) {
  return <button type="button" className={`${control} ${floating ? 'bg-[var(--surface)]' : 'bg-transparent'}`} title={label} aria-label={label} onClick={onClick} {...props}><Icon size={18} strokeWidth={1.75} aria-hidden="true"/></button>;
}
function Day({ date, today, locale, weekday = false }) {
  const current = date === today;
  return <div className="flex min-w-0 flex-col items-center gap-1.5">
    {weekday && <span aria-hidden="true" className="text-[11px] font-medium text-[var(--muted)] sm:text-xs">{calendarFormat(date, locale, { weekday: 'short' })}</span>}
    <time dateTime={date} aria-current={current ? 'date' : undefined} aria-label={calendarFormat(date, locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} className={`flex h-8 w-8 max-w-full items-center justify-center rounded-full text-sm font-medium tabular-nums sm:h-10 sm:w-10 ${current ? 'bg-[var(--primary)] text-[var(--on-primary)]' : weekday ? 'bg-[var(--surface)] text-[var(--text)]' : 'text-[var(--text)]'}`}>{Number(date.slice(-2))}</time>
  </div>;
}
export function DashboardCalendar() {
  const { language, locale } = useLanguage();
  const labels = copy[language] || copy.id;
  const { enter } = useCoastalMotion();
  const [today, setToday] = useState(() => todayWib());
  // Null follows the current WIB week; browsing other weeks stays anchored.
  const [anchor, setAnchor] = useState(null);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const refresh = () => setToday(todayWib());
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  const days = weekDays(anchor ?? today);
  function moveWeek(direction) {
    setAnchor(previous => shiftDay(startWeek(previous ?? today), direction * 7));
  }
  function resetToday() { const now = todayWib(); setToday(now); setAnchor(null); setMonth(now.slice(0, 7)); }
  function openMonth() {
    setMonth((anchor ?? today).slice(0, 7));
    setOpen(true);
  }
  const monthTitle = calendarFormat(`${month}-01`, locale, { month: 'long', year: 'numeric' });
  return <section aria-label={labels.weekly} className="min-w-0 rounded-2xl border border-transparent bg-transparent p-3 sm:p-4">
    <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] items-center gap-1 sm:gap-2">
      <CalendarControl label={labels.prevWeek} floating icon={ChevronLeft} onClick={() => moveWeek(-1)}/>
      <p aria-live="polite" className="min-w-0 text-xs leading-tight font-semibold tracking-tight sm:text-base">{weekLabel(days, locale)}</p>
      <CalendarControl label={labels.today} floating icon={CircleDot} onClick={resetToday}/>
      <CalendarControl label={labels.open} floating icon={CalendarDays} onClick={openMonth} aria-haspopup="dialog" aria-expanded={open}/>
      <CalendarControl label={labels.nextWeek} floating icon={ChevronRight} onClick={() => moveWeek(1)}/>
    </div>
    <motion.div key={days[0]} role="group" aria-label={labels.days} className="mt-3 grid grid-cols-7 gap-1" {...enter({ duration: .24, distance: 0, opacity: .5 })}>
      {days.map(date => <Day key={date} date={date} today={today} locale={locale} weekday/>)}
    </motion.div>
    <Modal open={open} onClose={() => setOpen(false)} title={labels.monthly}>
      <div className="flex items-center justify-between gap-2">
        <CalendarControl label={labels.prevMonth} icon={ChevronLeft} onClick={() => setMonth(value => shiftMonth(value, -1))}/>
        <p aria-live="polite" className="text-center text-sm font-semibold sm:text-base">{monthTitle}</p>
        <CalendarControl label={labels.nextMonth} icon={ChevronRight} onClick={() => setMonth(value => shiftMonth(value, 1))}/>
      </div>
      <div aria-hidden="true" className="mt-3 grid grid-cols-7 gap-1 text-center text-xs font-medium text-[var(--muted)]">
        {weekDays('2026-11-23').map(date => <span key={date}>{calendarFormat(date, locale, { weekday: 'short' })}</span>)}
      </div>
      <motion.div key={month} role="group" aria-label={labels.monthDays} className="mt-2 grid grid-cols-7 gap-1" {...enter({ duration: .24, distance: 0, opacity: .5 })}>
        {monthCells(month).map((date, index) => date ? <Day key={date} date={date} today={today} locale={locale}/> : <span key={`blank-${index}`} aria-hidden="true"/>)}
      </motion.div>
      <div className="mt-4 flex justify-between gap-2 border-t border-[var(--border)] pt-3">
        <button type="button" onClick={resetToday} className="min-h-11 rounded-xl border-0 bg-transparent px-4 text-sm font-medium text-[var(--primary)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]">{labels.today}</button>
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-xl bg-[var(--primary)] px-4 text-sm font-medium text-[var(--on-primary)]">{labels.close}</button>
      </div>
    </Modal>
  </section>;
}
