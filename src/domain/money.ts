/**
 * Money is stored and computed as integer minor units (cents, kopiyky, yen).
 * Floats only appear at the very edge, when Intl formats a value for display.
 */

export const CURRENCY_CODES = ['UAH', 'USD', 'EUR', 'GBP', 'PLN', 'CZK', 'CHF', 'CAD', 'JPY', 'KWD'] as const;
export type CurrencyCode = (typeof CURRENCY_CODES)[number];

export interface CurrencyInfo {
  code: CurrencyCode;
  /** ISO 4217 minor unit exponent: 2 for USD, 0 for JPY, 3 for KWD. */
  exponent: number;
  symbol: string;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyInfo> = {
  UAH: { code: 'UAH', exponent: 2, symbol: '₴' },
  USD: { code: 'USD', exponent: 2, symbol: '$' },
  EUR: { code: 'EUR', exponent: 2, symbol: '€' },
  GBP: { code: 'GBP', exponent: 2, symbol: '£' },
  PLN: { code: 'PLN', exponent: 2, symbol: 'zł' },
  CZK: { code: 'CZK', exponent: 2, symbol: 'Kč' },
  CHF: { code: 'CHF', exponent: 2, symbol: 'CHF' },
  CAD: { code: 'CAD', exponent: 2, symbol: 'CA$' },
  JPY: { code: 'JPY', exponent: 0, symbol: '¥' },
  KWD: { code: 'KWD', exponent: 3, symbol: 'KD' },
};

export function isCurrencyCode(value: string): value is CurrencyCode {
  return (CURRENCY_CODES as readonly string[]).includes(value);
}

export function currencyExponent(code: CurrencyCode): number {
  return CURRENCIES[code].exponent;
}

export class MoneyOverflowError extends Error {
  constructor() {
    super('Amount is outside the safe integer range');
    this.name = 'MoneyOverflowError';
  }
}

function assertSafe(value: number): number {
  if (!Number.isSafeInteger(value)) throw new MoneyOverflowError();
  return value;
}

const AMOUNT_PATTERN = /^([+-])?(\d*)(?:[.,](\d*))?$/;

/**
 * Parses user or receipt input ("12.5", "1 299,90", "-3") into minor units of the currency.
 * Extra fraction digits are rounded half away from zero ("0.125" USD -> 13 cents).
 * Returns null for anything that is not a plain decimal number.
 */
export function parseAmount(input: string, currency: CurrencyCode): number | null {
  const compact = input.replace(/[\s\u00a0\u202f']/g, '');
  const match = AMOUNT_PATTERN.exec(compact);
  if (!match) return null;
  const [, sign, intPart = '', fracPart = ''] = match;
  if (intPart === '' && fracPart === '') return null;

  const exponent = currencyExponent(currency);
  const kept = fracPart.slice(0, exponent).padEnd(exponent, '0');
  const roundUp = fracPart.length > exponent && Number(fracPart[exponent]) >= 5;

  const digits = `${intPart || '0'}${kept}`.replace(/^0+(?=\d)/, '');
  if (digits.length > 15) return null;
  let minor = Number(digits) + (roundUp ? 1 : 0);
  if (sign === '-') minor = -minor;
  return Number.isSafeInteger(minor) ? minor + 0 : null;
}

/** Exact decimal string for minor units: (-1250, USD) -> "-12.50"; (500, JPY) -> "500". */
export function toDecimalString(minor: number, currency: CurrencyCode): string {
  assertSafe(minor);
  const exponent = currencyExponent(currency);
  const negative = minor < 0;
  const digits = String(Math.abs(minor)).padStart(exponent + 1, '0');
  const whole = digits.slice(0, digits.length - exponent);
  const fraction = digits.slice(digits.length - exponent);
  return `${negative ? '-' : ''}${whole}${exponent > 0 ? `.${fraction}` : ''}`;
}

/**
 * Splits an amount into `parts` integer shares that add up exactly (largest remainder).
 * Earlier shares receive the leftover units: 1000 / 3 -> [334, 333, 333].
 */
export function splitEvenly(minor: number, parts: number): number[] {
  if (!Number.isInteger(parts) || parts <= 0) throw new Error('parts must be a positive integer');
  assertSafe(minor);
  const sign = minor < 0 ? -1 : 1;
  const absolute = Math.abs(minor);
  const base = Math.floor(absolute / parts);
  const leftover = absolute - base * parts;
  return Array.from({ length: parts }, (_, index) => (base + (index < leftover ? 1 : 0)) * sign + 0);
}

/** Ratio of part to whole, 0 when the whole is not positive. Not clamped, so overspending shows as > 1. */
export function ratio(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return part / whole;
}

const formatterCache = new Map<string, Intl.NumberFormat>();

function formatter(locale: string, currency: CurrencyCode, compact: boolean): Intl.NumberFormat {
  const key = `${locale}|${currency}|${compact}`;
  let cached = formatterCache.get(key);
  if (!cached) {
    const exponent = currencyExponent(currency);
    const options: Intl.NumberFormatOptions = {
      style: 'currency',
      currency,
      // "₴1,250.00" rather than "UAH 1,250.00"; CAD keeps "CA$" so it never reads as US dollars.
      currencyDisplay: currency === 'CAD' ? 'symbol' : 'narrowSymbol',
      minimumFractionDigits: compact ? 0 : exponent,
      maximumFractionDigits: compact ? 0 : exponent,
    };
    try {
      cached = new Intl.NumberFormat(locale, options);
    } catch {
      // Older Intl builds (some Hermes versions) reject narrowSymbol.
      cached = new Intl.NumberFormat(locale, { ...options, currencyDisplay: 'symbol' });
    }
    formatterCache.set(key, cached);
  }
  return cached;
}

export interface FormatOptions {
  locale?: string;
  /** Drop the fraction part, for chart axes and tight layouts. */
  compact?: boolean;
  /** Prefix positive values with "+", used for income rows. */
  signed?: boolean;
}

export function formatMoney(minor: number, currency: CurrencyCode, options: FormatOptions = {}): string {
  const { locale = 'en-US', compact = false, signed = false } = options;
  const major = minor / 10 ** currencyExponent(currency);
  const text = formatter(locale, currency, compact).format(major);
  return signed && minor > 0 ? `+${text}` : text;
}
