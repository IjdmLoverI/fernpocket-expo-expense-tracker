import { currencyExponent, parseAmount, toDecimalString, type CurrencyCode } from './money';

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'back' | 'clear';

/** Nine integer digits keep every supported currency far below Number.MAX_SAFE_INTEGER. */
export const MAX_INTEGER_DIGITS = 9;

/**
 * Applies one key press to the amount being typed. The value is a canonical
 * string with "." as the separator ("12.5"); the UI shows it with the locale's separator.
 */
export function pressKey(value: string, key: KeypadKey, currency: CurrencyCode): string {
  const exponent = currencyExponent(currency);
  if (key === 'clear') return '';
  if (key === 'back') return value.slice(0, -1);

  const [whole = '', fraction] = value.split('.');
  if (key === '.') {
    if (exponent === 0 || fraction !== undefined) return value;
    return `${whole || '0'}.`;
  }

  if (fraction !== undefined) {
    return fraction.length >= exponent ? value : `${value}${key}`;
  }
  if (whole === '0') return key;
  if (whole.length >= MAX_INTEGER_DIGITS) return value;
  return `${whole}${key}`;
}

export function keypadToMinor(value: string, currency: CurrencyCode): number {
  if (value === '' || value === '.') return 0;
  return parseAmount(value, currency) ?? 0;
}

/** Canonical keypad string for an existing amount, trimming a zero fraction: 1250 USD -> "12.5". */
export function minorToKeypad(minor: number, currency: CurrencyCode): string {
  if (minor === 0) return '';
  const text = toDecimalString(Math.abs(minor), currency);
  return text.includes('.') ? text.replace(/\.?0+$/, '') : text;
}

/** The typed value with the locale's decimal separator, keeping a trailing separator visible while typing. */
export function displayKeypadValue(value: string, decimalSeparator: string): string {
  if (value === '') return '0';
  const [whole, fraction] = value.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
  return fraction === undefined ? grouped : `${grouped}${decimalSeparator}${fraction}`;
}
