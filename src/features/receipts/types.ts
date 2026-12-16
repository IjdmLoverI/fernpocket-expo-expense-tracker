import type { LocalDate } from '@/domain/date';
import type { CurrencyCode } from '@/domain/money';

export const CATEGORY_HINTS = ['groceries', 'dining', 'transport', 'health', 'entertainment', 'utilities'] as const;
export type CategoryHint = (typeof CATEGORY_HINTS)[number];

export interface ReceiptItem {
  name: string;
  amountMinor: number;
}

export interface ReceiptDraft {
  merchant: string | null;
  occurredOn: LocalDate | null;
  totalMinor: number | null;
  currency: CurrencyCode | null;
  items: ReceiptItem[];
  categoryHint: CategoryHint | null;
  /** 0..1, how much of the receipt the extractor could read. */
  confidence: number;
  source: 'demo' | 'rest';
}

export interface ReceiptImage {
  uri: string;
  mimeType: string;
  /** Base64 without the data: prefix. Required by the REST extractor. */
  base64?: string | null;
  /** Set when the image is one of the bundled demo samples. */
  sampleId?: string;
}

export interface ReceiptExtractor {
  readonly mode: 'demo' | 'rest';
  extract(image: ReceiptImage, fallbackCurrency: CurrencyCode, signal?: AbortSignal): Promise<ReceiptDraft>;
}

export class ReceiptExtractionError extends Error {
  constructor(
    readonly code: 'unsupported-image' | 'network' | 'bad-response' | 'not-configured',
    message: string,
  ) {
    super(message);
    this.name = 'ReceiptExtractionError';
  }
}
