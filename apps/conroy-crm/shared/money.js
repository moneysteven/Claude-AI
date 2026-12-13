// Money in a business's currency (PHASE-1-BRIEF.md §3). Amounts are stored and sent as integers of the currency's
// minor unit (cents for JMD and USD, whole yen for JPY, fils (1/1000) for KWD), so nothing is ever lost to floating
// point. Typed amounts are parsed as exact decimals and rounded half up. Shared by the browser and the server.
const FALLBACK = Object.freeze({ JPY: 0, KRW: 0, VND: 0, CLP: 0, PYG: 0, UGX: 0, RWF: 0, XAF: 0, XOF: 0, ISK: 0, KWD: 3, BHD: 3, OMR: 3, JOD: 3, TND: 3, LYD: 3, IQD: 3 });

const cache = new Map();
export function minorUnits(currency) {
  if (!/^[A-Z]{3}$/.test(String(currency))) throw new RangeError('bad currency code');
  if (cache.has(currency)) return cache.get(currency);
  let d;
  if (Object.prototype.hasOwnProperty.call(FALLBACK, currency)) d = FALLBACK[currency];
  else {
    try { d = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits; } catch { d = 2; }
  }
  cache.set(currency, d);
  return d;
}

const DECIMAL = /^(-)?(\d{1,15})(?:\.(\d{0,12}))?$/;

// "1,234.565" → 123457 (USD). Accepts digits with an optional point; commas and spaces are dropped first.
export function toMinor(text, currency) {
  const d = minorUnits(currency);
  const clean = String(text).trim().replace(/[\s,]/g, '');
  const m = DECIMAL.exec(clean);
  if (!m) throw new RangeError('not an amount');
  const [, sign, whole, frac = ''] = m;
  const padded = (frac + '0'.repeat(d + 1)).slice(0, d + 1);   // one extra digit to round on
  let n = BigInt(whole) * 10n ** BigInt(d) + BigInt(padded.slice(0, d) || '0');
  if (Number(padded[d]) >= 5) n += 1n;                         // half up (away from zero for negatives)
  if (n > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('amount too large');
  const v = Number(n);
  return sign && v !== 0 ? -v : v;
}

// 123457 → "1234.57" (exact, no grouping).
export function fromMinor(minor, currency) {
  if (!Number.isSafeInteger(minor)) throw new RangeError('minor units must be a safe integer');
  const d = minorUnits(currency);
  const neg = minor < 0;
  const s = String(Math.abs(minor)).padStart(d + 1, '0');
  const out = d ? `${s.slice(0, -d)}.${s.slice(-d)}` : s;
  return neg ? `-${out}` : out;
}

// 123457, "USD", "en-US" → "$1,234.57"; the exact decimal string goes to Intl, so large amounts stay exact.
export function formatMoney(minor, currency, locale = 'en') {
  const d = minorUnits(currency);
  const nf = new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: d, maximumFractionDigits: d });
  return nf.format(fromMinor(minor, currency));
}

export function currencySymbol(currency, locale = 'en') {
  const parts = new Intl.NumberFormat(locale, { style: 'currency', currency }).formatToParts(0);
  return parts.find((p) => p.type === 'currency')?.value || currency;
}
