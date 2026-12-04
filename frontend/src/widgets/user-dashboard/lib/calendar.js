// Calendar dates are WIB civil dates. All calendar arithmetic uses UTC date-only values.
const wib = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' });
export function todayWib(now = new Date()) {
  const parts = Object.fromEntries(wib.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
const asDate = date => new Date(`${date}T12:00:00Z`);
const asIso = date => date.toISOString().slice(0, 10);
export function shiftDay(date, count) {
  const value = asDate(date);
  value.setUTCDate(value.getUTCDate() + count);
  return asIso(value);
}
export function startWeek(date) {
  return shiftDay(date, -((asDate(date).getUTCDay() + 6) % 7));
}
export function weekDays(date) {
  return Array.from({ length: 7 }, (_, index) => shiftDay(startWeek(date), index));
}
export function shiftMonth(month, count) {
  const value = asDate(`${month}-01`);
  value.setUTCMonth(value.getUTCMonth() + count);
  return asIso(value).slice(0, 7);
}
export function monthCells(month) {
  const first = `${month}-01`;
  const start = startWeek(first);
  const next = `${shiftMonth(month, 1)}-01`;
  const cells = [];
  for (let date = start; date < next || cells.length % 7 !== 0; date = shiftDay(date, 1)) {
    cells.push(date.startsWith(`${month}-`) ? date : null);
  }
  return cells;
}
export function calendarFormat(date, locale, options) {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(asDate(date));
}
export function weekLabel(days, locale) {
  const first = days[0], last = days[6];
  const format = date => calendarFormat(date, locale, { month: 'long', year: 'numeric' });
  if (first.slice(0, 7) === last.slice(0, 7)) return format(first);
  const short = date => calendarFormat(date, locale, { month: 'short', ...(first.slice(0, 4) !== last.slice(0, 4) ? { year: 'numeric' } : {}) });
  return `${short(first)} – ${calendarFormat(last, locale, { month: 'short', year: 'numeric' })}`;
}
