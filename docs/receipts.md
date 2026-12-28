# Receipt scanning

The scan flow is: pick or shoot a photo → an **extraction adapter** turns it into a
`ReceiptDraft` → the user checks the result → the add-expense form opens prefilled.
Nothing is saved until the user taps Save.

```
expo-image-picker ──► ReceiptExtractor ──► ReceiptDraft ──► TransactionForm
                      ├─ demo  (default, offline)
                      └─ rest  (EXPO_PUBLIC_RECEIPT_API_URL)
                               └─► server/receipt-proxy ─► demo | Claude | OpenAI
```

## Demo mode (default)

With no `EXPO_PUBLIC_RECEIPT_API_URL` the app uses `createDemoExtractor()`:

- Three sample receipts ship in `assets/receipts/`. They were drawn for this project by
  `npm run receipts:render` from the transcripts in `src/features/receipts/sampleTexts.ts`;
  every shop and address on them is invented and each one is stamped "demo receipt".
- There is no OCR on the device. For a sample, the "OCR" step is a lookup of its transcript,
  and `parseReceiptText()` does the real work: shop name, date (ISO, `dd.mm.yyyy`,
  US/European slash dates), grand total (skipping subtotal/tax/payment lines), currency
  from symbols and codes (`₴`, `грн`, `$`, `€`, ...), line items, a category hint, and a
  confidence score (1.0 when the items add up to the total).
- Any other photo is reported as unsupported: the photo is still attached and the user fills
  in the fields by hand.

The screens label all of this ("Demo mode", "Demo sample", "Demo extraction").

## REST adapter

Set `EXPO_PUBLIC_RECEIPT_API_URL` (and optionally `EXPO_PUBLIC_RECEIPT_API_TOKEN`) and the
app posts the photo to `{url}/v1/receipts/extract`:

```http
POST /v1/receipts/extract
Authorization: Bearer <EXPO_PUBLIC_RECEIPT_API_TOKEN>
Content-Type: application/json

{ "image": "<base64>", "mimeType": "image/jpeg", "currencyHint": "UAH" }
```

```json
{
  "merchant": "Brightbean Coffee",
  "date": "2026-11-02",
  "total": "9.34",
  "currency": "USD",
  "items": [{ "name": "Flat white", "amount": "4.75" }],
  "categoryHint": "dining",
  "confidence": 0.92
}
```

Amounts are decimal strings so no float ever touches money; the app converts them to
integer minor units with the currency's exponent. The response is validated with zod
(`extractionResponseSchema`); anything malformed becomes a "bad response" error instead of
a wrong amount. Any service that speaks this contract works, including a client's own OCR.

## server/receipt-proxy

LLM keys must not ship inside a mobile app, so the vision call runs on a small Node server
(`server/receipt-proxy`, no framework, Node 22.18+ runs the TypeScript directly).

| Variable | Meaning |
| --- | --- |
| `RECEIPT_PROVIDER` | `demo` (default), `anthropic` or `openai` |
| `ANTHROPIC_API_KEY` | Needed for `anthropic` |
| `OPENAI_API_KEY` | Needed for `openai` |
| `LLM_MODEL` | Overrides the model: default `claude-opus-5-5` (Anthropic) or `gpt-5-mini` (OpenAI) |
| `PROXY_ACCESS_TOKEN` | Shared bearer token the app must send. `anthropic` and `openai` do not start without it; with `demo` it may be empty |
| `PROXY_HOST` | Address to listen on, default `127.0.0.1`. Set `0.0.0.0` to reach the proxy from a phone |
| `PROXY_PORT` | Default 8787 |
| `PROXY_MAX_PER_MINUTE` | Requests per minute from one address, default 10 |
| `PROXY_MAX_PER_DAY` | Receipts per UTC day for all clients together, default 200 |
| `PROXY_ALLOWED_ORIGINS` | CORS allow-list for the web build |

The token is **not a secret**: `EXPO_PUBLIC_RECEIPT_API_TOKEN` is compiled into the app, and
anyone can read it from the bundle. It only keeps casual callers out; the daily limit is what
caps the bill. Both counters live in memory, so a restart resets them, and behind a reverse
proxy all clients share one address. A public release needs real user sign-in in front of the
proxy, plus a spending limit at the provider.

- **Anthropic** (`src/providers/anthropic.ts`): the official `@anthropic-ai/sdk`, the photo
  as a base64 image block, and structured output (`output_config.format` with a zod schema),
  so the model can only answer in the receipt shape. Refusals and truncated answers are
  turned into errors, never into partial data.
- **OpenAI** (`src/providers/openai.ts`): the official `openai` SDK with a zod response
  format, same contract.
- **Demo** returns a canned receipt chosen by the image hash, for wiring things up without
  keys.

Both LLM providers are unit-tested with the SDK client replaced by a stub, so the tests never
touch the network (`cd server/receipt-proxy && npm test`).

Model choice: `claude-opus-5-5` gives the best reading of crumpled or handwritten receipts.
For a high-volume or latency-sensitive deployment, `LLM_MODEL=claude-haiku-5-5` is much
cheaper and faster and is usually good enough for printed till receipts.
