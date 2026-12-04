import { useLanguage } from "../../lib/i18n/language";
/**
 * Pilih waktu HH:mm (00:00–23:59) tanpa mengikuti format AM/PM sistem operasi.
 * Reusable untuk formulir lain; API tetap menggunakan string HH:mm.
 */
const HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'));

export function Time24Picker({ id, label, value, onChange, optional = false, invalid = false, describedBy }) {
  const { t: tr } = useLanguage();
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value ?? '');
  const hour = match?.[1] ?? '';
  const minute = match?.[2] ?? '00';
  const selectClass = 'min-h-11 w-24 max-w-full sm:w-28 rounded-xl border border-[var(--control-border)] bg-[var(--surface)] px-2 text-base text-[var(--text)] sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus)] disabled:opacity-50';

  return <div className="flex flex-wrap items-center gap-2" role="group" aria-label={tr(`${label}, format 24 jam`)}>
    <select
      id={id}
      aria-label={tr(`${label} - jam`)}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      value={hour}
      onChange={(event) => onChange(event.target.value ? `${event.target.value}:${minute}` : '')}
      className={selectClass}
    >
      <option value="" disabled={!optional}>{optional ? tr('Tidak ditentukan') : tr('Pilih jam')}</option>
      {HOURS.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
    </select>
    <span aria-hidden="true" className="text-sm font-semibold">:</span>
    <select
      aria-label={tr(`${label} - menit`)}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      value={minute}
      onChange={(event) => { if (hour) onChange(`${hour}:${event.target.value}`); }}
      disabled={!hour}
      className={selectClass}
    >
      {MINUTES.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
    </select>
    <span className="text-xs text-[var(--muted)]">WIB</span>
  </div>;
}
