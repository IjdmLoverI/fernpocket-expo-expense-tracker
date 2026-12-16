/**
 * Calendar dates as "YYYY-MM-DD" strings. Transactions belong to a day, not an instant,
 * so all arithmetic runs on UTC midnights to stay clear of DST and time zones.
 */

export type LocalDate = string;
export type MonthKey = string;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

export function isLocalDate(value: string): value is LocalDate {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

export function parseDate(value: LocalDate): DateParts {
  const match = DATE_PATTERN.exec(value);
  if (!match) throw new Error(`Invalid date: ${value}`);
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

const pad = (value: number, length = 2) => String(value).padStart(length, '0');

export function formatDate({ year, month, day }: DateParts): LocalDate {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

export function toLocalDate(date: Date): LocalDate {
  return formatDate({ year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() });
}

export function todayLocal(now: Date = new Date()): LocalDate {
  return toLocalDate(now);
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  return [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

function toEpochDay(value: LocalDate): number {
  const { year, month, day } = parseDate(value);
  return Date.UTC(year, month - 1, day) / MS_PER_DAY;
}

function fromEpochDay(epochDay: number): LocalDate {
  const date = new Date(epochDay * MS_PER_DAY);
  return formatDate({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() });
}

export function addDays(value: LocalDate, days: number): LocalDate {
  return fromEpochDay(toEpochDay(value) + days);
}

export function daysBetween(from: LocalDate, to: LocalDate): number {
  return toEpochDay(to) - toEpochDay(from);
}

/**
 * Moves by whole months and clamps to the month's last day. `anchorDay` keeps the
 * original day of month across short months: Jan 31 -> Feb 28 -> Mar 31.
 */
export function addMonths(value: LocalDate, months: number, anchorDay?: number): LocalDate {
  const { year, month, day } = parseDate(value);
  const index = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(index / 12);
  const targetMonth = (index % 12) + 1;
  const wanted = anchorDay ?? day;
  return formatDate({ year: targetYear, month: targetMonth, day: Math.min(wanted, daysInMonth(targetYear, targetMonth)) });
}

export function monthsBetween(from: LocalDate, to: LocalDate): number {
  const a = parseDate(from);
  const b = parseDate(to);
  return (b.year - a.year) * 12 + (b.month - a.month);
}

export function compareDates(a: LocalDate, b: LocalDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function monthKeyOf(value: LocalDate): MonthKey {
  return value.slice(0, 7);
}

export function monthStart(key: MonthKey): LocalDate {
  return `${key}-01`;
}

export function monthEnd(key: MonthKey): LocalDate {
  const [year, month] = key.split('-').map(Number);
  return `${key}-${pad(daysInMonth(year, month))}`;
}

export function shiftMonth(key: MonthKey, delta: number): MonthKey {
  return monthKeyOf(addMonths(monthStart(key), delta));
}

/** The last `count` month keys ending with `key`, oldest first. */
export function lastMonths(key: MonthKey, count: number): MonthKey[] {
  return Array.from({ length: count }, (_, index) => shiftMonth(key, index - count + 1));
}

export function daysInMonthKey(key: MonthKey): number {
  const [year, month] = key.split('-').map(Number);
  return daysInMonth(year, month);
}

/** Weekday 0 (Monday) .. 6 (Sunday), matching the calendars used in Ukraine and most of Europe. */
export function weekdayMondayFirst(value: LocalDate): number {
  const day = new Date(toEpochDay(value) * MS_PER_DAY).getUTCDay();
  return (day + 6) % 7;
}
