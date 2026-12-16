import { createHash } from 'node:crypto';
import type { ReceiptProvider } from './types.ts';

const SHOPS = [
  { merchant: 'Demo Corner Shop', categoryHint: 'groceries', items: [['Bread', '2.40'], ['Milk', '1.90'], ['Apples', '3.15']] },
  { merchant: 'Demo Coffee Bar', categoryHint: 'dining', items: [['Cappuccino', '3.80'], ['Muffin', '2.60']] },
  { merchant: 'Demo Fuel Stop', categoryHint: 'transport', items: [['Petrol 20 L', '34.60']] },
] as const;

/**
 * Keyless provider for local development: the same image always yields the same receipt,
 * chosen by its hash, and every response is marked "demo". It does not read the image.
 */
export function createDemoProvider(today: () => Date = () => new Date()): ReceiptProvider {
  return {
    name: 'demo',
    async extract(request) {
      const digest = createHash('sha256').update(request.image).digest();
      const shop = SHOPS[digest[0] % SHOPS.length];
      const cents = shop.items.reduce((sum, [, amount]) => sum + Math.round(Number(amount) * 100), 0);
      return {
        merchant: shop.merchant,
        date: today().toISOString().slice(0, 10),
        total: (cents / 100).toFixed(2),
        currency: request.currencyHint ?? 'EUR',
        items: shop.items.map(([name, amount]) => ({ name, amount })),
        categoryHint: shop.categoryHint,
        confidence: 0.5,
        provider: 'demo',
      };
    },
  };
}
