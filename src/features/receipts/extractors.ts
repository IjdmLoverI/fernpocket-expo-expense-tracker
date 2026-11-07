import { z } from 'zod';
import { isLocalDate } from '@/domain/date';
import { CURRENCY_CODES, parseAmount, type CurrencyCode } from '@/domain/money';
import { parseReceiptText } from './parser';
import { sampleText } from './sampleTexts';
import { CATEGORY_HINTS, ReceiptExtractionError, type ReceiptDraft, type ReceiptExtractor, type ReceiptImage } from './types';

/**
 * Demo extractor: looks up the transcript of a bundled sample and runs the real parser on it.
 * There is no OCR on the device, so any other photo is reported as unsupported and the UI
 * falls back to manual entry with the photo attached.
 */
export function createDemoExtractor(delayMs = 700): ReceiptExtractor {
  return {
    mode: 'demo',
    async extract(image, fallbackCurrency, signal) {
      if (delayMs > 0) {
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(resolve, delayMs);
          signal?.addEventListener('abort', () => {
            clearTimeout(timer);
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
      }
      const text = image.sampleId ? sampleText(image.sampleId) : null;
      if (!text) throw new ReceiptExtractionError('unsupported-image', 'Demo mode reads only the bundled sample receipts');
      return { ...parseReceiptText(text, fallbackCurrency), source: 'demo' };
    },
  };
}

/** Wire format of POST {baseUrl}/v1/receipts/extract, shared with server/receipt-proxy. */
export const extractionResponseSchema = z.object({
  merchant: z.string().trim().min(1).nullable(),
  date: z.string().refine(isLocalDate, 'Expected YYYY-MM-DD').nullable(),
  total: z.string().nullable(),
  currency: z.enum(CURRENCY_CODES).nullable(),
  items: z.array(z.object({ name: z.string().trim().min(1), amount: z.string() })).max(100),
  categoryHint: z.enum(CATEGORY_HINTS).nullable(),
  confidence: z.number().min(0).max(1),
});

export type ExtractionResponse = z.infer<typeof extractionResponseSchema>;

export function draftFromResponse(body: ExtractionResponse, fallbackCurrency: CurrencyCode): ReceiptDraft {
  const currency = body.currency ?? fallbackCurrency;
  return {
    merchant: body.merchant,
    occurredOn: body.date,
    totalMinor: body.total === null ? null : parseAmount(body.total, currency),
    currency,
    items: body.items.flatMap((item) => {
      const amountMinor = parseAmount(item.amount, currency);
      return amountMinor === null ? [] : [{ name: item.name, amountMinor }];
    }),
    categoryHint: body.categoryHint,
    confidence: body.confidence,
    source: 'rest',
  };
}

export interface RestExtractorOptions {
  baseUrl: string;
  token?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/** Sends the photo to a configurable HTTP service (for example server/receipt-proxy with Claude vision). */
export function createRestExtractor({ baseUrl, token, fetchImpl = fetch, timeoutMs = 30_000 }: RestExtractorOptions): ReceiptExtractor {
  const endpoint = `${baseUrl.replace(/\/+$/, '')}/v1/receipts/extract`;
  return {
    mode: 'rest',
    async extract(image: ReceiptImage, fallbackCurrency, signal) {
      if (!image.base64) throw new ReceiptExtractionError('unsupported-image', 'The image could not be read');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      signal?.addEventListener('abort', () => controller.abort());

      let response: Response;
      try {
        response = await fetchImpl(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ image: image.base64, mimeType: image.mimeType, currencyHint: fallbackCurrency }),
          signal: controller.signal,
        });
      } catch (error) {
        throw new ReceiptExtractionError('network', error instanceof Error ? error.message : 'Network error');
      } finally {
        clearTimeout(timer);
      }

      if (!response.ok) throw new ReceiptExtractionError('bad-response', `The service answered ${response.status}`);
      const parsed = extractionResponseSchema.safeParse(await response.json().catch(() => null));
      if (!parsed.success) throw new ReceiptExtractionError('bad-response', 'The service returned an unexpected payload');
      return draftFromResponse(parsed.data, fallbackCurrency);
    },
  };
}

export function createExtractor(options: { receiptApiUrl: string; receiptApiToken?: string }): ReceiptExtractor {
  return options.receiptApiUrl
    ? createRestExtractor({ baseUrl: options.receiptApiUrl, token: options.receiptApiToken })
    : createDemoExtractor();
}
