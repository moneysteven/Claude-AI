/* Globe texture for the hero, from Natural Earth outlines (public domain). */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { geoEquirectangular, geoPath, geoGraticule } from 'd3-geo';
import { feature } from 'topojson-client';
const { chromium } = createRequire(import.meta.url)('playwright');
const world = JSON.parse(readFileSync(new URL('../../node_modules/world-atlas/countries-110m.json', import.meta.url)));
const path = geoPath(geoEquirectangular().scale(1024 / (2 * Math.PI)).translate([512, 256]));
const fills = ['#87B342', '#F2B84B', '#5EAD7D', '#E88C5A', '#D9CF6A'];
const lands = feature(world, world.objects.countries).features.map((f, i) => `<path d="${path(f)}" fill="${fills[(i * 7) % 5]}" stroke="#F7F3E4" stroke-width=".7"/>`).join('');
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1024, height: 512 } });
await p.setContent(`<body style="margin:0"><svg width="1024" height="512"><rect width="1024" height="512" fill="#3E8FC2"/><path d="${path(geoGraticule().step([30, 30])())}" fill="none" stroke="#fff" stroke-opacity=".3"/>${lands}</svg>`);
const cdp = await p.context().newCDPSession(p);
writeFileSync(new URL('../../site/assets/hero/globe.webp', import.meta.url), Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 82 })).data, 'base64'));
await b.close();
