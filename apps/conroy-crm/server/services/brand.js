// Branding (PHASE-1-BRIEF.md §5.1, §5.2, §7.8; API.md §2.2; ARCHITECTURE.md §4, §8): the business's name, logo, accent
// colour and sign-in link, and every route that serves them.
//
//   signed in    GET /api/brand, GET /api/brand/logo-<hash>-<size>.png, GET /api/brand/manifest.webmanifest
//                POST /api/brand/logo, PUT /api/brand, DELETE /api/brand/logo, POST /api/brand/signin-link/rotate
//                (the changes need settings.business, or security.manage for the link, and a fresh code; the database's
//                guards refuse them without, whatever this file does)
//   public       GET /api/public/brand/<link>, GET /s/<link>/logo-<hash>-<size>.png, /s/<link>/icon-<hash>-<size>.png
//                (the unguessable link is the only key; unknown links, old links and old hashes all get the same 404)
//
// Every query also says which business (tenant_id = $1): the first lock. Row-level security is the second, the guard
// triggers the third. Saving a name, logo or colour bumps brand_version, and the database tells every open page of
// that business (crm_events → events/sse.js), so changes show at once for everyone.
import { initialsOf } from '../../shared/initials.js';
import { createHash } from 'node:crypto';
import { HttpError } from '../http/errors.js';
import { reply } from '../http/server.js';
import { IMAGE_CSP } from '../http/headers.js';
import { audit } from '../audit/log.js';
import { logoSet, readPng, PngError, LOGO_SIZES } from './png.js';
import { newSigninLink } from './slug.js';
import { pickAccent, fixContrast, onAccent, tint, normHex, textOn } from '../../shared/accent.js';

export const MAX_ORIGINAL_BYTES = 2 * 1024 * 1024;           // the spec's 2 MB, on the file the owner chose
export const ORIGINAL_TYPES = Object.freeze(['image/png', 'image/jpeg', 'image/svg+xml']);
const ACCENT_SIZE = 192;                                       // the accent is read from the 192 px logo
const EMAIL_SIZE = 192;                                        // the inline logo in emails (shown at 48 px)

export const BRAND_WORDS = Object.freeze({
  tooBig: 'This file is bigger than 2 MB. Please choose one under 2 MB.',
  wrongType: 'Please choose a PNG, JPG or SVG picture.',
  initials: 'Please use one to three letters or numbers for the initials.',
  colour: 'Please choose a colour.',
});

export const logoKey = (tenantId, hash, size) => `t/${tenantId}/logo/${hash}-${size}.png`;

// Initials from a name (shared/initials.js): "Ocean Grill" → "OG", "Bakery" → "BA", "مطعم البحر" → "مب".
export { initialsOf };

// The brand as the pages see it (API.md §2.2 GET /api/brand).
export function brandOf(t) {
  const accent = String(t.accent_color).trim();
  return {
    name: t.name,
    accentColor: accent,
    onAccent: onAccent(accent),
    tint: tint(accent),
    accentSource: t.accent_source,
    logoKind: t.logo_kind,
    logoHash: t.logo_hash || null,
    initials: t.initials ? [...t.initials].slice(0, 2).join('') : initialsOf(t.name),
    initialsColor: t.initials_color ? String(t.initials_color).trim() : null,
    brandVersion: t.brand_version,
  };
}

const BRAND_COLUMNS = 'id, name, accent_color, accent_source, logo_kind, logo_hash, initials, initials_color, brand_version, signin_link';

async function tenantRow(c, tenantId, lock = false) {
  const { rows: [t] } = await c.query(`SELECT ${BRAND_COLUMNS} FROM crm.tenants WHERE id = $1${lock ? ' FOR UPDATE' : ''}`, [tenantId]);
  if (!t) throw new HttpError('not_found');
  return t;
}

// A small per-process cache of logo files (ARCHITECTURE.md §8), keyed by the full key (business, hash and size), so
// two businesses can never share an entry. Bounded by total bytes.
export function createLogoCache(maxBytes = 16 * 1024 * 1024) {
  const map = new Map();
  let total = 0;
  return {
    get(key) {
      const v = map.get(key);
      if (!v) return null;
      map.delete(key);
      map.set(key, v);
      return v;
    },
    set(key, bytes) {
      if (bytes.length > maxBytes / 4) return;
      if (map.has(key)) { total -= map.get(key).length; map.delete(key); }
      map.set(key, bytes);
      total += bytes.length;
      for (const [k, v] of map) { if (total <= maxBytes) break; map.delete(k); total -= v.length; }
    },
  };
}
const cache = createLogoCache();

async function readLogo(store, tenantId, hash, size) {
  const key = logoKey(tenantId, hash, size);
  const hit = cache.get(key);
  if (hit) return hit;
  const f = await store.get({ tenantId }, key);
  if (!f) return null;
  cache.set(key, f.bytes);
  return f.bytes;
}

// The safe answer for a logo or icon file (PHASE-1-BRIEF.md §7.8): exact type, nosniff (on every response), a
// sandbox CSP that lets nothing run, inline with a fixed file name.
function pngReply(bytes, cacheControl) {
  return reply.bytes({
    type: 'image/png',
    body: bytes,
    headers: {
      'Content-Security-Policy': IMAGE_CSP,
      'Content-Disposition': 'inline; filename="logo.png"',
      'Cache-Control': cacheControl,
    },
  });
}

// ---- Signed in --------------------------------------------------------------------------------------------------

// GET /api/brand (also for a session still waiting for its email code: it may read its own business row).
// A session still waiting for its email code (and sign-up's decoy cookie, which must look the same) sees the neutral
// sign-up page's colours only, never the business's brand (findings T1 and WEB-04).
const WAITING_ACCENT = '#334155';
export function neutralBrand() {
  return {
    accentColor: WAITING_ACCENT, onAccent: onAccent(WAITING_ACCENT), tint: tint(WAITING_ACCENT), accentSource: 'logo',
    logoKind: 'none', logoHash: null, initials: null, initialsColor: null, brandVersion: 0,
  };
}

export async function getBrand(rq) {
  if (rq.ctx.restriction === 'verify_email') return neutralBrand();
  return brandOf(await tenantRow(rq.db, rq.ctx.tenantId));
}

// GET /api/brand/logo-<hash>-<size>.png: this business's files only (the store refuses any other prefix). The current
// logo, or one replaced in the last day (its files row is still there), so a page that has not caught up yet still
// shows a picture.
export async function logoFile(rq) {
  const { db: c, ctx, params, deps } = rq;
  if (ctx.restriction === 'verify_email') return reply.notFound();   // no brand before the email code (see neutralBrand)
  const t = await tenantRow(c, ctx.tenantId);
  let ok = t.logo_hash === params.hash;
  if (!ok) {
    const { rows } = await c.query('SELECT 1 FROM crm.files WHERE tenant_id = $1 AND key = $2', [ctx.tenantId, logoKey(ctx.tenantId, params.hash, params.size)]);
    ok = rows.length > 0;
  }
  if (!ok) return reply.notFound();
  const bytes = await readLogo(deps.store, ctx.tenantId, params.hash, Number(params.size));
  if (!bytes) return reply.notFound();
  return pngReply(bytes, 'no-store');
}

// GET /api/brand/manifest.webmanifest: the home-screen app for this business (name, icons, theme colour). The page
// links it with crossorigin="use-credentials" so the browser sends the cookie.
export async function manifest(rq) {
  const t = await tenantRow(rq.db, rq.ctx.tenantId);
  const b = brandOf(t);
  const icons = b.logoHash
    ? [192, 512].map((size) => ({ src: `/api/brand/logo-${b.logoHash}-${size}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose: 'any' }))
    : [];
  const shortName = [...b.name].length > 12 ? [...b.name.split(/\s+/)[0]].slice(0, 12).join('') : b.name;
  const body = {
    name: b.name, short_name: shortName, start_url: '/home', scope: '/', display: 'standalone',
    background_color: '#ffffff', theme_color: b.accentColor, icons,
  };
  return reply.bytes({ type: 'application/manifest+json; charset=utf-8', body: Buffer.from(JSON.stringify(body), 'utf8') });
}

function header(rq, name) {
  const v = rq.req.headers[name];
  return typeof v === 'string' ? v.trim() : '';
}

// POST /api/brand/logo: one PNG the browser drew from the owner's file (or the initials logo it drew), ≤ 6 MB. The
// original's type and size come in headers (the 2 MB limit is the spec's, on the original). The PNG is checked and
// re-encoded at five sizes; nothing the browser sent is ever stored or served as it came.
export async function uploadLogo(rq) {
  const { db: c, ctx, deps, input } = rq;
  const originalType = header(rq, 'x-crm-original-type').toLowerCase();
  const originalBytesText = header(rq, 'x-crm-original-bytes');
  const kind = header(rq, 'x-crm-logo-kind') || 'upload';
  if (!/^\d{1,9}$/.test(originalBytesText)) throw new HttpError('invalid_input', { message: BRAND_WORDS.wrongType, fields: { logo: 'original_bytes' } });
  const originalBytes = Number(originalBytesText);
  if (originalBytes > MAX_ORIGINAL_BYTES) throw new HttpError('too_large', { message: BRAND_WORDS.tooBig });
  if (originalBytes < 1) throw new HttpError('invalid_input', { message: BRAND_WORDS.wrongType, fields: { logo: 'original_bytes' } });
  if (!ORIGINAL_TYPES.includes(originalType)) throw new HttpError('unsupported_type', { message: BRAND_WORDS.wrongType });
  if (kind !== 'upload' && kind !== 'initials') throw new HttpError('invalid_input', { fields: { logo: 'kind' } });
  let initials = null, initialsColor = null;
  if (kind === 'initials') {
    try { initials = decodeURIComponent(header(rq, 'x-crm-initials')).normalize('NFC'); } catch { initials = ''; }
    if (!/^[\p{L}\p{N}]{1,3}$/u.test(initials)) throw new HttpError('invalid_input', { message: BRAND_WORDS.initials, fields: { initials: 'format' } });
    initialsColor = normHex(header(rq, 'x-crm-initials-color'));
    if (!initialsColor || header(rq, 'x-crm-initials-color').toLowerCase() !== initialsColor) {
      throw new HttpError('invalid_input', { message: BRAND_WORDS.colour, fields: { initialsColor: 'format' } });
    }
    if (originalType !== 'image/png') throw new HttpError('unsupported_type', { message: BRAND_WORDS.wrongType });
  }

  let set;
  try {
    set = await logoSet(input);
  } catch (e) {
    if (e instanceof PngError) throw new HttpError('invalid_input', { message: e.publicMessage, fields: { logo: e.reason } });
    throw e;
  }
  const hash = createHash('sha256').update(set.sizes.get(512).png).digest('hex').slice(0, 16);
  const suggested = kind === 'initials' ? fixContrast(initialsColor).color : pickAccent(set.sizes.get(ACCENT_SIZE).rgba, ACCENT_SIZE, ACCENT_SIZE).color;

  // The store first (the same key always holds the same bytes, so a repeat is harmless), then the rows.
  const fctx = { tenantId: ctx.tenantId };
  for (const size of LOGO_SIZES) {
    await deps.store.put(fctx, logoKey(ctx.tenantId, hash, size), set.sizes.get(size).png, { contentType: 'image/png' });
  }
  for (const size of LOGO_SIZES) {
    const png = set.sizes.get(size).png;
    await c.query(`INSERT INTO crm.files (tenant_id, key, purpose, content_type, bytes, sha256, created_by)
      VALUES ($1, $2, 'logo', 'image/png', $3, $4, $5) ON CONFLICT (key) DO NOTHING`,
    [ctx.tenantId, logoKey(ctx.tenantId, hash, size), png.length, createHash('sha256').update(png).digest(), ctx.userId]);
  }
  const before = await tenantRow(c, ctx.tenantId, true);
  const source = kind === 'initials' ? 'initials' : 'logo';
  const { rows: [t] } = await c.query(`UPDATE crm.tenants SET logo_kind = $2, logo_hash = $3, initials = $4, initials_color = $5,
      accent_color = CASE WHEN accent_source = 'chosen' THEN accent_color ELSE $6 END,
      accent_source = CASE WHEN accent_source = 'chosen' THEN 'chosen' ELSE $7 END
    WHERE id = $1 RETURNING ${BRAND_COLUMNS}`, [ctx.tenantId, kind, hash, initials, initialsColor, suggested, source]);
  await audit(c, ctx, 'settings.brand_changed', { type: 'business', id: ctx.tenantId }, {
    detail: {
      change: 'logo', kind, originalType, originalBytes, logo: { from: before.logo_hash || null, to: hash },
      accentColor: { from: String(before.accent_color).trim(), to: String(t.accent_color).trim() },
    },
  });
  return { logoHash: hash, suggestedAccent: suggested, onAccent: onAccent(suggested) };
}

// The accent the logo itself suggests (for accentSource "logo" without a colour): read from the stored 192 px file.
async function logoAccent(deps, t) {
  if (t.logo_kind === 'initials' && t.initials_color) return fixContrast(String(t.initials_color).trim()).color;
  if (!t.logo_hash) return null;
  const bytes = await readLogo(deps.store, t.id, t.logo_hash, ACCENT_SIZE);
  if (!bytes) return null;
  const img = await readPng(bytes);
  return pickAccent(img.rgba, img.width, img.height).color;
}

// PUT /api/brand: name, accent colour (re-checked here: contrast 4.5 : 1 with its text, darkened if needed) and
// where the colour comes from.
export async function updateBrand(rq) {
  const { db: c, ctx, deps, input } = rq;
  const before = await tenantRow(c, ctx.tenantId, true);
  const set = {};
  if (input.name !== undefined) {
    const name = input.name.normalize('NFC').trim();
    if (!name) throw new HttpError('invalid_input', { fields: { name: 'required' } });
    set.name = name;
  }
  if (input.accentColor !== undefined) {
    set.accent_color = fixContrast(input.accentColor).color;
    set.accent_source = input.accentSource || 'chosen';
  } else if (input.accentSource !== undefined) {
    set.accent_source = input.accentSource;
    if (input.accentSource !== 'chosen') {
      const a = await logoAccent(deps, before);
      if (a) set.accent_color = a;
    }
  }
  const cols = Object.keys(set);
  let t = before;
  if (cols.length) {
    const { rows } = await c.query(`UPDATE crm.tenants SET ${cols.map((k, i) => `${k} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING ${BRAND_COLUMNS}`,
      [ctx.tenantId, ...cols.map((k) => set[k])]);
    t = rows[0];
    const changes = {};
    if (t.name !== before.name) changes.name = { from: before.name, to: t.name };
    if (String(t.accent_color).trim() !== String(before.accent_color).trim()) changes.accentColor = { from: String(before.accent_color).trim(), to: String(t.accent_color).trim() };
    if (t.accent_source !== before.accent_source) changes.accentSource = { from: before.accent_source, to: t.accent_source };
    if (Object.keys(changes).length) {
      await audit(c, ctx, 'settings.brand_changed', { type: 'business', id: ctx.tenantId }, { detail: { change: 'brand', ...changes } });
    }
  }
  return { brand: brandOf(t) };
}

// DELETE /api/brand/logo: back to the initials mark the pages draw from the name (no logo files).
export async function removeLogo(rq) {
  const { db: c, ctx } = rq;
  const before = await tenantRow(c, ctx.tenantId, true);
  if (before.logo_kind === 'none') return { brand: brandOf(before) };
  const { rows: [t] } = await c.query(`UPDATE crm.tenants SET logo_kind = 'none', logo_hash = NULL, initials = NULL, initials_color = NULL
    WHERE id = $1 RETURNING ${BRAND_COLUMNS}`, [ctx.tenantId]);
  await audit(c, ctx, 'settings.brand_changed', { type: 'business', id: ctx.tenantId }, {
    detail: { change: 'logo_removed', logo: { from: before.logo_hash, to: null } },
  });
  return { brand: brandOf(t) };
}

// POST /api/brand/signin-link/rotate: Make a new link. The old one stops at once (it is simply no longer any
// business's link, so it gets the same 404 as one that never existed).
export async function rotateLink(rq) {
  const { db: c, ctx, deps } = rq;
  const { rows: [t] } = await c.query('SELECT slug FROM crm.tenants WHERE id = $1 FOR UPDATE', [ctx.tenantId]);
  if (!t) throw new HttpError('not_found');
  for (let i = 0; ; i++) {
    const link = newSigninLink(t.slug, deps.ids.crockford);
    await c.query('SAVEPOINT rotate');
    try {
      await c.query('UPDATE crm.tenants SET signin_link = $2 WHERE id = $1', [ctx.tenantId, link]);
      await c.query('RELEASE SAVEPOINT rotate');
      await audit(c, ctx, 'settings.signin_link_rotated', { type: 'business', id: ctx.tenantId });
      return { signinLink: link };
    } catch (e) {
      await c.query('ROLLBACK TO SAVEPOINT rotate');
      if (e?.code !== '23505' || i >= 4) throw e;   // the 1-in-a-quadrillion clash: try another
    }
  }
}

// ---- Public: the branded sign-in page ---------------------------------------------------------------------------

async function publicRow(rq) {
  const { rows: [b] } = await rq.deps.pools.web.query(
    'SELECT tenant_id, name, logo_kind, logo_hash, initials, initials_color, accent_color FROM crm.public_brand($1)', [rq.params.link]);
  return b || null;
}

// GET /api/public/brand/<link>
export async function publicBrand(rq) {
  const b = await publicRow(rq);
  if (!b) return reply.notFound();
  const accent = String(b.accent_color).trim();
  const link = rq.params.link;
  return {
    name: b.name, accentColor: accent, onAccent: onAccent(accent),
    logoUrl: b.logo_hash ? `/s/${link}/logo-${b.logo_hash}-512.png` : null,
    iconUrl: b.logo_hash ? `/s/${link}/icon-${b.logo_hash}-64.png` : null,
  };
}

// GET /s/<link>/logo-<hash>-<size>.png and /s/<link>/icon-<hash>-<size>.png: that business's current files only.
// "private" caching, never "public": a shared cache must not keep a business's logo after its link changes.
export async function publicLogo(rq) {
  const b = await publicRow(rq);
  if (!b || !b.logo_hash || b.logo_hash !== rq.params.hash) return reply.notFound();
  const bytes = await readLogo(rq.deps.store, b.tenant_id, b.logo_hash, Number(rq.params.size));
  if (!bytes) return reply.notFound();
  return pngReply(bytes, 'private, max-age=86400');
}

// ---- Email: the logo as an inline attachment (mail sender) -------------------------------------------------------

// → { cid, contentType, content } or null when the business has no logo (the email shows the name only).
export async function emailLogo(store, tenantId, logoHash, domain) {
  if (!logoHash) return null;
  const bytes = await readLogo(store, tenantId, logoHash, EMAIL_SIZE);
  if (!bytes) return null;
  return { cid: `logo.${logoHash}@${domain}`, contentType: 'image/png', content: bytes };
}

export { textOn };
