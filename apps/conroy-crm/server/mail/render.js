// Email rendering (PHASE-1-BRIEF.md §7.11): header-safe subjects (control characters removed, RFC 2047 encoded when
// they are not plain ASCII), every value HTML-escaped, a plain-text part always, no tracking pixels and no outside
// images (the logo is an inline attachment, cid:, added by the mail sender), the business's name and accent colour at the
// top, and the product name (APP_NAME) only in the footer.
//
// renderEmail({ brand: { name, accentColor }, appName, origin, heading, blocks }) → { text, html }
//   blocks: { p }, { code }, { button: { text, url } }, { small }, { list: [..] }
import { DEFAULT_ACCENT, textOn as accentText } from '../../shared/accent.js';

const CONTROL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g;

// A subject or display name that can never start a new header line.
export function cleanHeader(value, max = 200) {
  const s = String(value ?? '').replace(CONTROL, ' ').replace(/\s+/g, ' ').trim();
  const chars = [...s];
  return chars.length > max ? `${chars.slice(0, max - 1).join('')}…` : s;
}

// RFC 2047 "encoded words" for a header value that is not plain printable ASCII. Each word stays under 76 characters
// and never splits a character; words are joined by a space (no folding, so the value has no line break at all).
export function encodeHeader(value) {
  const s = cleanHeader(value, 998);
  if (/^[\x20-\x7e]*$/.test(s) && !/=\?/.test(s)) return s;
  const words = [];
  let chunk = '';
  for (const ch of s) {
    const next = chunk + ch;
    if (Buffer.byteLength(next, 'utf8') > 45) { words.push(chunk); chunk = ch; } else chunk = next;
  }
  if (chunk) words.push(chunk);
  return words.map((w) => `=?UTF-8?B?${Buffer.from(w, 'utf8').toString('base64')}?=`).join(' ');
}

// "Ocean Grill" <no-reply@mail.example.com>, with the display name cleaned and quoted.
export function fromAddress(name, domain) {
  const display = cleanHeader(name, 80).replace(/["\\]/g, '');
  return `"${display || 'Sign-in'}" <no-reply@${domain}>`;
}

// The same sender as it goes on the wire (finding WEB-09): a name that is not plain ASCII as RFC 2047 encoded words,
// which may not sit inside quotes; a plain one quoted as above.
export function wireFrom(name, domain) {
  const display = cleanHeader(name, 80).replace(/["\\]/g, '') || 'Sign-in';
  const encoded = encodeHeader(display);
  return encoded === display ? `"${display}" <no-reply@${domain}>` : `${encoded} <no-reply@${domain}>`;
}

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"'`=]/g, (c) => `&#${c.charCodeAt(0)};`);
}

const HEX = /^#[0-9a-f]{6}$/;

// Colour sums are the same ones the pages use (shared/accent.js), so an email's button matches the app's.
export { contrast } from '../../shared/accent.js';
// White or near-black text on the accent, whichever reads better.
export function onAccent(hex) {
  return accentText(HEX.test(hex) ? hex : DEFAULT_ACCENT);
}

// Only links to this app: an email never points anywhere else.
function safeUrl(url, origin) {
  try {
    const u = new URL(url);
    const o = new URL(origin);
    if (u.origin !== o.origin || (u.protocol !== 'https:' && u.protocol !== 'http:')) return null;
    return u.href;
  } catch { return null; }
}

function textBlock(b, origin) {
  if (b.p) return b.p;
  if (b.code) return `    ${b.code}`;
  if (b.button) { const u = safeUrl(b.button.url, origin); return u ? `${b.button.text}:\n${u}` : b.button.text; }
  if (b.small) return b.small;
  if (b.list) return b.list.map((x) => `- ${x}`).join('\n');
  return '';
}

function htmlBlock(b, origin, accent, on) {
  const p = 'margin:0 0 16px;font-size:16px;line-height:1.5;color:#1f2937;';
  if (b.p) return `<p style="${p}">${escapeHtml(b.p)}</p>`;
  if (b.code) {
    return `<p style="margin:0 0 16px;font-size:32px;line-height:1.2;letter-spacing:6px;font-weight:700;color:#111827;font-family:ui-monospace,Menlo,Consolas,monospace;">${escapeHtml(b.code)}</p>`;
  }
  if (b.button) {
    const u = safeUrl(b.button.url, origin);
    if (!u) return `<p style="${p}">${escapeHtml(b.button.text)}</p>`;
    return `<p style="margin:0 0 16px;"><a href="${escapeHtml(u)}" style="display:inline-block;padding:14px 22px;border-radius:8px;background:${accent};color:${on};font-size:16px;font-weight:600;text-decoration:none;">${escapeHtml(b.button.text)}</a></p>`
      + `<p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#4b5563;word-break:break-all;">${escapeHtml(u)}</p>`;
  }
  if (b.small) return `<p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:#4b5563;">${escapeHtml(b.small)}</p>`;
  if (b.list) return `<ul style="${p}padding-left:20px;">${b.list.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>`;
  return '';
}

export function renderEmail({ brand = {}, appName, origin, heading, blocks = [] }) {
  if (!appName) throw new Error('renderEmail needs the product name for the footer');
  const name = cleanHeader(brand.name || '', 80);
  const accent = HEX.test(brand.accentColor || '') ? brand.accentColor : DEFAULT_ACCENT;
  const on = onAccent(accent);
  const footer = name ? `Sent by ${appName} for ${name}.` : `Sent by ${appName}.`;
  const text = [
    name ? name : null,
    heading ? `${heading}\n` : null,
    ...blocks.map((b) => textBlock(b, origin)),
    '--',
    footer,
  ].filter((x) => x !== null && x !== '').join('\n\n') + '\n';
  const logo = brand.logoCid
    ? `<img src="cid:${escapeHtml(brand.logoCid)}" alt="" width="48" height="48" style="display:block;border:0;width:48px;height:48px;margin:0 0 8px;">`
    : '';
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">`
    + `<title>${escapeHtml(heading || name)}</title></head>`
    + `<body style="margin:0;padding:0;background:#f3f4f6;">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;"><tr><td align="center" style="padding:24px 12px;">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;border-top:6px solid ${accent};">`
    + `<tr><td style="padding:24px 24px 8px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">${logo}`
    + (name ? `<p dir="auto" style="margin:0;font-size:18px;font-weight:700;color:#111827;">${escapeHtml(name)}</p>` : '')
    + `</td></tr><tr><td style="padding:8px 24px 8px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">`
    + (heading ? `<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#111827;">${escapeHtml(heading)}</h1>` : '')
    + blocks.map((b) => htmlBlock(b, origin, accent, on)).join('')
    + `</td></tr><tr><td style="padding:8px 24px 24px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">`
    + `<p style="margin:0;font-size:12px;line-height:1.5;color:#6b7280;border-top:1px solid #e5e7eb;padding-top:12px;">${escapeHtml(footer)}</p>`
    + `</td></tr></table></td></tr></table></body></html>`;
  return { text, html };
}
