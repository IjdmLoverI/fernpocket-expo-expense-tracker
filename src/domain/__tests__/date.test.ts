import {
  addDays,
  addMonths,
  daysBetween,
  daysInMonth,
  isLocalDate,
  lastMonths,
  monthEnd,
  shiftMonth,
  todayLocal,
  weekdayMondayFirst,
} from '../date';

describe('calendar dates', () => {
  it('validates real calendar days only', () => {
    expect(isLocalDate('2026-02-28')).toBe(true);
    expect(isLocalDate('2026-02-29')).toBe(false);
    expect(isLocalDate('2028-02-29')).toBe(true);
    expect(isLocalDate('2026-13-01')).toBe(false);
    expect(isLocalDate('26-01-01')).toBe(false);
  });

  it('knows leap years', () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(1900, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
  });

  it('adds days across month, year and DST boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(addDays('2026-10-25', -1)).toBe('2026-10-24');
    expect(daysBetween('2026-01-01', '2027-01-01')).toBe(365);
  });

  it('clamps month arithmetic to short months and keeps the anchor', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-02-28', 1, 31)).toBe('2026-03-31');
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15');
  });

  it('works with month keys', () => {
    expect(monthEnd('2026-02')).toBe('2026-02-28');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(lastMonths('2026-02', 3)).toEqual(['2025-12', '2026-01', '2026-02']);
  });

  it('reads the local calendar day of an instant', () => {
    expect(todayLocal(new Date(2026, 10, 7, 23, 59))).toBe('2026-11-07');
  });

  it('numbers weekdays from Monday', () => {
    expect(weekdayMondayFirst('2026-11-02')).toBe(0);
    expect(weekdayMondayFirst('2026-11-08')).toBe(6);
  });
});
