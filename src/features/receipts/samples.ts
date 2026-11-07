import { Asset } from 'expo-asset';
import { SAMPLE_RECEIPT_TEXTS } from './sampleTexts';
import type { ReceiptImage } from './types';

/** Metro turns each require into a numeric asset id on native and a URL module on web. */
const IMAGES: Record<string, number> = {
  'greenhill-market': require('../../../assets/receipts/greenhill-market.png'),
  'brightbean-coffee': require('../../../assets/receipts/brightbean-coffee.png'),
  'northline-fuel': require('../../../assets/receipts/northline-fuel.png'),
};

export interface SampleReceipt {
  id: string;
  title: string;
  image: number;
}

/** Receipt images drawn for this demo (scripts/render-receipts.mjs); every shop on them is made up. */
export const SAMPLE_RECEIPTS: readonly SampleReceipt[] = SAMPLE_RECEIPT_TEXTS.map((sample) => ({
  id: sample.id,
  title: sample.title,
  image: IMAGES[sample.id],
}));

export function sampleAsImage(sample: SampleReceipt): ReceiptImage {
  const asset = Asset.fromModule(sample.image);
  return { uri: asset.localUri ?? asset.uri, mimeType: 'image/png', base64: null, sampleId: sample.id };
}
