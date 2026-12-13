// The business's look on every signed-in page (UI.md §1.3, §20; PHASE-1-BRIEF.md §5.2): the accent colours, the logo
// and name in the header and menu, the tab title "<page> · <business>", the tab icon and home-screen icon, and the
// web app manifest. Everything is drawn from the brand the server sends, and drawn again in place (no reload) when
// the live stream says the brand changed (events.js) or any answer carries a newer X-CRM-Brand-Version (api.js).
import { h, setVar } from './dom.js';
import { api } from './api.js';
import { initials } from './accounts.js';
import { tint as tintOf, textOn, isHex, DEFAULT_ACCENT } from '../shared/accent.js';

let current = null;       // the brand on screen
let page = '';            // the page part of the tab title
let loading = null;
let again = false;        // a refresh asked for while one was in flight

// From GET /api/session's business (the first draw) or GET /api/brand (every refresh).
export function brandFrom(b) {
  const accent = isHex(b?.accentColor) ? b.accentColor : DEFAULT_ACCENT;
  return {
    name: String(b?.name || ''),
    accentColor: accent,
    onAccent: isHex(b?.onAccent) ? b.onAccent : textOn(accent),
    tint: isHex(b?.tint) ? b.tint : tintOf(accent),
    logoHash: /^[0-9a-f]{16}$/.test(b?.logoHash || '') ? b.logoHash : null,
    initials: b?.initials || initials(b?.name),
    brandVersion: Number(b?.brandVersion || 0),
  };
}

export const currentBrand = () => current;
export const logoUrl = (hash, size) => `/api/brand/logo-${hash}-${size}.png`;

// The logo for a place on the page. size: the drawn size in px (32 in the top bar, 64 in the side menu). The file is
// twice that (sharp on phones); with no logo, the initials in the accent colour.
export function logoMark(size = 32, brand = current) {
  const b = brand || brandFrom({});
  const file = size <= 32 ? 64 : size <= 96 ? 192 : 512;
  const el = b.logoHash
    ? h('img', { class: `brand-logo brand-logo-${size}`, src: logoUrl(b.logoHash, file), alt: '', width: String(size), height: String(size), dataset: { brandLogo: String(size), logoHash: b.logoHash } })
    : h('span', { class: `brand-mark brand-mark-${size <= 32 ? 'sm' : 'lg'}`, 'aria-hidden': 'true', dataset: { brandLogo: String(size) } }, b.initials);
  return el;
}

function headLink(selector, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) { el = document.createElement('link'); document.head.append(el); }
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

// The tab icon when there is no logo file: the initials drawn on a canvas (a data: URL, allowed by the page's CSP).
function initialsIcon(b) {
  try {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = b.accentColor;
    g.beginPath();
    g.roundRect ? g.roundRect(0, 0, 64, 64, 14) : g.rect(0, 0, 64, 64);
    g.fill();
    g.fillStyle = b.onAccent;
    g.font = '700 28px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(b.initials).slice(0, 2), 32, 34);
    return c.toDataURL('image/png');
  } catch { return 'data:,'; }
}

function applyHead(b) {
  if (b.logoHash) {
    headLink('link[rel="icon"]', { rel: 'icon', type: 'image/png', sizes: '64x64', href: logoUrl(b.logoHash, 64) });
    headLink('link[rel="apple-touch-icon"]', { rel: 'apple-touch-icon', href: logoUrl(b.logoHash, 180) });
  } else {
    headLink('link[rel="icon"]', { rel: 'icon', type: 'image/png', sizes: '64x64', href: initialsIcon(b) });
    document.head.querySelector('link[rel="apple-touch-icon"]')?.remove();
  }
  // A new element each time, so the browser reads the manifest again (its address never changes).
  document.head.querySelector('link[rel="manifest"]')?.remove();
  const m = document.createElement('link');
  m.rel = 'manifest';
  m.href = '/api/brand/manifest.webmanifest';
  m.crossOrigin = 'use-credentials';
  m.dataset.brandVersion = String(b.brandVersion);
  document.head.append(m);
  let theme = document.head.querySelector('meta[name="theme-color"]');
  if (!theme) { theme = document.createElement('meta'); theme.name = 'theme-color'; document.head.append(theme); }
  theme.content = b.accentColor;
}

export function setPageTitle(p) {
  page = p || '';
  document.title = [page, current?.name].filter(Boolean).join(' · ');
}

// Draws the brand everywhere it shows. Safe to call again and again.
export function applyBrand(b, { head = true } = {}) {
  current = b;
  setVar('--accent', b.accentColor);
  setVar('--on-accent', b.onAccent);
  setVar('--brand-tint', b.tint);
  for (const el of document.querySelectorAll('[data-brand-name]')) el.textContent = b.name;
  for (const el of document.querySelectorAll('[data-brand-logo]')) {
    const size = Number(el.dataset.brandLogo) || 32;
    if (b.logoHash && el.dataset.logoHash === b.logoHash) continue;
    el.replaceWith(logoMark(size, b));
  }
  if (head) applyHead(b);
  setPageTitle(page);
}

// The neutral look again (signed out): slate colours, no icon, no manifest.
export function resetBrand() {
  current = null;
  page = '';
  setVar('--accent', DEFAULT_ACCENT);
  setVar('--on-accent', '#ffffff');
  document.documentElement.style.removeProperty('--brand-tint');
  headLink('link[rel="icon"]', { rel: 'icon', href: 'data:,' });
  document.head.querySelector('link[rel="icon"]').removeAttribute('type');
  document.head.querySelector('link[rel="icon"]').removeAttribute('sizes');
  document.head.querySelector('link[rel="apple-touch-icon"]')?.remove();
  document.head.querySelector('link[rel="manifest"]')?.remove();
  document.head.querySelector('meta[name="theme-color"]')?.remove();
}

// Fetches the brand again and draws it (after a live "brand" event or a newer X-CRM-Brand-Version).
// A call made while one is in flight runs once more after it, so a change that lands mid-fetch is never missed.
export function refreshBrand(app) {
  if (loading) { again = true; return loading; }
  loading = (async () => {
    try {
      const b = brandFrom(await api('GET', '/api/brand', undefined, { passive: true }));
      if (app.session?.business) {
        Object.assign(app.session.business, { name: b.name, accentColor: b.accentColor, onAccent: b.onAccent, logoHash: b.logoHash, brandVersion: b.brandVersion });
      }
      applyBrand(b);
      app.onBrand?.(b);
      return b;
    } catch { return current; } finally {
      loading = null;
      if (again) { again = false; refreshBrand(app); }
    }
  })();
  return loading;
}
