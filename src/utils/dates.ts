import { format, parse, addDays, startOfDay } from "date-fns";

export const DATE_KEY_FORMAT = "yyyy-MM-dd";
export const TIME_KEY_FORMAT = "HH:mm";

/** Local date key "YYYY-MM-DD" from a Date. */
export function toDateKey(date: Date): string {
  return format(date, DATE_KEY_FORMAT);
}

/** Parse "YYYY-MM-DD" into a local Date at midnight. */
export function fromDateKey(key: string): Date {
  return parse(key, DATE_KEY_FORMAT, startOfDay(new Date()));
}

/** Date key for today (local timezone). */
export function todayKey(): string {
  return toDateKey(new Date());
}

export function addDaysKey(key: string, amount: number): string {
  return toDateKey(addDays(fromDateKey(key), amount));
}

/** "HH:mm" from a Date (local). */
export function toTimeKey(date: Date): string {
  return format(date, TIME_KEY_FORMAT);
}

/** Minutes since midnight for "HH:mm". */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map((part) => Number.parseInt(part, 10));
  return (h || 0) * 60 + (m || 0);
}

/** "HH:mm" from minutes since midnight. */
export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Combine a date key and "HH:mm" into a local Date for that day. */
export function dateTimeFrom(dateKey: string, timeKey: string): Date {
  const base = fromDateKey(dateKey);
  const minutes = timeToMinutes(timeKey);
  base.setMinutes(minutes);
  return base;
}

/** "08:00" -> "08:00 AM" (12-hour display format). */
export function formatTime12(time: string): string {
  return format(dateTimeFrom(todayKey(), time), "hh:mm a");
}

/** "2026-12-31" -> "31 December 2026". */
export function formatFullDate(dateKey: string): string {
  return format(fromDateKey(dateKey), "d MMMM yyyy");
}

/** "2026-12-31" -> "Wed". */
export function formatWeekdayShort(dateKey: string): string {
  return format(fromDateKey(dateKey), "EEE");
}

/** "2026-12-31" -> "Wednesday". */
export function formatWeekdayLong(dateKey: string): string {
  return format(fromDateKey(dateKey), "EEEE");
}

/** "2026-12-31" -> "31". */
export function formatDayOfMonth(dateKey: string): string {
  return format(fromDateKey(dateKey), "d");
}

/** "2026-12-31" -> "December 2026". */
export function formatMonthYear(dateKey: string): string {
  return format(fromDateKey(dateKey), "MMMM yyyy");
}

/** ISO timestamp for "now". */
export function isoNow(date: Date = new Date()): string {
  return date.toISOString();
}
