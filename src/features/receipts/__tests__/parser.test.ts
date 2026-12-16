import { detectDate, normalizeAmountToken, parseReceiptText } from '../parser';
import { SAMPLE_RECEIPT_TEXTS, sampleText } from '../sampleTexts';

describe('normalizeAmountToken', () => {
  it.each([
    ['12.50', '12.50'],
    ['12,50', '12.50'],
    ['1 299,90', '1299.90'],
    ['1,299.90', '1299.90'],
    ['1.299,90', '1299.90'],
    ['1,299', '1299'],
    ['1.234', '1234'],
    ['7', '7'],
  ])('reads %s as %s', (token, expected) => {
    expect(normalizeAmountToken(token)).toBe(expected);
  });

  it('rejects tokens that are not prices', () => {
    expect(normalizeAmountToken('12.3456')).toBeNull();
    expect(normalizeAmountToken('abc')).toBeNull();
  });
});

describe('detectDate', () => {
  it('reads ISO, dotted and slash dates', () => {
    expect(detectDate('2026-10-28 19:05', null)).toBe('2026-10-28');
    expect(detectDate('03.11.2026', 'UAH')).toBe('2026-11-03');
    expect(detectDate('11/02/2026', 'USD')).toBe('2026-11-02');
    expect(detectDate('11/02/2026', 'EUR')).toBe('2026-02-11');
    expect(detectDate('25/02/26', 'USD')).toBe('2026-02-25');
  });

  it('ignores impossible dates', () => {
    expect(detectDate('31.02.2026', 'UAH')).toBeNull();
    expect(detectDate('no date here', 'UAH')).toBeNull();
  });
});

describe('parseReceiptText on the bundled samples', () => {
  it('reads the Ukrainian grocery receipt, items included', () => {
    const draft = parseReceiptText(sampleText('greenhill-market')!, 'USD');
    expect(draft).toMatchObject({
      merchant: 'Зелений Пагорб Маркет',
      occurredOn: '2026-11-03',
      totalMinor: 35_228,
      currency: 'UAH',
      categoryHint: 'groceries',
      confidence: 1,
    });
    expect(draft.items).toEqual([
      { name: 'Хліб житній', amountMinor: 4_250 },
      { name: 'Молоко 2,5% 1 л', amountMinor: 4_890 },
      { name: 'Яблука 1,2 кг', amountMinor: 7_188 },
      { name: 'Сир твердий', amountMinor: 18_900 },
    ]);
  });

  it('skips subtotal and tax lines on the coffee receipt', () => {
    const draft = parseReceiptText(sampleText('brightbean-coffee')!, 'UAH');
    expect(draft).toMatchObject({
      merchant: 'Brightbean Coffee',
      occurredOn: '2026-11-02',
      totalMinor: 934,
      currency: 'USD',
      categoryHint: 'dining',
    });
    expect(draft.items.map((item) => item.name)).toEqual(['Flat white', 'Almond croissant']);
    expect(draft.confidence).toBe(0.85);
  });

  it('reads the fuel receipt in euro', () => {
    const draft = parseReceiptText(sampleText('northline-fuel')!, 'UAH');
    expect(draft).toMatchObject({
      merchant: 'Northline Fuel',
      occurredOn: '2026-10-28',
      totalMinor: 6_025,
      currency: 'EUR',
      categoryHint: 'transport',
      confidence: 1,
    });
    expect(draft.items).toHaveLength(2);
  });

  it('is deterministic for every sample', () => {
    for (const sample of SAMPLE_RECEIPT_TEXTS) {
      const text = sample.lines.join('\n');
      expect(parseReceiptText(text, 'UAH')).toEqual(parseReceiptText(text, 'UAH'));
    }
  });
});

describe('parseReceiptText on rough input', () => {
  it('falls back to the wallet currency and copes with missing fields', () => {
    const draft = parseReceiptText('Corner kiosk\nWater 1.20\nTotal 1.20', 'PLN');
    expect(draft.currency).toBe('PLN');
    expect(draft.totalMinor).toBe(120);
    expect(draft.occurredOn).toBeNull();
  });

  it('returns an empty draft for unreadable text', () => {
    const draft = parseReceiptText('', 'UAH');
    expect(draft).toMatchObject({ merchant: null, totalMinor: null, items: [], confidence: 0 });
  });

  it('uses the last total line when a receipt repeats it', () => {
    const draft = parseReceiptText('Shop\nItem 5.00\nTotal 5.00\nRounding -0.01\nTotal to pay 4.99', 'EUR');
    expect(draft.totalMinor).toBe(499);
  });
});
