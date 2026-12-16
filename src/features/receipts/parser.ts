import { formatDate, isLocalDate, type LocalDate } from '@/domain/date';
import { isCurrencyCode, parseAmount, type CurrencyCode } from '@/domain/money';
import type { CategoryHint, ReceiptDraft, ReceiptItem } from './types';

const CURRENCY_MARKERS: [RegExp, CurrencyCode][] = [
  [/₴|грн|\bUAH\b/i, 'UAH'],
  [/€|\bEUR\b/i, 'EUR'],
  [/£|\bGBP\b/i, 'GBP'],
  [/\bzł\b|\bPLN\b/i, 'PLN'],
  [/\bKč\b|\bCZK\b/i, 'CZK'],
  [/\bCHF\b/i, 'CHF'],
  [/\bJPY\b|¥/i, 'JPY'],
  [/\bCAD\b|CA\$/i, 'CAD'],
  [/\$|\bUSD\b/i, 'USD'],
];

const TOTAL_LINE = /\b(grand total|total|amount due|to pay|balance due)\b|всього|разом|до сплати|сума до оплати/i;
const SUBTOTAL_LINE = /sub-?\s?total|проміжн/i;
// Cyrillic words cannot sit between \b anchors: JavaScript word boundaries only know ASCII letters.
const NOT_AN_ITEM = /\b(tax|vat|tip|change|cash|card|visa|mastercard|discount|rounding|receipt)\b|[#№]|пдв|решта|готівка|картка|знижка|заокруглення|чек/i;
const LETTERS = 'A-Za-zÀ-ÿА-Яа-яЁёІіЇїЄєҐґ';
const HAS_WORD = new RegExp(`[${LETTERS}]{3,}`);
const HAS_LETTER = new RegExp(`[${LETTERS}]`);
const NOT_A_MERCHANT = /receipt|invoice|чек|касов|\btel\b|phone|www\.|http|^\d/i;

const CATEGORY_KEYWORDS: [RegExp, CategoryHint][] = [
  [/market|grocer|supermarket|маркет|продукт|супермаркет|хліб|молоко/i, 'groceries'],
  [/coffee|cafe|café|bakery|restaurant|bistro|кава|кав'ярня|ресторан|піца/i, 'dining'],
  [/fuel|petrol|diesel|gas station|азс|пальне|дизель|бензин|parking/i, 'transport'],
  [/pharmacy|apteka|аптека|clinic|клініка/i, 'health'],
  [/cinema|theatre|museum|кіно|театр|концерт/i, 'entertainment'],
  [/electric|water supply|internet|mobile|комунал|інтернет/i, 'utilities'],
];

/** "1 299,90" / "1,299.90" / "12.50" -> canonical "1299.90"; null when the token is not a price. */
export function normalizeAmountToken(token: string): string | null {
  const cleaned = token.replace(/[\s\u00a0\u202f']/g, '');
  if (!/^-?\d[\d.,]*$/.test(cleaned)) return null;
  const lastDot = cleaned.lastIndexOf('.');
  const lastComma = cleaned.lastIndexOf(',');
  const separatorIndex = Math.max(lastDot, lastComma);
  if (separatorIndex === -1) return cleaned;

  const fraction = cleaned.slice(separatorIndex + 1);
  const whole = cleaned.slice(0, separatorIndex).replace(/[.,]/g, '');
  // A lone separator followed by three digits ("1,299") groups thousands; receipts print prices with two.
  if (fraction.length === 3 && (lastDot === -1 || lastComma === -1) && cleaned.split(/[.,]/).length === 2) {
    return `${whole}${fraction}`;
  }
  if (fraction.length === 0 || fraction.length > 3) return null;
  return `${whole}.${fraction}`;
}

const AMOUNT_AT_END = /(-?\d{1,3}(?:[ \u00a0,.]\d{3})*(?:[.,]\d{1,3})?|-?\d+(?:[.,]\d{1,3})?)\s*(?:[A-Za-zА-Яа-яіїєґІЇЄҐ$€£₴¥.]{0,4})\s*$/;

function amountAtLineEnd(line: string, currency: CurrencyCode): number | null {
  const match = AMOUNT_AT_END.exec(line.trim());
  if (!match) return null;
  const normalized = normalizeAmountToken(match[1]);
  return normalized === null ? null : parseAmount(normalized, currency);
}

export function detectCurrency(text: string): CurrencyCode | null {
  for (const [pattern, code] of CURRENCY_MARKERS) {
    if (pattern.test(text)) return code;
  }
  return null;
}

/**
 * Finds the purchase date. Slash dates are ambiguous, so US-style month-first is
 * assumed only for dollar receipts and when the numbers cannot be day-first.
 */
export function detectDate(text: string, currency: CurrencyCode | null): LocalDate | null {
  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(text);
  if (iso) {
    const candidate = `${iso[1]}-${iso[2]}-${iso[3]}`;
    if (isLocalDate(candidate)) return candidate;
  }
  const dotted = /\b(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})\b/.exec(text);
  if (!dotted) return null;
  const first = Number(dotted[1]);
  const second = Number(dotted[2]);
  const yearToken = dotted[3];
  const year = yearToken.length === 2 ? 2000 + Number(yearToken) : Number(yearToken);
  const usesSlash = dotted[0].includes('/');

  let day = first;
  let month = second;
  if (usesSlash && (second > 12 || (currency === 'USD' && first <= 12))) {
    day = second;
    month = first;
  }
  if (month < 1 || month > 12) return null;
  const candidate = formatDate({ year, month, day });
  return isLocalDate(candidate) ? candidate : null;
}

function detectMerchant(lines: readonly string[]): string | null {
  const line = lines.find((entry) => HAS_WORD.test(entry) && !NOT_A_MERCHANT.test(entry) && !TOTAL_LINE.test(entry));
  if (!line) return null;
  const words = line.replace(/\s{2,}/g, ' ').trim();
  return words
    .toLocaleLowerCase()
    .split(' ')
    .map((word) => word.charAt(0).toLocaleUpperCase() + word.slice(1))
    .join(' ');
}

export function guessCategory(text: string): CategoryHint | null {
  for (const [pattern, hint] of CATEGORY_KEYWORDS) {
    if (pattern.test(text)) return hint;
  }
  return null;
}

/** Turns OCR text into a draft transaction. Every field is optional; the form lets the user fix anything. */
export function parseReceiptText(text: string, fallbackCurrency: CurrencyCode): Omit<ReceiptDraft, 'source'> {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const detected = detectCurrency(text);
  const currency = detected ?? fallbackCurrency;

  let totalMinor: number | null = null;
  let totalIndex = -1;
  lines.forEach((line, index) => {
    if (!TOTAL_LINE.test(line) || SUBTOTAL_LINE.test(line)) return;
    const amount = amountAtLineEnd(line, currency);
    if (amount !== null && amount > 0) {
      totalMinor = amount;
      totalIndex = index;
    }
  });

  const items: ReceiptItem[] = [];
  const itemLines = totalIndex === -1 ? lines : lines.slice(0, totalIndex);
  for (const line of itemLines) {
    if (TOTAL_LINE.test(line) || SUBTOTAL_LINE.test(line) || NOT_AN_ITEM.test(line)) continue;
    const match = AMOUNT_AT_END.exec(line);
    if (!match) continue;
    const name = line.slice(0, match.index).replace(/[\s.:=×*@-]+$/, '').trim();
    const amount = amountAtLineEnd(line, currency);
    if (HAS_LETTER.test(name) && amount !== null && amount > 0 && !/\d{1,2}[./]\d{1,2}[./]\d{2,4}/.test(line)) {
      items.push({ name, amountMinor: amount });
    }
  }

  const merchant = detectMerchant(lines);
  const occurredOn = detectDate(text, currency);
  const categoryHint = guessCategory(text);

  const found = [merchant, occurredOn, totalMinor].filter((value) => value !== null).length;
  const itemsTotal = items.reduce((sum, item) => sum + item.amountMinor, 0);
  const itemsMatch = totalMinor !== null && items.length > 0 && itemsTotal === totalMinor;
  const confidence = Math.min(1, found / 3 * 0.85 + (itemsMatch ? 0.15 : 0));

  return {
    merchant,
    occurredOn,
    totalMinor,
    currency: detected ?? (isCurrencyCode(fallbackCurrency) ? fallbackCurrency : null),
    items,
    categoryHint,
    confidence: Math.round(confidence * 100) / 100,
  };
}
