import {
  alertLevels,
  budgetStatus,
  computeBudgetProgress,
  crossedThresholds,
  daysLeftInMonth,
  spentInScope,
  type SpendingEntry,
} from '../budget';

const limit = { limitMinor: 100_000, alertThreshold: 80 };

describe('budgetStatus', () => {
  it('is ok below the threshold, warning from it, over above the limit', () => {
    expect(budgetStatus(79_999, limit)).toBe('ok');
    expect(budgetStatus(80_000, limit)).toBe('warning');
    expect(budgetStatus(100_000, limit)).toBe('warning');
    expect(budgetStatus(100_001, limit)).toBe('over');
  });
});

describe('daysLeftInMonth', () => {
  it('counts today and handles past and future months', () => {
    expect(daysLeftInMonth('2026-11', '2026-11-01')).toBe(30);
    expect(daysLeftInMonth('2026-11', '2026-11-30')).toBe(1);
    expect(daysLeftInMonth('2026-10', '2026-11-07')).toBe(0);
    expect(daysLeftInMonth('2026-12', '2026-11-07')).toBe(31);
  });
});

describe('computeBudgetProgress', () => {
  it('reports remaining money, a floored percent and a daily allowance', () => {
    const progress = computeBudgetProgress(limit, 40_000, '2026-11', '2026-11-11');
    expect(progress.remainingMinor).toBe(60_000);
    expect(progress.percent).toBe(40);
    expect(progress.status).toBe('ok');
    expect(progress.daysLeft).toBe(20);
    expect(progress.dailyAllowanceMinor).toBe(3_000);
  });

  it('never rounds 99.6 % up to 100 %', () => {
    expect(computeBudgetProgress(limit, 99_600, '2026-11', '2026-11-11').percent).toBe(99);
  });

  it('floors the daily allowance so the sum never exceeds what is left', () => {
    const progress = computeBudgetProgress({ limitMinor: 1_000, alertThreshold: 80 }, 0, '2026-11', '2026-11-28');
    expect(progress.daysLeft).toBe(3);
    expect(progress.dailyAllowanceMinor).toBe(333);
  });

  it('projects month-end spending from the pace so far', () => {
    const progress = computeBudgetProgress(limit, 30_000, '2026-11', '2026-11-11');
    // 10 full days elapsed at 3 000 per day, 30 days in November.
    expect(progress.projectedMinor).toBe(90_000);
  });

  it('shows overspending as a ratio above one and stops the allowance', () => {
    const progress = computeBudgetProgress(limit, 125_000, '2026-11', '2026-11-20');
    expect(progress.ratio).toBe(1.25);
    expect(progress.percent).toBe(125);
    expect(progress.status).toBe('over');
    expect(progress.remainingMinor).toBe(-25_000);
    expect(progress.dailyAllowanceMinor).toBe(0);
  });

  it('treats past months as closed', () => {
    const progress = computeBudgetProgress(limit, 50_000, '2026-10', '2026-11-07');
    expect(progress.daysLeft).toBe(0);
    expect(progress.dailyAllowanceMinor).toBe(0);
    expect(progress.projectedMinor).toBe(50_000);
  });
});

describe('crossedThresholds', () => {
  it('fires a threshold only when the spend moves across it', () => {
    expect(crossedThresholds(70_000, 85_000, 100_000, [80, 100])).toEqual([80]);
    expect(crossedThresholds(85_000, 90_000, 100_000, [80, 100])).toEqual([]);
    expect(crossedThresholds(70_000, 120_000, 100_000, [100, 80])).toEqual([80, 100]);
    expect(crossedThresholds(70_000, 80_000, 100_000, [80])).toEqual([80]);
  });

  it('ignores refunds and empty limits', () => {
    expect(crossedThresholds(90_000, 70_000, 100_000, [80])).toEqual([]);
    expect(crossedThresholds(0, 10_000, 0, [80])).toEqual([]);
  });

  it('uses the budget threshold plus the hard limit', () => {
    expect(alertLevels(limit)).toEqual([80, 100]);
    expect(alertLevels({ limitMinor: 10, alertThreshold: 100 })).toEqual([100]);
  });
});

describe('spentInScope', () => {
  const entries: SpendingEntry[] = [
    { kind: 'expense', amountMinor: 1_000, currency: 'UAH', categoryId: 'food', occurredOn: '2026-11-01' },
    { kind: 'expense', amountMinor: 2_000, currency: 'UAH', categoryId: 'fun', occurredOn: '2026-11-30' },
    { kind: 'expense', amountMinor: 4_000, currency: 'USD', categoryId: 'food', occurredOn: '2026-11-05' },
    { kind: 'income', amountMinor: 8_000, currency: 'UAH', categoryId: 'food', occurredOn: '2026-11-05' },
    { kind: 'expense', amountMinor: 16_000, currency: 'UAH', categoryId: 'food', occurredOn: '2026-10-31' },
  ];

  it('counts only expenses in the same currency, category and month', () => {
    expect(spentInScope(entries, { categoryId: 'food', currency: 'UAH' }, '2026-11')).toBe(1_000);
    expect(spentInScope(entries, { categoryId: null, currency: 'UAH' }, '2026-11')).toBe(3_000);
    expect(spentInScope(entries, { categoryId: null, currency: 'USD' }, '2026-11')).toBe(4_000);
  });
});
