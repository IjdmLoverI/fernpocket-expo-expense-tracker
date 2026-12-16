import { compareDates, daysBetween, daysInMonthKey, monthEnd, monthKeyOf, monthStart, type LocalDate, type MonthKey } from './date';
import { ratio, splitEvenly } from './money';

export type BudgetStatus = 'ok' | 'warning' | 'over';

export interface BudgetLimit {
  limitMinor: number;
  /** Percent of the limit at which the budget turns amber and an alert fires (1..100). */
  alertThreshold: number;
}

export interface BudgetProgress {
  spentMinor: number;
  limitMinor: number;
  remainingMinor: number;
  /** Spent / limit, not clamped: 1.25 means 25 % over. */
  ratio: number;
  /** Whole percent for labels, floored so 99.6 % never reads as 100 %. */
  percent: number;
  status: BudgetStatus;
  /** What can still be spent per remaining day of the month, including today. */
  dailyAllowanceMinor: number;
  /** Straight-line projection of month-end spending; equals spent once the month is over. */
  projectedMinor: number;
  daysLeft: number;
}

export function budgetStatus(spentMinor: number, limit: BudgetLimit): BudgetStatus {
  if (spentMinor > limit.limitMinor) return 'over';
  if (limit.limitMinor > 0 && spentMinor * 100 >= limit.limitMinor * limit.alertThreshold) return 'warning';
  return 'ok';
}

/** Days of the month still ahead of `today`, counting today; 0 for past months, the full month for future ones. */
export function daysLeftInMonth(month: MonthKey, today: LocalDate): number {
  const total = daysInMonthKey(month);
  const current = monthKeyOf(today);
  if (month < current) return 0;
  if (month > current) return total;
  return daysBetween(today, monthEnd(month)) + 1;
}

export function computeBudgetProgress(
  limit: BudgetLimit,
  spentMinor: number,
  month: MonthKey,
  today: LocalDate,
): BudgetProgress {
  const remainingMinor = limit.limitMinor - spentMinor;
  const daysLeft = daysLeftInMonth(month, today);
  const totalDays = daysInMonthKey(month);
  const elapsed = totalDays - daysLeft;

  const dailyAllowanceMinor = remainingMinor > 0 && daysLeft > 0 ? splitEvenly(remainingMinor, daysLeft)[daysLeft - 1] : 0;

  let projectedMinor = spentMinor;
  if (daysLeft > 0 && elapsed > 0) {
    projectedMinor = Math.round((spentMinor / elapsed) * totalDays);
  }

  const value = ratio(spentMinor, limit.limitMinor);
  return {
    spentMinor,
    limitMinor: limit.limitMinor,
    remainingMinor,
    ratio: value,
    percent: Math.floor(value * 100 + 1e-9),
    status: budgetStatus(spentMinor, limit),
    dailyAllowanceMinor,
    projectedMinor,
    daysLeft,
  };
}

/**
 * Thresholds (percent of the limit) that the change from `beforeMinor` to `afterMinor`
 * crosses upwards. Used to fire each budget alert once per month.
 */
export function crossedThresholds(
  beforeMinor: number,
  afterMinor: number,
  limitMinor: number,
  thresholds: readonly number[],
): number[] {
  if (limitMinor <= 0 || afterMinor <= beforeMinor) return [];
  return [...new Set(thresholds)]
    .sort((a, b) => a - b)
    .filter((threshold) => {
      const line = limitMinor * threshold;
      return beforeMinor * 100 < line && afterMinor * 100 >= line;
    });
}

/** Alert levels for a budget: its own amber threshold plus the hard limit. */
export function alertLevels(limit: BudgetLimit): number[] {
  return limit.alertThreshold >= 100 ? [100] : [limit.alertThreshold, 100];
}

export interface SpendingEntry {
  kind: 'expense' | 'income';
  amountMinor: number;
  currency: string;
  categoryId: string | null;
  occurredOn: LocalDate;
}

export interface BudgetScope {
  categoryId: string | null;
  currency: string;
}

/** Expenses that count towards a budget: same currency, same category (or any for an overall budget), inside the month. */
export function spentInScope(entries: readonly SpendingEntry[], scope: BudgetScope, month: MonthKey): number {
  const start = monthStart(month);
  const end = monthEnd(month);
  return entries
    .filter(
      (entry) =>
        entry.kind === 'expense' &&
        entry.currency === scope.currency &&
        (scope.categoryId === null || entry.categoryId === scope.categoryId) &&
        compareDates(entry.occurredOn, start) >= 0 &&
        compareDates(entry.occurredOn, end) <= 0,
    )
    .reduce((total, entry) => total + entry.amountMinor, 0);
}
