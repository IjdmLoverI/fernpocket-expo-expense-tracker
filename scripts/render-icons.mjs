// Renders the Fernpocket app icon, adaptive icon, splash mark and favicon from one SVG.
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'assets', 'images');
mkdirSync(out, { recursive: true });

// A fern frond growing out of a pocket: leaflets shrink towards the tip on both sides of the stem.
const leaflet = (x, y, length, side, fill) => {
  const dir = side === 'left' ? -1 : 1;
  const tipX = x + dir * length;
  const tipY = y - length * 0.45;
  return `<path d="M${x} ${y} Q ${x + dir * length * 0.45} ${y - length * 0.75} ${tipX} ${tipY} Q ${x + dir * length * 0.6} ${y - length * 0.05} ${x} ${y} z" fill="${fill}"/>`;
};

const mark = (leaf = '#DCEFE2', pocket = '#FFFFFF') => `
  <path d="M512 600 C 512 470 516 330 540 190" stroke="${leaf}" stroke-width="22" fill="none" stroke-linecap="round"/>
  ${[0, 1, 2, 3, 4, 5]
    .map((i) => {
      const y = 560 - i * 66;
      const x = 512 + i * 4.5;
      const length = 190 - i * 26;
      return leaflet(x, y, length, 'left', leaf) + leaflet(x, y - 22, length, 'right', leaf);
    })
    .join('')}
  <path d="M250 560 h524 v100 c0 150 -120 250 -262 250 s-262 -100 -262 -250 z" fill="${pocket}"/>
  <path d="M330 630 h364" stroke="#2B7448" stroke-width="22" stroke-linecap="round" opacity="0.35"/>`;

const svg = ({ background, size = 1024, inset = 1, rounded = true }) => `
  <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
    ${background ? `<rect width="1024" height="1024" rx="${rounded ? 220 : 0}" fill="${background}"/>` : ''}
    <g transform="translate(${512 - 512 * inset} ${512 - 512 * inset}) scale(${inset})">${mark()}</g>
  </svg>`;

const targets = [
  { file: 'icon.png', size: 1024, markup: svg({ background: '#2B7448', rounded: false }) },
  { file: 'adaptive-icon.png', size: 1024, markup: svg({ inset: 0.66 }) },
  { file: 'splash-icon.png', size: 512, markup: svg({ background: '#2B7448', size: 512 }) },
  { file: 'favicon.png', size: 64, markup: svg({ background: '#2B7448', size: 64 }) },
];

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
for (const target of targets) {
  const context = await browser.newContext({ viewport: { width: target.size, height: target.size } });
  const page = await context.newPage();
  await page.setContent(`<html><body style="margin:0;background:transparent">${target.markup}</body></html>`);
  await page.screenshot({ path: join(out, target.file), omitBackground: true });
  await context.close();
  console.log(`rendered ${target.file}`);
}
await browser.close();
