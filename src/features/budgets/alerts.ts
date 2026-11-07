import { alertLevels, crossedThresholds } from '@/domain/budget';
import type { MonthKey } from '@/domain/date';
import type { BudgetWithProgress } from '@/db/repositories/budgets';

export interface BudgetAlert {
  budget: BudgetWithProgress;
  month: MonthKey;
  threshold: number;
}

/** Compares budget progress before and after a change and lists the alert levels it crossed. */
export function findCrossedAlerts(
  before: readonly BudgetWithProgress[],
  after: readonly BudgetWithProgress[],
  month: MonthKey,
): BudgetAlert[] {
  const previous = new Map(before.map((budget) => [budget.id, budget.progress.spentMinor]));
  return after.flatMap((budget) => {
    const spentBefore = previous.get(budget.id) ?? 0;
    return crossedThresholds(spentBefore, budget.progress.spentMinor, budget.limitMinor, alertLevels(budget)).map((threshold) => ({
      budget,
      month,
      threshold,
    }));
  });
}

/** Only the highest level per budget is worth a notification: going 70 % -> 120 % should say "over", once. */
export function strongestPerBudget(alerts: readonly BudgetAlert[]): BudgetAlert[] {
  const best = new Map<string, BudgetAlert>();
  for (const alert of alerts) {
    const current = best.get(alert.budget.id);
    if (!current || alert.threshold > current.threshold) best.set(alert.budget.id, alert);
  }
  return [...best.values()];
}
