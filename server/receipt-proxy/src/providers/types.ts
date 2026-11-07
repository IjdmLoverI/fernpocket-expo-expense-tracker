import type { ExtractRequest, ReceiptResponse } from '../schema.ts';

export interface ReceiptProvider {
  readonly name: string;
  extract(request: ExtractRequest, signal?: AbortSignal): Promise<ReceiptResponse>;
}

export class ProviderError extends Error {
  readonly status: number;
  readonly retryable: boolean;

  constructor(message: string, status: number, retryable = false) {
    super(message);
    this.name = 'ProviderError';
    this.status = status;
    this.retryable = retryable;
  }
}
