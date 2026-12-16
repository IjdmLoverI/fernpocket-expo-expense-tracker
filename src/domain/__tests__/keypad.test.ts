import { displayKeypadValue, keypadToMinor, minorToKeypad, pressKey, type KeypadKey } from '../keypad';
import type { CurrencyCode } from '../money';

const type = (keys: KeypadKey[], currency: CurrencyCode = 'USD') => keys.reduce((value, key) => pressKey(value, key, currency), '');

describe('amount keypad', () => {
  it('builds an amount digit by digit', () => {
    expect(type(['1', '2', '.', '5'])).toBe('12.5');
    expect(keypadToMinor('12.5', 'USD')).toBe(1250);
  });

  it('limits fraction digits to the currency exponent', () => {
    expect(type(['1', '.', '2', '3', '4'])).toBe('1.23');
    expect(type(['1', '.', '2', '3', '4'], 'KWD')).toBe('1.234');
    expect(type(['1', '.', '5'], 'JPY')).toBe('15');
  });

  it('starts a fraction with a leading zero and ignores a second separator', () => {
    expect(type(['.', '5'])).toBe('0.5');
    expect(type(['1', '.', '.', '2'])).toBe('1.2');
  });

  it('replaces a lone zero and caps the integer length', () => {
    expect(type(['0', '7'])).toBe('7');
    expect(type(Array<KeypadKey>(12).fill('9'))).toBe('999999999');
  });

  it('deletes and clears', () => {
    expect(pressKey('12.5', 'back', 'USD')).toBe('12.');
    expect(pressKey('12.5', 'clear', 'USD')).toBe('');
    expect(pressKey('', 'back', 'USD')).toBe('');
  });

  it('converts to minor units and back', () => {
    expect(keypadToMinor('', 'USD')).toBe(0);
    expect(keypadToMinor('7.', 'USD')).toBe(700);
    expect(minorToKeypad(1250, 'USD')).toBe('12.5');
    expect(minorToKeypad(1200, 'USD')).toBe('12');
    expect(minorToKeypad(1500, 'JPY')).toBe('1500');
    expect(minorToKeypad(0, 'USD')).toBe('');
  });

  it('displays the value with grouping and the locale separator', () => {
    expect(displayKeypadValue('', ',')).toBe('0');
    expect(displayKeypadValue('1234567.5', ',')).toBe('1\u2009234\u2009567,5');
    expect(displayKeypadValue('12.', '.')).toBe('12.');
  });
});
