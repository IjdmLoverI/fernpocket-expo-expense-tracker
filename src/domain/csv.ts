import { toDecimalString, type CurrencyCode } from './money';
import type { LocalDate } from './date';

export type CsvCell = string | number | null | undefined;

export interface CsvOptions {
  delimiter?: ',' | ';' | '\t';
  /** Prepend a UTF-8 byte order mark so Excel opens Cyrillic text correctly. */
  bom?: boolean;
}

const NUMERIC = /^[+-]?\d+(?:\.\d+)?$/;
const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * Escapes one cell per RFC 4180. Text that a spreadsheet would run as a formula
 * ("=HYPERLINK(...)", "@SUM") gets a leading apostrophe; plain numbers such as "-12.50" are left alone.
 */
export function escapeCell(value: CsvCell, delimiter = ','): string {
  if (value === null || value === undefined) return '';
  let text = typeof value === 'number' ? String(value) : value;
  if (typeof value === 'string' && FORMULA_START.test(text) && !NUMERIC.test(text)) {
    text = `'${text}`;
  }
  const needsQuotes = text.includes(delimiter) || /["\r\n]/.test(text) || text !== text.trim();
  return needsQuotes ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: readonly string[], rows: readonly (readonly CsvCell[])[], options: CsvOptions = {}): string {
  const { delimiter = ',', bom = false } = options;
  const lines = [header, ...rows].map((row) => row.map((cell) => escapeCell(cell, delimiter)).join(delimiter));
  return `${bom ? '\uFEFF' : ''}${lines.join('\r\n')}\r\n`;
}

/** Minimal RFC 4180 reader, used to verify exports and to read files back in tests. */
export function parseCsv(text: string, delimiter = ','): string[][] {
  const source = text.startsWith('\uFEFF') ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === delimiter) {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export interface ExportRow {
  occurredOn: LocalDate;
  kind: 'expense' | 'income';
  amountMinor: number;
  currency: CurrencyCode;
  category: string | null;
  wallet: string;
  merchant: string | null;
  note: string;
}

export const EXPORT_HEADER = ['Date', 'Type', 'Amount', 'Currency', 'Category', 'Wallet', 'Merchant', 'Note'] as const;

/** Expenses are exported as negative amounts so a column sum gives the net change. */
export function transactionsToCsv(rows: readonly ExportRow[], options: CsvOptions = { bom: true }): string {
  return toCsv(
    EXPORT_HEADER,
    rows.map((row) => [
      row.occurredOn,
      row.kind,
      toDecimalString(row.kind === 'expense' ? -row.amountMinor : row.amountMinor, row.currency),
      row.currency,
      row.category,
      row.wallet,
      row.merchant,
      row.note,
    ]),
    options,
  );
}
