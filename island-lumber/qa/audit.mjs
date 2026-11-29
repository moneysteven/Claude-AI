// Copy and media audit (7.1, 7.2) on the built pages, in a browser (reduced motion, so every
// piece of copy is laid out statically). Writes qa/audit.txt; exits non-zero on any failure.
//   npm run build && npm run preview &   then   node qa/audit.mjs [baseURL] [path/to/brief.txt]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as content from '../src/data/content.js';
import { site } from '../site.config.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BASE = process.argv[2] || 'http://localhost:4173';
const BRIEF = process.argv[3] || process.env.BRIEF || '';
const PAGES = ['/', '/products/', '/pro/', '/careers/', '/404.html'];
const out = [];
let failures = 0;
const ok = (name, pass, detail = '') => {
  if (!pass) failures++;
  out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? `\n      ${detail}` : ''}`);
};
const norm = (s) => s.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();

// Every string the site may show: the copy (content.js), the facts (site.config.js).
const allowed = [];
const collect = (v) => {
  if (typeof v === 'string') allowed.push(norm(v));
  else if (Array.isArray(v)) v.forEach(collect);
  else if (v && typeof v === 'object') Object.values(v).forEach(collect);
};
collect(content);
collect(site);
// Numbers the odometer reels and counters print one digit at a time.
allowed.push('0123456789', '1965', '2026', ...Array.from({ length: 62 }, (_, i) => String(1965 + i)));
for (const ph of content.visit.phones) allowed.push(norm(`${ph.label} ${ph.display}`));
const DYNAMIC = [/^\d{2}\/\d{2}$/, /^\d{1,2}:\d{2} (AM|PM)$/]; // yard counter, the yard's-day clock
const isAllowed = (t) => {
  const s = t.replace(/^["']+|["']+$/g, '').trim(); // typographic quote marks around the reviews
  return !s || DYNAMIC.some((re) => re.test(s)) || allowed.some((a) => a.includes(s));
};

const BANNED = ['elevate', 'unleash', 'unlock', 'seamless', 'curated', 'journey', 'nestled', 'testament', 'discover', 'immerse',
  'crafted with love', 'world-class', 'cutting-edge', 'one-stop shop', 'look no further'];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
let emDashes = 0;
const unknownText = new Set();
const banned = new Set();
for (const p of PAGES) {
  const page = await ctx.newPage();
  await page.goto(`${BASE}${p}`, { waitUntil: 'load' });
  await page.waitForTimeout(900);
  const d = await page.evaluate(() => {
    const texts = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement.closest('script, style, svg, template, noscript') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.textContent.trim()) texts.push(n.textContent);
    const imgs = [...document.querySelectorAll('img')].map((i) => ({ src: i.getAttribute('src'), srcset: i.getAttribute('srcset') || '', alt: i.getAttribute('alt'), cls: i.closest('[class]')?.className || '' }));
    const sources = [...document.querySelectorAll('source')].map((s) => s.getAttribute('srcset'));
    const headings = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter((h) => h.getClientRects().length || h.closest('.season__v')).map((h) => Number(h.tagName[1]));
    const h1s = document.querySelectorAll('h1').length;
    const comments = [];
    const cw = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_COMMENT);
    for (let n = cw.nextNode(); n; n = cw.nextNode()) comments.push(n.textContent.trim());
    const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent);
    return {
      texts, imgs, sources, headings, h1s, comments, ld,
      title: document.title, description: document.querySelector('meta[name="description"]')?.content || '',
      ariaLabels: [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')),
      owners: document.querySelectorAll('[data-owner]').length,
    };
  });
  // Visible text: every fragment is part of the copy or the facts.
  for (const t of d.texts) {
    for (const part of t.split('·').map(norm).filter((x) => x && !/^[→←·,.]+$/.test(x))) {
      if (!isAllowed(part)) unknownText.add(`${p}: "${part.slice(0, 80)}"`);
    }
  }
  const visible = [d.title, d.description, ...d.texts, ...d.imgs.map((i) => i.alt || ''), ...d.ariaLabels].join('\n');
  emDashes += (visible.match(/—/g) || []).length;
  for (const w of BANNED) if (new RegExp(`\\b${w}\\b`, 'i').test(visible)) banned.add(`${p}: ${w}`);
  if (/\bexperience\b/i.test(visible)) banned.add(`${p}: experience (check the use)`);
  ok(`${p}  no "[Owner" text visible`, !/\[Owner/.test(d.texts.join(' ')));
  ok(`${p}  owner notes kept as HTML comments`, d.comments.filter((c) => c.includes('[Owner')).length > 0 || p === '/404.html', `${d.comments.filter((c) => c.includes('[Owner')).length} comments, ${d.owners} elements marked for ?review=1`);
  ok(`${p}  one H1`, d.h1s === 1, `found ${d.h1s}`);
  const skips = [];
  d.headings.forEach((lv, i) => { if (i && lv > d.headings[i - 1] + 1) skips.push(`h${d.headings[i - 1]}->h${lv}`); });
  ok(`${p}  no skipped heading levels`, !skips.length, skips.join(', '));
  const badAlt = d.imgs.filter((i) => i.alt === null);
  ok(`${p}  every image has alt text (decorative ones empty)`, !badAlt.length, badAlt.map((i) => i.src).join(', '));
  const urls = [...d.imgs.flatMap((i) => [i.src, ...i.srcset.split(',').map((s) => s.trim().split(/\s+/)[0])]), ...d.sources.flatMap((s) => s.split(',').map((x) => x.trim().split(/\s+/)[0]))].filter(Boolean);
  const foreign = urls.filter((u) => !/^\/(media\/(img|seq)\/|brand\/)/.test(u));
  ok(`${p}  every image comes from the graded media (or the seal)`, !foreign.length, foreign.slice(0, 5).join(', '));
  if (p === '/') {
    let j = null;
    try { j = JSON.parse(d.ld[0]); } catch { /* reported below */ }
    const want = {
      '@type': 'HardwareStore,HomeAndConstructionBusiness', name: 'Island Lumber Company, Inc.', alternateName: 'Island Lumber Co.',
      telephone: '+1-508-228-2600', faxNumber: '+1-508-228-3477', email: 'ilcack@islandlumber.net', foundingDate: '1965',
    };
    const bad = j ? Object.entries(want).filter(([k, v]) => String(j[k]) !== v).map(([k]) => k) : ['unparseable'];
    if (j) {
      if (j.founder?.name !== 'Charles W. Fisher') bad.push('founder');
      if (j.address?.streetAddress !== '1 Polpis Road' || j.address?.postalCode !== '02554' || j.address?.addressLocality !== 'Nantucket') bad.push('address');
      if (j.geo?.latitude !== 41.270935 || j.geo?.longitude !== -70.082773) bad.push('geo');
      const hours = JSON.stringify(j.openingHoursSpecification);
      if (!/Monday.*Friday.*07:30.*16:30/.test(hours) || !/Saturday.*07:30.*12:00/.test(hours)) bad.push('openingHours');
      if (j.areaServed?.name !== 'Nantucket, Massachusetts') bad.push('areaServed');
      if (!(j.sameAs || []).includes(site.instagram) || !(j.sameAs || []).includes(site.facebook)) bad.push('sameAs');
      if ('aggregateRating' in j || 'priceRange' in j || 'review' in j) bad.push('rating/price present');
    }
    ok('/  JSON-LD: verified fields only, exact values, no rating or price', !bad.length, bad.join(', '));
  }
  await page.close();
}
await browser.close();

ok('visible text is all from section 4 copy, the site facts or interface labels', !unknownText.size, [...unknownText].slice(0, 12).join('\n      '));
ok('no banned words', !banned.size, [...banned].join(', '));
ok('at most one em dash on the site', emDashes <= 1, `found ${emDashes}`);

// The copy itself is in the brief (quotes and apostrophes normalised).
if (BRIEF && fs.existsSync(BRIEF)) {
  const brief = norm(fs.readFileSync(BRIEF, 'utf8'));
  const skip = new Set([...Object.values(content.ui).flatMap((v) => (typeof v === 'string' ? [norm(v)] : Object.values(v).map(norm))),
    ...Object.values(content.media).map((m) => norm(m.alt)), ...Object.values(content.meta).flatMap((m) => [norm(m.title), norm(m.description)])]);
  const strings = [];
  const walk = (v, key = '') => {
    if (typeof v === 'string') { if (!skip.has(norm(v)) && !/^(#|[a-z0-9-]+$|https?:)/.test(v) && !['owner', 'ownerEndpoint', 'id', 'key', 'swatch', 'hero', 'detail', 'photo', 'photoNoPeople', 'href', 'num', 'tel', 'alt'].includes(key)) strings.push(norm(v)); }
    else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
    else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(x, k));
  };
  const { media, meta, ui, nav, ...copy } = content;
  walk(copy);
  const missing = strings.filter((s) => !brief.includes(s.replace(/^"|"$/g, '')));
  ok(`every copy string appears in the brief verbatim (${strings.length} strings; curly quotes normalised)`, !missing.length, missing.slice(0, 10).join('\n      '));
} else {
  out.push('SKIP  copy-vs-brief check (pass the brief path as the second argument)');
}

// Media: every photo went through the LUT (grade manifest), sequences copied as supplied.
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/media/manifest.json'), 'utf8'));
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/grade.config.json'), 'utf8'));
const photos = ['photos', 'people'].flatMap((g) => fs.readdirSync(path.join(ROOT, 'media-source', g)).filter((f) => /\.(jpe?g|png)$/i.test(f)).map((f) => f.replace(/\.[^.]+$/, '')));
const ungraded = photos.filter((k) => !manifest.images[k]?.graded);
ok(`all ${photos.length} photos graded through ${config.lut}`, !ungraded.length, ungraded.join(', '));
ok('both video posters graded', ['ilco-store-aisle-loop-720-poster', 'ilco-christmas-trees-loop-720-poster'].every((k) => manifest.images[k]));

// Contrast for every theme's text colours (WCAG 2.2 AA: 4.5:1 for text).
const lum = (hex) => {
  const c = hex.replace('#', '').match(/../g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const { THEMES } = await import('../src/js/themes.js').catch(() => ({ THEMES: null }));
const themes = THEMES || {
  cream: { bg: '#F6F2EA', fg: '#1E2B45', fg2: '#5B6475', label: '#8A5530' }, paper: { bg: '#EFE9DE', fg: '#1E2B45', fg2: '#5B6475', label: '#8A5530' },
  ink: { bg: '#1E2B45', fg: '#F6F2EA', fg2: '#B9BFCB', label: '#B9BFCB' }, forest: { bg: '#2F4537', fg: '#F6F2EA', fg2: '#BCC6BC', label: '#BCC6BC' },
  dusk: { bg: '#EFE2CF', fg: '#1E2B45', fg2: '#5B6475', label: '#8A5530' }, night: { bg: '#141B2B', fg: '#F6F2EA', fg2: '#B9BFCB', label: '#B9BFCB' },
};
const pairs = Object.entries(themes).flatMap(([n, t]) => ['fg', 'fg2', 'label'].map((k) => [`${n} ${k}`, ratio(t[k], t.bg)]));
pairs.push(['harbor link/focus on cream', ratio('#295DA3', '#F6F2EA')], ['cedar error text on cream', ratio('#8A5530', '#F6F2EA')], ['ink headline on the rings (lightest wood)', ratio('#1E2B45', '#EFE6D2')], ['ink on the rings (latewood mix)', ratio('#1E2B45', '#DCC6A3')]);
const low = pairs.filter(([, r]) => r < 4.5);
ok('text contrast meets WCAG AA (4.5:1) on every ground', !low.length, pairs.map(([n, r]) => `${n} ${r.toFixed(2)}`).join(' · '));

const report = `${out.join('\n')}\n\n${failures ? `${failures} check(s) failed` : 'All audit checks passed'}\n`;
fs.writeFileSync(path.join(ROOT, 'qa/audit.txt'), report);
console.log(report);
process.exit(failures ? 1 : 0);
