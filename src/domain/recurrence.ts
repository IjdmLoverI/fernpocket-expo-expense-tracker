import { addDays, addMonths, compareDates, daysBetween, monthsBetween, parseDate, type LocalDate } from './date';

export const FREQUENCIES = ['daily', 'weekly', 'monthly', 'yearly'] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export interface RecurrenceRule {
  frequency: Frequency;
  /** Every n-th period: 2 with weekly means fortnightly. */
  interval: number;
  startDate: LocalDate;
  endDate?: LocalDate | null;
}

/** Hard stop for catch-up after a long time offline, so a forgotten daily rule cannot flood the ledger. */
export const MAX_CATCH_UP = 400;

function assertValid(rule: RecurrenceRule): void {
  if (!Number.isInteger(rule.interval) || rule.interval < 1) {
    throw new Error('interval must be a positive integer');
  }
}

/**
 * The k-th occurrence (k = 0 is the start date). Monthly and yearly rules are computed
 * from the start date every time instead of from the previous occurrence, so a rule that
 * starts on the 31st returns to the 31st after a short month rather than drifting to the 28th.
 */
export function occurrenceAt(rule: RecurrenceRule, k: number): LocalDate {
  const anchorDay = parseDate(rule.startDate).day;
  switch (rule.frequency) {
    case 'daily':
      return addDays(rule.startDate, k * rule.interval);
    case 'weekly':
      return addDays(rule.startDate, k * rule.interval * 7);
    case 'monthly':
      return addMonths(rule.startDate, k * rule.interval, anchorDay);
    case 'yearly':
      return addMonths(rule.startDate, k * rule.interval * 12, anchorDay);
  }
}

/** A lower bound for the index of the first occurrence on or after `date`. */
function estimateIndex(rule: RecurrenceRule, date: LocalDate): number {
  if (compareDates(date, rule.startDate) <= 0) return 0;
  const span =
    rule.frequency === 'daily' || rule.frequency === 'weekly'
      ? daysBetween(rule.startDate, date) / (rule.interval * (rule.frequency === 'weekly' ? 7 : 1))
      : monthsBetween(rule.startDate, date) / (rule.interval * (rule.frequency === 'yearly' ? 12 : 1));
  return Math.max(0, Math.floor(span) - 1);
}

function withinEnd(rule: RecurrenceRule, date: LocalDate): boolean {
  return !rule.endDate || compareDates(date, rule.endDate) <= 0;
}

/** All occurrences in [from, to], oldest first, capped at `limit`. */
export function occurrencesBetween(rule: RecurrenceRule, from: LocalDate, to: LocalDate, limit = MAX_CATCH_UP): LocalDate[] {
  assertValid(rule);
  const result: LocalDate[] = [];
  if (compareDates(from, to) > 0) return result;
  for (let k = estimateIndex(rule, from); result.length < limit; k += 1) {
    const date = occurrenceAt(rule, k);
    if (compareDates(date, to) > 0 || !withinEnd(rule, date)) break;
    if (compareDates(date, from) >= 0) result.push(date);
  }
  return result;
}

/** The first occurrence strictly after `date`, or null when the rule has ended. */
export function nextOccurrenceAfter(rule: RecurrenceRule, date: LocalDate): LocalDate | null {
  assertValid(rule);
  for (let k = estimateIndex(rule, date); ; k += 1) {
    const candidate = occurrenceAt(rule, k);
    if (!withinEnd(rule, candidate)) return null;
    if (compareDates(candidate, date) > 0) return candidate;
  }
}

/**
 * Occurrences that should exist by `today` but have not been generated yet.
 * `lastGenerated` is the newest date already written to the ledger (null for a new rule).
 */
export function dueOccurrences(rule: RecurrenceRule, lastGenerated: LocalDate | null, today: LocalDate): LocalDate[] {
  const from = lastGenerated ? addDays(lastGenerated, 1) : rule.startDate;
  return occurrencesBetween(rule, from, today);
}
