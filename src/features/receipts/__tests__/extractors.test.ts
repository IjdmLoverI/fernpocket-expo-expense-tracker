import { createDemoExtractor, createExtractor, createRestExtractor } from '../extractors';
import { ReceiptExtractionError } from '../types';

const image = { uri: 'file:///receipt.jpg', mimeType: 'image/jpeg', base64: 'aGVsbG8=' };

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('demo extractor', () => {
  const extractor = createDemoExtractor(0);

  it('reads bundled samples deterministically', async () => {
    const draft = await extractor.extract({ ...image, sampleId: 'northline-fuel' }, 'UAH');
    expect(draft).toMatchObject({ source: 'demo', merchant: 'Northline Fuel', totalMinor: 6_025, currency: 'EUR' });
  });

  it('reports other photos as unsupported', async () => {
    await expect(extractor.extract(image, 'UAH')).rejects.toMatchObject({ code: 'unsupported-image' });
  });
});

describe('REST extractor', () => {
  const body = {
    merchant: 'Brightbean Coffee',
    date: '2026-11-02',
    total: '9.34',
    currency: 'USD',
    items: [{ name: 'Flat white', amount: '4.75' }],
    categoryHint: 'dining',
    confidence: 0.92,
  };

  it('posts the image and maps the response to minor units', async () => {
    const fetchImpl = jest.fn(async () => jsonResponse(body));
    const extractor = createRestExtractor({ baseUrl: 'https://receipts.example.test/', token: 'secret', fetchImpl });

    const draft = await extractor.extract(image, 'UAH');

    expect(draft).toEqual({
      merchant: 'Brightbean Coffee',
      occurredOn: '2026-11-02',
      totalMinor: 934,
      currency: 'USD',
      items: [{ name: 'Flat white', amountMinor: 475 }],
      categoryHint: 'dining',
      confidence: 0.92,
      source: 'rest',
    });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://receipts.example.test/v1/receipts/extract');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer secret');
    expect(JSON.parse(init.body as string)).toEqual({ image: 'aGVsbG8=', mimeType: 'image/jpeg', currencyHint: 'UAH' });
  });

  it('uses the fallback currency when the service cannot tell', async () => {
    const fetchImpl = jest.fn(async () => jsonResponse({ ...body, currency: null, total: '120' }));
    const draft = await createRestExtractor({ baseUrl: 'https://x.test', fetchImpl }).extract(image, 'JPY');
    expect(draft).toMatchObject({ currency: 'JPY', totalMinor: 120 });
  });

  it('rejects malformed payloads, HTTP errors and network failures', async () => {
    const bad = createRestExtractor({ baseUrl: 'https://x.test', fetchImpl: jest.fn(async () => jsonResponse({ total: 5 })) });
    await expect(bad.extract(image, 'UAH')).rejects.toMatchObject({ code: 'bad-response' });

    const failing = createRestExtractor({ baseUrl: 'https://x.test', fetchImpl: jest.fn(async () => jsonResponse({}, 502)) });
    await expect(failing.extract(image, 'UAH')).rejects.toMatchObject({ code: 'bad-response' });

    const offline = createRestExtractor({
      baseUrl: 'https://x.test',
      fetchImpl: jest.fn(async () => {
        throw new TypeError('Network request failed');
      }),
    });
    await expect(offline.extract(image, 'UAH')).rejects.toBeInstanceOf(ReceiptExtractionError);
  });

  it('needs the image bytes', async () => {
    const extractor = createRestExtractor({ baseUrl: 'https://x.test', fetchImpl: jest.fn() });
    await expect(extractor.extract({ ...image, base64: null }, 'UAH')).rejects.toMatchObject({ code: 'unsupported-image' });
  });
});

describe('createExtractor', () => {
  it('picks the demo parser unless an endpoint is configured', () => {
    expect(createExtractor({ receiptApiUrl: '' }).mode).toBe('demo');
    expect(createExtractor({ receiptApiUrl: 'https://receipts.example.test' }).mode).toBe('rest');
  });
});
