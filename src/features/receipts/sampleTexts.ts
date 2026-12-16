/**
 * Transcripts of the bundled demo receipts (assets/receipts/*.png). The images are
 * rendered from these same lines by scripts/render-receipts.mjs, so in demo mode the
 * "OCR" step is a lookup and only the parser does real work. All shops are fictional.
 */
export interface SampleReceiptText {
  id: string;
  title: string;
  lines: string[];
}

export const SAMPLE_RECEIPT_TEXTS: readonly SampleReceiptText[] = [
  {
    id: 'greenhill-market',
    title: 'Greenhill Market (UAH)',
    lines: [
      'ЗЕЛЕНИЙ ПАГОРБ МАРКЕТ',
      'вул. Вигадана, 12, Київ',
      'Касовий чек № 004817',
      '03.11.2026 18:42',
      'Хліб житній  42,50',
      'Молоко 2,5% 1 л  48,90',
      'Яблука 1,2 кг  71,88',
      'Сир твердий  189,00',
      'ПДВ 20%  58,71',
      'ВСЬОГО  352,28 грн',
      'Картка  352,28',
      'ДЕМО-ЧЕК · НЕ Є ФІСКАЛЬНИМ',
    ],
  },
  {
    id: 'brightbean-coffee',
    title: 'Brightbean Coffee (USD)',
    lines: [
      'BRIGHTBEAN COFFEE',
      '48 Example Ave, Springfield',
      'Receipt #20931',
      '11/02/2026 08:17',
      'Flat white  4.75',
      'Almond croissant  3.90',
      'Subtotal  8.65',
      'Sales tax 8%  0.69',
      'TOTAL  $9.34',
      'Visa **** 0000  9.34',
      'DEMO RECEIPT - NOT A REAL PURCHASE',
    ],
  },
  {
    id: 'northline-fuel',
    title: 'Northline Fuel (EUR)',
    lines: [
      'NORTHLINE FUEL',
      'Station 7, Demo Road',
      'Receipt 7-118204',
      '2026-10-28 19:05',
      'Diesel 32.40 L x 1.659  53.75',
      'Car wash basic  6.50',
      'VAT 21% incl.  10.46',
      'TOTAL EUR  60.25',
      'Card  60.25',
      'DEMO RECEIPT - NOT A REAL PURCHASE',
    ],
  },
];

export function sampleText(id: string): string | null {
  const sample = SAMPLE_RECEIPT_TEXTS.find((entry) => entry.id === id);
  return sample ? sample.lines.join('\n') : null;
}
