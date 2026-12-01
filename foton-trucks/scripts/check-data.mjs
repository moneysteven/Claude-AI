// Guards the data rules from the brief. Runs before every dev/build and
// fails the build on a hard error, so a wrong photo or a typo in a price
// can't reach the live site.
//
//   npm run check:data

import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = async (p) => JSON.parse(await readFile(path.join(root, p), 'utf8'));

const { trucks } = await read('src/data/trucks.json');
const { prices } = await read('src/data/prices.json');
const { images: imageMeta } = await read('src/data/images.json');
const { models: notes } = await read('src/data/model-notes.json');
const imageFiles = new Set(await readdir(path.join(root, 'images')));

const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

// ── Trucks ──────────────────────────────────────────────────────────────────
const CATEGORIES = ['Tippers', 'Refrigerated', 'Tractor Heads', 'Cargo', 'Mixers'];
const ids = new Set();
for (const t of trucks) {
  if (ids.has(t.id)) err(`Duplicate truck id: ${t.id}`);
  ids.add(t.id);
  if (!/^[a-z0-9-]+$/.test(t.id)) err(`${t.id}: id must be lowercase letters, numbers and dashes (it becomes the URL).`);
  for (const f of ['name', 'category', 'summary', 'source_url', 'specs', 'images']) {
    if (t[f] === undefined) err(`${t.id}: missing "${f}"`);
  }
  if (!CATEGORIES.includes(t.category)) err(`${t.id}: unknown category "${t.category}"`);
  for (const [k, v] of Object.entries(t.specs ?? {})) {
    if (typeof v !== 'string' || !v.trim()) err(`${t.id}: spec "${k}" is empty — remove the field instead of leaving it blank.`);
  }
  if (!notes[t.id]?.source_name) warn(`${t.id}: no source_name in src/data/model-notes.json (the source line will show the domain).`);
  for (const img of t.images ?? []) {
    if (!imageFiles.has(img)) err(`${t.id}: image "${img}" is not in /images`);
    if (!imageMeta[img]?.alt) err(`${t.id}: image "${img}" has no alt text in src/data/images.json`);
  }
}

// ── Image rules from the brief ──────────────────────────────────────────────
const uses = (id, file) => trucks.find((t) => t.id === id)?.images.includes(file);
const LIGHT_TIPPER = 'foton-job-ready-tipper.webp';
const AUMARK_REEFER = ['auman-job-ready-refrigerated-chiller.webp', 'auman-job-ready-refrigerated-fridgeT.webp'];
const BRAND_ONLY = ['auman-galaxy-fotonintl-gallery.jpg', 'auman-galaxus-6x4-brochure-cover.jpg', 'auman-job-ready-box-body.webp'];

for (const t of trucks) {
  if (t.category === 'Tippers' && t.images.includes(LIGHT_TIPPER)) {
    err(`${t.id}: ${LIGHT_TIPPER} is a light Aumark S tipper — not allowed on a heavy tipper page.`);
  }
  for (const f of AUMARK_REEFER) {
    if (t.images.includes(f) && t.id !== 'aumark-s-job-ready-refrigerated') {
      err(`${t.id}: ${f} shows the light/medium Aumark S — only allowed on the Aumark S model.`);
    }
  }
  for (const f of BRAND_ONLY) {
    if (t.images.includes(f)) err(`${t.id}: ${f} is brand/lifestyle art, not a photo of this model.`);
  }
  if (t.images.includes('auman-6056-8x4-tolva-e6.webp') && t.id !== 'auman-6056-8x4-tolva') {
    err(`${t.id}: the 6056 photo may only be used on the Auman 6056 page.`);
  }
  if (/est-a/.test(t.id) && t.images.some((f) => /galax/.test(f))) {
    err(`${t.id}: Galaxy/Galaxus photos are not allowed on the EST-A page.`);
  }
}
// Each official photo belongs to exactly one model.
const owner = new Map();
for (const t of trucks) {
  for (const f of t.images) {
    if (owner.has(f) && owner.get(f) !== t.id) err(`${f} is listed on both ${owner.get(f)} and ${t.id}.`);
    owner.set(f, t.id);
  }
}
if (uses('auman-d-bj1186-refrigerated', AUMARK_REEFER[0]) || uses('auman-d-bj1186-refrigerated', AUMARK_REEFER[1])) {
  err('auman-d-bj1186-refrigerated must not use Aumark S refrigerated photos.');
}

// ── Prices ──────────────────────────────────────────────────────────────────
const AMOUNT = /^\d{1,3}(,?\d{3})*(\.\d{1,2})?$/;
const seen = new Set();
for (const p of prices) {
  if (!ids.has(p.id)) err(`prices.json: "${p.id}" is not a truck id in trucks.json`);
  if (seen.has(p.id)) err(`prices.json: "${p.id}" appears twice`);
  seen.add(p.id);
  for (const f of ['price_jmd', 'price_usd', 'deposit_jmd', 'deposit_usd']) {
    const v = (p[f] ?? '').trim();
    if (v && !AMOUNT.test(v)) err(`prices.json: ${p.id}.${f} = "${v}" — use numbers only, e.g. "18500000" or "18,500,000" (no J$/US$).`);
  }
  for (const [k, v] of Object.entries(p.payment_links ?? {})) {
    const s = (v ?? '').trim();
    if (s && !/^https:\/\/\S+$/.test(s) && !/^[A-Za-z0-9_-]+$/.test(s)) {
      err(`prices.json: ${p.id}.payment_links.${k} must be an https:// link or a bare Fygaro button id.`);
    }
    if (s.startsWith('http://')) err(`prices.json: ${p.id}.payment_links.${k} must use https://`);
  }
}
for (const id of ids) if (!seen.has(id)) warn(`prices.json has no record for ${id} — it will show "Price on request".`);

// ── Site config (light checks) ──────────────────────────────────────────────
try {
  const src = await readFile(path.join(root, 'src/data/site.config.ts'), 'utf8');
  const field = (name) => src.match(new RegExp(`\\b${name}:\\s*'([^']*)'`))?.[1] ?? '';
  const wa = field('whatsappNumber');
  if (wa && !/^\d{8,15}$/.test(wa)) err(`site.config.ts: whatsappNumber must be digits only in international format (e.g. 1876XXXXXXX), got "${wa}".`);
  const url = field('siteUrl');
  if (url && !/^https:\/\/[^/\s]+(\/[^\s]*)?$/.test(url)) err(`site.config.ts: siteUrl must start with https://, got "${url}".`);
  const provider = field('paymentProvider');
  if (provider && !['fygaro', 'stripe'].includes(provider)) err(`site.config.ts: paymentProvider must be 'fygaro' or 'stripe'.`);
  if (/\bsk_(live|test)_/.test(src)) err('site.config.ts contains a Stripe SECRET key (sk_…). Remove it — never put secret keys in this project.');
  if (!field('businessName')) warn('site.config.ts: businessName is blank (fine while you set up; fill it in before going live).');
  if (!url) warn('site.config.ts: siteUrl is blank — canonical links, sitemap URLs and share images need it before going live.');
} catch (e) {
  warn(`Could not read site.config.ts: ${e.message}`);
}

for (const w of warnings) console.warn(`[check:data] warning: ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`[check:data] ERROR: ${e}`);
  console.error(`[check:data] ${errors.length} error(s). Fix them before building.`);
  process.exit(1);
}
console.log(`[check:data] OK — ${trucks.length} trucks, ${prices.length} price records, image rules respected.`);
