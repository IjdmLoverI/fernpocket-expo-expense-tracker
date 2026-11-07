import { dueOccurrences, MAX_CATCH_UP, nextOccurrenceAfter, occurrencesBetween, type RecurrenceRule } from '../recurrence';

const rule = (overrides: Partial<RecurrenceRule>): RecurrenceRule => ({
  frequency: 'monthly',
  interval: 1,
  startDate: '2026-01-31',
  endDate: null,
  ...overrides,
});

describe('occurrencesBetween', () => {
  it('keeps a month-end anchor instead of drifting after February', () => {
    expect(occurrencesBetween(rule({}), '2026-01-01', '2026-05-31')).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
      '2026-05-31',
    ]);
  });

  it('supports intervals for every frequency', () => {
    expect(occurrencesBetween(rule({ frequency: 'daily', interval: 3, startDate: '2026-11-01' }), '2026-11-01', '2026-11-10')).toEqual([
      '2026-11-01',
      '2026-11-04',
      '2026-11-07',
      '2026-11-10',
    ]);
    expect(occurrencesBetween(rule({ frequency: 'weekly', interval: 2, startDate: '2026-11-02' }), '2026-11-01', '2026-12-01')).toEqual([
      '2026-11-02',
      '2026-11-16',
      '2026-11-30',
    ]);
    expect(occurrencesBetween(rule({ frequency: 'monthly', interval: 3, startDate: '2026-01-15' }), '2026-01-01', '2026-12-31')).toEqual([
      '2026-01-15',
      '2026-04-15',
      '2026-07-15',
      '2026-10-15',
    ]);
  });

  it('moves a Feb 29 yearly rule to Feb 28 in common years and back in leap years', () => {
    expect(occurrencesBetween(rule({ frequency: 'yearly', startDate: '2024-02-29' }), '2024-01-01', '2028-12-31')).toEqual([
      '2024-02-29',
      '2025-02-28',
      '2026-02-28',
      '2027-02-28',
      '2028-02-29',
    ]);
  });

  it('stops at the end date and starts no earlier than the start date', () => {
    const limited = rule({ frequency: 'weekly', startDate: '2026-11-04', endDate: '2026-11-20' });
    expect(occurrencesBetween(limited, '2026-10-01', '2026-12-31')).toEqual(['2026-11-04', '2026-11-11', '2026-11-18']);
  });

  it('jumps straight to a window far after the start date', () => {
    const daily = rule({ frequency: 'daily', startDate: '2000-01-01' });
    expect(occurrencesBetween(daily, '2026-11-06', '2026-11-07')).toEqual(['2026-11-06', '2026-11-07']);
  });

  it('rejects a non-positive interval', () => {
    expect(() => occurrencesBetween(rule({ interval: 0 }), '2026-01-01', '2026-02-01')).toThrow();
  });
});

describe('nextOccurrenceAfter', () => {
  it('returns the next date strictly after the given day', () => {
    expect(nextOccurrenceAfter(rule({}), '2026-01-31')).toBe('2026-02-28');
    expect(nextOccurrenceAfter(rule({}), '2025-06-01')).toBe('2026-01-31');
    expect(nextOccurrenceAfter(rule({ endDate: '2026-02-27' }), '2026-01-31')).toBeNull();
  });
});

describe('dueOccurrences', () => {
  it('catches up everything since the last generated date, inclusive of today', () => {
    const rent = rule({ startDate: '2026-08-05' });
    expect(dueOccurrences(rent, null, '2026-11-07')).toEqual(['2026-08-05', '2026-09-05', '2026-10-05', '2026-11-05']);
    expect(dueOccurrences(rent, '2026-10-05', '2026-11-07')).toEqual(['2026-11-05']);
    expect(dueOccurrences(rent, '2026-11-05', '2026-11-07')).toEqual([]);
  });

  it('returns nothing for a rule that starts in the future', () => {
    expect(dueOccurrences(rule({ startDate: '2026-12-01' }), null, '2026-11-07')).toEqual([]);
  });

  it('caps catch-up after a very long gap', () => {
    const daily = rule({ frequency: 'daily', startDate: '2020-01-01' });
    expect(dueOccurrences(daily, null, '2026-11-07')).toHaveLength(MAX_CATCH_UP);
  });
});
