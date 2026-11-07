import { useCallback, useMemo } from 'react';
import { parseDate, type LocalDate, type MonthKey } from '@/domain/date';
import { formatMoney, type CurrencyCode, type FormatOptions } from '@/domain/money';
import { INTL_LOCALE } from '@/i18n';
import { useSettings } from '@/state/settings';

function utcDate(value: LocalDate): Date {
  const { year, month, day } = parseDate(value);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

/** Locale-aware formatters for money and calendar dates, following the language setting. */
export function useFormat() {
  const language = useSettings((state) => state.language);
  const locale = INTL_LOCALE[language];

  const formatters = useMemo(
    () => ({
      day: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }),
      dayLong: new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }),
      dayFull: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
      month: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }),
      monthShort: new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }),
      weekdayShort: new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }),
    }),
    [locale],
  );

  const money = useCallback(
    (minor: number, currency: CurrencyCode, options: Omit<FormatOptions, 'locale'> = {}) => formatMoney(minor, currency, { ...options, locale }),
    [locale],
  );

  const decimalSeparator = useMemo(() => (1.5).toLocaleString(locale).charAt(1), [locale]);

  return {
    locale,
    language,
    money,
    decimalSeparator,
    day: (value: LocalDate) => formatters.day.format(utcDate(value)),
    dayLong: (value: LocalDate) => formatters.dayLong.format(utcDate(value)),
    dayFull: (value: LocalDate) => formatters.dayFull.format(utcDate(value)),
    month: (key: MonthKey) => capitalize(formatters.month.format(utcDate(`${key}-01`)), locale),
    monthShort: (key: MonthKey) => formatters.monthShort.format(utcDate(`${key}-01`)).replace('.', ''),
    weekdayShort: (value: LocalDate) => formatters.weekdayShort.format(utcDate(value)),
  };
}

function capitalize(text: string, locale: string): string {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}
