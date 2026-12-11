import { useEffect, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, CircleDot } from 'lucide-react';
import { Link } from 'react-router';
import { useLanguage } from '../../../shared/lib/i18n/language';
import { api } from '../../../shared/api/client';
import { Modal } from '../../../shared/ui/organisms/Modal';
import {
  todayWib, shiftDay, startWeek, weekDays, shiftMonth,
  monthCells, calendarFormat, weekLabel,
} from '../lib/calendar';

const copy = {
  id: {
    weekly: 'Kalender mingguan',
    monthly: 'Kalender bulanan',
    previous: 'Minggu sebelumnya',
    next: 'Minggu berikutnya',
    today: 'Hari ini',
    open: 'Buka kalender bulanan',
    previousMonth: 'Bulan sebelumnya',
    nextMonth: 'Bulan berikutnya',
    close: 'Tutup',
    empty: 'Tidak ada kegiatan pada tanggal ini.',
    loading: 'Memuat kegiatan...',
    error: 'Kegiatan gagal dimuat.',
    retry: 'Coba lagi',
    view: 'Lihat perjalanan',
    activity: 'Ada kegiatan',
  },
  en: {
    weekly: 'Weekly calendar',
    monthly: 'Monthly calendar',
    previous: 'Previous week',
    next: 'Next week',
    today: 'Today',
    open: 'Open monthly calendar',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    close: 'Close',
    empty: 'There are no activities on this date.',
    loading: 'Loading activities...',
    error: 'Could not load activities.',
    retry: 'Try again',
    view: 'View trip',
    activity: 'Has activities',
  },
};

const control = 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-0 text-[var(--primary)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]';

function CalendarControl({ label, icon: Icon, onClick }) {
  return (
    <button type="button" className={control} title={label} aria-label={label} onClick={onClick}>
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}

function Day({ date, today, selected, locale, weekday, hasActivity, onSelect, labels }) {
  const formatted = calendarFormat(date, locale, {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  return (
    <div className="flex min-w-0 flex-col items-center">
      {weekday && (
        <span aria-hidden="true" className="mb-1 text-xs text-[var(--muted)]">
          {calendarFormat(date, locale, { weekday: 'short' })}
        </span>
      )}
      <button
        type="button"
        aria-label={`${formatted}${hasActivity ? `, ${labels.activity}` : ''}`}
        aria-pressed={selected}
        aria-current={date === today ? 'date' : undefined}
        onClick={() => onSelect(date)}
        className={`flex min-h-11 w-11 max-w-full flex-col items-center justify-center rounded-xl text-sm font-medium tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] ${
          selected
            ? 'bg-[var(--primary)] text-[var(--on-primary)]'
            : 'text-[var(--text)] hover:bg-[var(--surface-muted)]'
        }`}
      >
        <time dateTime={date} aria-current={date === today ? "date" : undefined}>{Number(date.slice(-2))}</time>
        <span
          aria-hidden="true"
          className={`mt-1 h-1.5 w-1.5 rounded-full ${
            hasActivity ? (selected ? 'bg-[var(--on-primary)]' : 'bg-[var(--primary)]') : 'invisible'
          }`}
        />
      </button>
    </div>
  );
}

export function DashboardCalendar() {
  const { language, locale } = useLanguage();
  const labels = copy[language] || copy.id;
  const [today, setToday] = useState(() => todayWib());
  const [selected, setSelected] = useState(() => todayWib());
  const [anchor, setAnchor] = useState(null);
  const [month, setMonth] = useState(() => todayWib().slice(0, 7));
  const [open, setOpen] = useState(false);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadedRange, setLoadedRange] = useState('');
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const refresh = () => {
      const now = todayWib();
      setToday(previous => {
        if (previous !== now) {
          setSelected(current => current === previous ? now : current);
        }
        return now;
      });
    };
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const days = weekDays(anchor ?? today);
  const from = open ? `${month}-01` : days[0];
  const to = open ? shiftDay(`${shiftMonth(month, 1)}-01`, -1) : days[6];
  const rangeKey = `${from}:${to}`;
  const pending = loading || loadedRange !== rangeKey;

  useEffect(() => {
    const controller = new AbortController();
    setActivities([]);
    setError(false);
    setLoading(true);

    api.get('/api/v1/dashboard/calendar', {
      params: { from, to },
      signal: controller.signal,
    }).then(({ data }) => {
      if (!controller.signal.aborted) setActivities(data.data);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    }).finally(() => {
      if (!controller.signal.aborted) {
        setLoadedRange(rangeKey);
        setLoading(false);
      }
    });

    return () => controller.abort();
  }, [from, to, retry]);

  function moveWeek(direction) {
    const next = shiftDay(startWeek(anchor ?? today), direction * 7);
    setAnchor(next);
    setSelected(next);
  }

  function resetToday() {
    const now = todayWib();
    setToday(now);
    setSelected(now);
    setAnchor(null);
    setMonth(now.slice(0, 7));
  }

  function selectMonthDay(date) {
    setSelected(date);
    setAnchor(date);
    setOpen(false);
  }

  const selectedActivities = activities.filter(item => item.activity_date === selected);
  const activityDates = new Set(activities.map(item => item.activity_date));
  const monthTitle = calendarFormat(`${month}-01`, locale, { month: 'long', year: 'numeric' });
  const selectedTitle = calendarFormat(selected, locale, {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  return (
    <section aria-label={labels.weekly} className="min-w-0 space-y-4">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm sm:p-4">
        <div className="flex min-w-0 items-center justify-between gap-1">
          <CalendarControl label={labels.previous} icon={ChevronLeft} onClick={() => moveWeek(-1)} />
          <p aria-live="polite" className="min-w-0 flex-1 text-sm font-semibold sm:text-base">
            {weekLabel(days, locale)}
          </p>
          <CalendarControl label={labels.today} icon={CircleDot} onClick={resetToday} />
          <CalendarControl label={labels.open} icon={CalendarDays} onClick={() => {
            setMonth((anchor ?? today).slice(0, 7));
            setOpen(true);
          }} />
          <CalendarControl label={labels.next} icon={ChevronRight} onClick={() => moveWeek(1)} />
        </div>

        <div role="group" aria-label={language === "en" ? "Dates in this week" : "Tanggal minggu ini"} className="mt-3 grid grid-cols-7 gap-1">
          {days.map(date => (
            <Day
              key={date} date={date} today={today} selected={date === selected}
              locale={locale} weekday hasActivity={activityDates.has(date)}
              onSelect={setSelected} labels={labels}
            />
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
        <h2 className="font-semibold capitalize">{selectedTitle}</h2>

        {pending && <p role="status" className="mt-3 text-sm text-[var(--muted)]">{labels.loading}</p>}
        {!pending && error && (
          <div role="alert" className="mt-3 text-sm">
            <p>{labels.error}</p>
            <button type="button" className="mt-2 text-[var(--primary)] underline" onClick={() => setRetry(value => value + 1)}>
              {labels.retry}
            </button>
          </div>
        )}
        {!pending && !error && selectedActivities.length === 0 && (
          <p className="mt-3 text-sm text-[var(--muted)]">{labels.empty}</p>
        )}
        {!pending && !error && selectedActivities.length > 0 && (
          <ul className="mt-3 space-y-2">
            {selectedActivities.map(item => (
              <li key={item.id} className="flex min-w-0 items-stretch gap-2 sm:gap-3">
                <div className="flex w-24 shrink-0 items-center justify-end gap-2 sm:w-28">
                  <span className="text-xs font-semibold tabular-nums text-[var(--text)] sm:text-sm">
                    {(item.start_time?.slice(0, 5) || '—').replace(':', '.')}
                    {'–'}
                    {item.end_time ? item.end_time.slice(0, 5).replace(':', '.') : (language === 'en' ? 'end' : 'selesai')}
                  </span>
                  <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--muted)]" />
                </div>
                <Link
                  to={`/app/trips/${item.trip_id}`}
                  aria-label={`${labels.view}: ${item.trip_title} — ${item.title}`}
                  className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-xl border border-[var(--border)] p-3 transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
                >

                  <div className="min-w-0 flex-1">
                    <p className="break-words font-medium">{item.title}</p>
                    <p className="break-words text-sm text-[var(--muted)]">{item.trip_title}</p>
                  </div>
                  <ChevronRight size={20} className="shrink-0 text-[var(--primary)]" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={labels.monthly}>
        <div className="flex items-center justify-between gap-2">
          <CalendarControl label={labels.previousMonth} icon={ChevronLeft} onClick={() => setMonth(value => shiftMonth(value, -1))} />
          <p className="text-center font-semibold">{monthTitle}</p>
          <CalendarControl label={labels.nextMonth} icon={ChevronRight} onClick={() => setMonth(value => shiftMonth(value, 1))} />
        </div>
        <div aria-hidden="true" className="mt-3 grid grid-cols-7 gap-1 text-center text-xs text-[var(--muted)]">
          {weekDays('2026-11-23').map(date => (
            <span key={date}>{calendarFormat(date, locale, { weekday: 'short' })}</span>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-7 gap-1">
          {monthCells(month).map((date, index) => date ? (
            <Day
              key={date} date={date} today={today} selected={date === selected}
              locale={locale} hasActivity={activityDates.has(date)}
              onSelect={selectMonthDay} labels={labels}
            />
          ) : <span key={`blank-${index}`} aria-hidden="true" />)}
        </div>
        {pending && <p role="status" className="mt-3 text-sm">{labels.loading}</p>}
        {!pending && error && <p role="alert" className="mt-3 text-sm">{labels.error}</p>}
        <div className="mt-4 flex justify-between gap-2 border-t border-[var(--border)] pt-3">
          <button type="button" onClick={resetToday} className="min-h-11 rounded-xl border-0 px-4 text-sm font-medium text-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]">
            {labels.today}
          </button>
          <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-xl bg-[var(--primary)] px-4 text-sm font-medium text-[var(--on-primary)]">
            {labels.close}
          </button>
        </div>
      </Modal>
    </section>
  );
}