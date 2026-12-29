/* The owner app's own icons: node tools/art/owner-icons.mjs (needs Playwright). */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = new URL('../../site/owner/', import.meta.url).pathname;
const crown = '<path d="M6.5 33.5C6 26 4.5 18 3 11.5c4 5 8 8.7 12 11.500 3.500-5.500 6.500-12 9-19 2.600 7 5.700 13.300 9.500 18.700 4-3 7.700-6.900 11.500-12.200-1.700 7.500-2.600 15-3 22.700-12-2-24-2-35.500.3Z"/><path d="M7.500 39.500c11.500-2 22.500-2 34-.4"/>';
/* Ivory with a champagne frame, so it is not mistaken for the shop's dark icon. */
const art = (round, scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="${round}" fill="#F7F4EE"/><rect x="${50 - 41 * scale}" y="${50 - 41 * scale}" width="${82 * scale}" height="${82 * scale}" rx="${20 * scale}" fill="#E6DFD4" stroke="#C8B08A" stroke-width="${2.6 * scale}"/><g transform="translate(50 50) scale(${1.15 * scale}) translate(-24 -22.500)" fill="none" stroke="#2F2A25" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${crown}</g></svg>`;
writeFileSync(`${out}icon.svg`, art(24, 1));
const b = await chromium.launch(), p = await b.newPage();
for (const [name, size, scale] of [['icon-180', 180, 1], ['icon-192', 192, 1], ['icon-512', 512, 1], ['icon-mask', 512, .8]]) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${art(0, scale)}`);
  await p.screenshot({ path: `${out}${name}.png` });
}
await b.close();
