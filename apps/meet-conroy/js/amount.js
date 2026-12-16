/* ==========================================================================
   Meet Conroy — one reader for a typed amount of money (fix batch 1, F4)
   --------------------------------------------------------------------------
   Used by every place that turns what a person typed into cents: a payment
   link's price and Storefront prices (js/money.js parsePrice), a withdraw, a
   part refund and an amount-off promo code (js/views/money.js), and Conroy's
   cards (js/conroy-money.js centsOf / priceIn).

   Before, "9,99" was read as 999 dollars and "1,50" as 150 (the comma was
   dropped as if it grouped thousands). Many of the app's languages write the
   cents after a comma, so:
     - a comma or a dot followed by 1 or 2 digits at the very end is the
       decimal mark: "9,99" → 999 cents, "1,5" → 150, "12.50" → 1250;
     - the other mark (or a space) may group thousands, in groups of three
       only: "1,234.50" and "1.234,50" and "1 234,50" → 123450, "1,234" → 123400;
     - anything else is refused ("1.234" alone, "1,2345", "1,23,4", "-5"),
       with "Use a dot for cents, like 9.99." — the person types it again
       rather than the app guessing a price ten or a hundred times off.
   A leading "US$", "$" or "USD" and a trailing "USD" or "US" are allowed.

   parseAmount(raw) → { ok: true, cents } | { ok: false, error: 'empty' | 'format', message }
   ========================================================================== */

export const AMOUNT_FORMAT_MESSAGE = 'Use a dot for cents, like 9.99.';
const SPACES = /[\s\u00A0\u202F]+/g;

/** What a person typed → cents (a whole number, never negative), or why it can't be read. */
export function parseAmount(raw) {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 ? { ok: true, cents: Math.round(raw * 100) } : { ok: false, error: 'format', message: AMOUNT_FORMAT_MESSAGE };
  }
  let s = String(raw ?? '').trim()
    .replace(/^(?:us\s*\$|usd\s*\$?|\$)\s*/i, '')
    .replace(/\s*(?:usd|us)$/i, '')
    .trim();
  if (!s) return { ok: false, error: 'empty', message: '' };
  const bad = { ok: false, error: 'format', message: AMOUNT_FORMAT_MESSAGE };
  if (!/^[\d.,\s\u00A0\u202F]+$/.test(s) || !/\d/.test(s)) return bad;
  // the decimal mark: the last . or , when exactly 1 or 2 digits follow it, to the end
  let whole = s, cents = '';
  const dm = s.match(/^(.*?)([.,])(\d{1,2})$/);
  if (dm) { whole = dm[1]; cents = dm[3]; }
  const decMark = dm ? dm[2] : '';
  // the whole dollars: plain digits, or digits grouped in threes by one mark (not the decimal one) or by spaces
  whole = whole.trim();
  let dollars;
  if (whole === '') dollars = '0';
  else if (/^\d+$/.test(whole)) dollars = whole;
  else {
    const groupMark = whole.replace(/\d/g, '').replace(SPACES, ' ').charAt(0);
    if (!groupMark || groupMark === decMark) return bad;
    if (groupMark === '.' && !decMark) return bad;          // "1.234" alone: cents or thousands? Ask again
    const parts = whole.split(groupMark === ' ' ? SPACES : groupMark);
    if (parts.length < 2 || !/^\d{1,3}$/.test(parts[0]) || !parts.slice(1).every(p => /^\d{3}$/.test(p))) return bad;
    dollars = parts.join('');
  }
  if (!/^\d+$/.test(dollars) || dollars.length > 12) return bad;
  return { ok: true, cents: Number(dollars) * 100 + (cents ? Number(cents.padEnd(2, '0')) : 0) };
}

/** Just the cents, or NaN (for places that only need a number). */
export const amountCents = raw => { const r = parseAmount(raw); return r.ok ? r.cents : NaN; };
