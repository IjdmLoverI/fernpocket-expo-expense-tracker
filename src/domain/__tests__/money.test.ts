import {
  formatMoney,
  MoneyOverflowError,
  parseAmount,
  ratio,
  splitEvenly,
  toDecimalString,
} from '../money';

describe('parseAmount', () => {
  it.each([
    ['12', 'USD', 1200],
    ['12.5', 'USD', 1250],
    ['12,50', 'UAH', 1250],
    ['0.01', 'EUR', 1],
    ['.5', 'USD', 50],
    ['7.', 'USD', 700],
    ['1 299,90', 'UAH', 129990],
    ['-3.20', 'USD', -320],
    ['1500', 'JPY', 1500],
    ['1.234', 'KWD', 1234],
  ] as const)('parses %s %s as %i minor units', (input, currency, expected) => {
    expect(parseAmount(input, currency)).toBe(expected);
  });

  it('rounds extra fraction digits half away from zero to the currency exponent', () => {
    expect(parseAmount('0.125', 'USD')).toBe(13);
    expect(parseAmount('0.124', 'USD')).toBe(12);
    expect(parseAmount('-0.125', 'USD')).toBe(-13);
    expect(parseAmount('12.5', 'JPY')).toBe(13);
    expect(parseAmount('12.49', 'JPY')).toBe(12);
    expect(parseAmount('1.0005', 'KWD')).toBe(1001);
  });

  it('avoids the float trap that turns 1.005 into 1.00', () => {
    expect(Math.round(1.005 * 100)).toBe(100);
    expect(parseAmount('1.005', 'USD')).toBe(101);
  });

  it('returns null for text that is not a plain number', () => {
    for (const input of ['', '-', 'abc', '12.3.4', '1e5', '$12', '12 USD']) {
      expect(parseAmount(input, 'USD')).toBeNull();
    }
  });

  it('never returns negative zero', () => {
    expect(Object.is(parseAmount('-0', 'USD'), 0)).toBe(true);
  });

  it('rejects values beyond the safe integer range', () => {
    expect(parseAmount('99999999999999999', 'USD')).toBeNull();
  });
});

describe('toDecimalString', () => {
  it('formats minor units exactly, without floating point', () => {
    expect(toDecimalString(1250, 'USD')).toBe('12.50');
    expect(toDecimalString(5, 'USD')).toBe('0.05');
    expect(toDecimalString(-1250, 'EUR')).toBe('-12.50');
    expect(toDecimalString(1500, 'JPY')).toBe('1500');
    expect(toDecimalString(1234, 'KWD')).toBe('1.234');
    expect(toDecimalString(0, 'UAH')).toBe('0.00');
  });

  it('round-trips with parseAmount', () => {
    for (const minor of [0, 1, 99, 100, 123456789, -4321]) {
      expect(parseAmount(toDecimalString(minor, 'UAH'), 'UAH')).toBe(minor);
    }
  });
});

describe('arithmetic', () => {
  it('throws instead of silently losing precision', () => {
    expect(() => toDecimalString(Number.MAX_SAFE_INTEGER + 1, 'USD')).toThrow(MoneyOverflowError);
    expect(() => splitEvenly(0.5, 2)).toThrow(MoneyOverflowError);
  });

  it('splits evenly with the remainder going to the first shares', () => {
    expect(splitEvenly(1000, 3)).toEqual([334, 333, 333]);
    expect(splitEvenly(-1000, 3)).toEqual([-334, -333, -333]);
    expect(splitEvenly(2, 4)).toEqual([1, 1, 0, 0]);
    expect(() => splitEvenly(100, 0)).toThrow();
  });

  it('computes an unclamped ratio and guards a zero whole', () => {
    expect(ratio(50, 200)).toBe(0.25);
    expect(ratio(300, 200)).toBe(1.5);
    expect(ratio(10, 0)).toBe(0);
  });
});

describe('formatMoney', () => {
  it('uses the currency exponent for fraction digits', () => {
    expect(formatMoney(1250, 'USD')).toBe('$12.50');
    expect(formatMoney(1500, 'JPY')).toBe('¥1,500');
    expect(formatMoney(1234, 'KWD')).toContain('1.234');
  });

  it('supports compact and signed output', () => {
    expect(formatMoney(123456, 'USD', { compact: true })).toBe('$1,235');
    expect(formatMoney(1250, 'USD', { signed: true })).toBe('+$12.50');
    expect(formatMoney(-1250, 'USD', { signed: true })).toBe('-$12.50');
  });

  it('formats for the Ukrainian locale', () => {
    const text = formatMoney(129990, 'UAH', { locale: 'uk-UA' });
    expect(text.replace(/\s/g, ' ')).toMatch(/1 299,90/);
  });
});
