import { create } from 'zustand';
import type { ReceiptDraft, ReceiptImage } from '@/features/receipts/types';

/** Hands the scanned receipt from the scan screens to the transaction form without stuffing it into the URL. */
interface ScanState {
  image: ReceiptImage | null;
  draft: ReceiptDraft | null;
  setResult: (image: ReceiptImage, draft: ReceiptDraft | null) => void;
  clear: () => void;
}

export const useScan = create<ScanState>()((set) => ({
  image: null,
  draft: null,
  setResult: (image, draft) => set({ image, draft }),
  clear: () => set({ image: null, draft: null }),
}));
