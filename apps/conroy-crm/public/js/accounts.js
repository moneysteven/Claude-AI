// "Your accounts on this device" (UI.md §3.2): the businesses this browser has signed in to, kept on the device only
// (localStorage), never sent to the server as a list. Each entry: { link, name, accent, logoUrl } (logoUrl: the
// business's public icon under /s/<link>/, or null). Signing out keeps it (sign-out clears only the cache: findings
// S3 and S4), so the neutral sign-in page can offer the switch right after a sign-out. "Open another account" (My
// account) also puts the business just left in it, so the person can switch back.
import { initialsOf } from '../shared/initials.js';

const KEY = 'crm.accounts';
const LINK = /^[a-z0-9-]{1,40}-[0-9a-hjkmnp-tv-z]{10}$/;
const HEX = /^#[0-9a-f]{6}$/;

export function listAccounts() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.filter((a) => a && LINK.test(a.link) && typeof a.name === 'string')
      .map((a) => ({
        link: a.link, name: a.name.slice(0, 80), accent: HEX.test(a.accent) ? a.accent : '#334155',
        logoUrl: typeof a.logoUrl === 'string' && a.logoUrl === iconUrl(a.link, a.logoUrl.slice(-23, -7)) ? a.logoUrl : null,
      }))
      .slice(0, 10);
  } catch { return []; }
}

// From a full session (only Full access sees the sign-in link).
export function rememberAccount(session) {
  const link = session?.business?.signinLink;
  if (!link || !LINK.test(link)) return;
  const hash = session.business.logoHash;
  const entry = { link, name: session.business.name, accent: session.business.accentColor, logoUrl: hash ? iconUrl(link, hash) : null };
  const list = [entry, ...listAccounts().filter((a) => a.link !== link)].slice(0, 10);
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* private window: the list is only a convenience */ }
}

// The business's public icon (the branded sign-in page's own file; the old one stops working when the link changes).
export function iconUrl(link, hash) {
  return /^[0-9a-f]{16}$/.test(hash) ? `/s/${link}/icon-${hash}-64.png` : null;
}

// Puts a list back as it was (Open another account signs out, which clears site data, but keeps this list).
export function saveAccounts(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 10))); } catch { /* the list is only a convenience */ }
}

export function clearAccounts() {
  try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ }
}

// Text colour that reads on a background colour (white or near-black).
export function textOn(hex) {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const l = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  return (1.05 / (l + 0.05)) >= ((l + 0.05) / 0.0601) ? '#ffffff' : '#111827';
}

// A placeholder mark in the business's colour (CSSOM writes are allowed under style-src 'self').
export function colourMark(el, accent) {
  el.style.setProperty('background', accent);
  el.style.setProperty('color', textOn(accent));
  return el;
}

// Initials for the placeholder mark ("Ocean Grill" → "OG").
export function initials(name) {
  return initialsOf(name);
}
