/* Contact sheet of the clip-art, for checking by eye: node sheet.mjs out.png */
import { createRequire } from 'node:module';
import { art, pic } from './clipart.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1320, height: 900 } });
await p.setContent(`<body style="margin:8px;display:flex;flex-wrap:wrap;gap:8px;font:13px sans-serif">${Object.keys(art).map((k) => `<div>${pic(k, 110)}<br>${k}</div>`).join('')}`);
await p.screenshot({ path: process.argv[2], fullPage: true }); await b.close();
