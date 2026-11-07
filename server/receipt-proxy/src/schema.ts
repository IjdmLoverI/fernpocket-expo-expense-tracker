import { z } from 'zod';

export const CURRENCIES = ['UAH', 'USD', 'EUR', 'GBP', 'PLN', 'CZK', 'CHF', 'CAD', 'JPY', 'KWD'] as const;
export const CATEGORY_HINTS = ['groceries', 'dining', 'transport', 'health', 'entertainment', 'utilities'] as const;

/**
 * What the model is asked to return. Kept free of numeric ranges and patterns so it maps
 * cleanly onto structured-output JSON Schema; normalizeReceipt() tightens it afterwards.
 */
export const modelReceiptSchema = z.object({
  merchant: z.string().nullable().describe('Shop or business name as printed, or null'),
  date: z.string().nullable().describe('Purchase date as YYYY-MM-DD, or null if not printed'),
  total: z.string().nullable().describe('Grand total paid as a plain decimal like 352.28, no currency symbol'),
  currency: z.enum(CURRENCIES).nullable().describe('ISO 4217 code of the receipt currency, or null if unclear'),
  items: z
    .array(z.object({ name: z.string(), amount: z.string().describe('Line amount as a plain decimal') }))
    .describe('Purchased line items; skip tax, tips, change and payment lines'),
  categoryHint: z.enum(CATEGORY_HINTS).nullable(),
  confidence: z.number().describe('0 to 1: how legible and complete the receipt was'),
});

export type ModelReceipt = z.infer<typeof modelReceiptSchema>;

/** Wire format returned to the app; mirrors extractionResponseSchema in src/features/receipts/extractors.ts. */
export interface ReceiptResponse extends ModelReceipt {
  provider: string;
}

export const extractRequestSchema = z.object({
  image: z.string().min(16).regex(/^[A-Za-z0-9+/=\r\n]+$/, 'image must be base64'),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  currencyHint: z.enum(CURRENCIES).optional(),
});

export type ExtractRequest = z.infer<typeof extractRequestSchema>;

const DECIMAL = /^\d+(?:\.\d{1,3})?$/;

function decimalOrNull(value: string | null): string | null {
  if (value === null) return null;
  const cleaned = value.replace(/[^\d.,]/g, '').replace(',', '.');
  return DECIMAL.test(cleaned) ? cleaned : null;
}

/** Drops anything the app could not store: malformed dates or amounts become null, confidence is clamped. */
export function normalizeReceipt(receipt: ModelReceipt, provider: string): ReceiptResponse {
  const date = receipt.date && /^\d{4}-\d{2}-\d{2}$/.test(receipt.date) && !Number.isNaN(Date.parse(receipt.date)) ? receipt.date : null;
  return {
    merchant: receipt.merchant?.trim() || null,
    date,
    total: decimalOrNull(receipt.total),
    currency: receipt.currency,
    items: receipt.items.flatMap((item) => {
      const amount = decimalOrNull(item.amount);
      const name = item.name.trim();
      return amount && name ? [{ name, amount }] : [];
    }).slice(0, 100),
    categoryHint: receipt.categoryHint,
    confidence: Math.max(0, Math.min(1, Number.isFinite(receipt.confidence) ? receipt.confidence : 0)),
    provider,
  };
}

export const EXTRACTION_PROMPT = `You read photos of shop receipts for a personal expense tracker.
Return the shop name, purchase date, grand total, currency and purchased line items exactly as printed.
Use null for anything you cannot read; never guess a total. Amounts are plain decimals with a dot.
Pick categoryHint only when the shop type is clear.`;
