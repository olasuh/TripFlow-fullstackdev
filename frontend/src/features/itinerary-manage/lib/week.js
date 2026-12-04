// Date-only arithmetic in UTC avoids local timezone and DST shifts. Trip dates are WIB calendar dates.
export function shiftDate(date, days) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function weekStart(date) {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  return shiftDate(date, -((weekday + 6) % 7));
}

export function weekDates(date) {
  const start = weekStart(date);
  return Array.from({ length: 7 }, (_, index) => shiftDate(start, index));
}

export function inTrip(date, trip) {
  return date >= trip.start_date && date <= trip.end_date;
}

export function weekMonths(date, trip) {
  return [...new Set(weekDates(date).filter(day => inTrip(day, trip)).map(day => day.slice(0, 7)))];
}

export function nextWeekDate(date, direction, trip) {
  const start = shiftDate(weekStart(date), direction * 7);
  const end = shiftDate(start, 6);
  if (end < trip.start_date || start > trip.end_date) return null;
  return start < trip.start_date ? trip.start_date : start;
}

export function weekCounts(date, trip, summaries) {
  const days = new Set(weekDates(date).filter(day => inTrip(day, trip)));
  const byDate = new Map(summaries.flatMap(summary => summary.days ?? []).filter(row => days.has(row.date)).map(row => [row.date, row]));
  let total = 0, completed = 0;
  for (const row of byDate.values()) { total += Number(row.total); completed += Number(row.completed); }
  return { byDate, total, completed, remaining: total - completed };
}
