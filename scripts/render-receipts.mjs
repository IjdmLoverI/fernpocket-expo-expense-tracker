// Draws the bundled demo receipts as PNGs from the same transcripts the demo parser reads,
// so the picture and the "OCR" text can never drift apart. Run: npm run receipts:render
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { SAMPLE_RECEIPT_TEXTS } from '../src/features/receipts/sampleTexts.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'assets', 'receipts');
mkdirSync(out, { recursive: true });

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function lineHtml(line, index) {
  const parts = line.split(/\s{2,}/);
  const isTotal = /TOTAL|ВСЬОГО/i.test(line) && !/sub/i.test(line);
  const cls = index === 0 ? 'shop' : isTotal ? 'total' : /DEMO|ДЕМО/.test(line) ? 'demo' : '';
  if (parts.length === 2) {
    return `<div class="row ${cls}"><span>${escape(parts[0])}</span><span>${escape(parts[1])}</span></div>`;
  }
  return `<div class="line ${cls}">${escape(line)}</div>`;
}

function page(sample, tilt) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body { margin: 0; width: 600px; height: 900px; display: flex; align-items: center; justify-content: center;
      background: radial-gradient(circle at 30% 20%, #6b7f73, #3e4a43); font-family: 'Courier New', monospace; }
    .paper { width: 420px; padding: 34px 30px 46px; background: linear-gradient(180deg, #fbfaf4, #f1eee2);
      box-shadow: 0 18px 40px rgba(0,0,0,.35); transform: rotate(${tilt}deg); color: #23262a; font-size: 19px; line-height: 1.55;
      clip-path: polygon(0 0, 100% 0, 100% 97%, 95% 100%, 90% 97%, 85% 100%, 80% 97%, 75% 100%, 70% 97%, 65% 100%, 60% 97%,
        55% 100%, 50% 97%, 45% 100%, 40% 97%, 35% 100%, 30% 97%, 25% 100%, 20% 97%, 15% 100%, 10% 97%, 5% 100%, 0 97%); }
    .shop { font-size: 25px; font-weight: 700; text-align: center; letter-spacing: 1px; margin-bottom: 6px; }
    .line { text-align: center; color: #555b60; }
    .row { display: flex; justify-content: space-between; gap: 18px; }
    .total { font-weight: 700; font-size: 23px; border-top: 2px dashed #9aa0a6; margin-top: 10px; padding-top: 10px; }
    .demo { margin-top: 22px; font-size: 14px; color: #b23a2b; text-align: center; border: 2px solid #b23a2b; padding: 4px; }
  </style></head><body><div class="paper">${sample.lines.map(lineHtml).join('')}</div></body></html>`;
}

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
const context = await browser.newContext({ viewport: { width: 600, height: 900 }, deviceScaleFactor: 1 });
const tab = await context.newPage();
const tilts = [-1.6, 1.2, -0.8];
for (const [index, sample] of SAMPLE_RECEIPT_TEXTS.entries()) {
  await tab.setContent(page(sample, tilts[index % tilts.length]));
  await tab.screenshot({ path: join(out, `${sample.id}.png`) });
  console.log(`rendered ${sample.id}.png`);
}
await browser.close();
