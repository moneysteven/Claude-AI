// Small shared helpers: money, Jamaica dates, codes, phone numbers.
const crypto = require('node:crypto');

// ---- money (all amounts are stored as integer cents)
function money(cents, currency = 'JMD') {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.round(cents));
  const str = (abs / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return currency === 'JMD' ? `${sign}J$${str}` : `${sign}${currency} ${str}`;
}
// "1,250" / "1250.50" / "J$1,250" -> cents, or null when not a valid amount
function parseMoney(input) {
  const s = String(input ?? '').replace(/[J$,\s]/gi, '');
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

// ---- time: Jamaica has no daylight saving, always UTC-5
const JM_OFFSET_MS = -5 * 60 * 60 * 1000;
const now = () => new Date().toISOString();
const jmDay = (iso) => new Date(Date.parse(iso) + JM_OFFSET_MS).toISOString().slice(0, 10);
const jmToday = () => jmDay(now());
// UTC instant at which a Jamaica calendar day ("YYYY-MM-DD") starts
const jmDayStartIso = (day) => new Date(Date.parse(day + 'T00:00:00.000Z') - JM_OFFSET_MS).toISOString();
const addDays = (day, n) => new Date(Date.parse(day + 'T00:00:00.000Z') + n * 86400000).toISOString().slice(0, 10);
const fmtDate = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Jamaica', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const fmtDay = new Intl.DateTimeFormat('en-JM', { timeZone: 'America/Jamaica', weekday: 'short', day: 'numeric', month: 'short' });
// "Sat 28 Nov 2026, 7:21 AM" (Jamaica time), defined below once the clock format exists
const when = (iso) => (iso ? `${fmtDate.format(new Date(iso)).replace(',', '')}, ${clock(iso)}` : '');
const dayLabel = (day) => fmtDay.format(new Date(day + 'T12:00:00.000Z'));
// "10:42 AM" in Jamaica time
const fmtClock = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Jamaica', hour: 'numeric', minute: '2-digit' });
const fmtShort = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Jamaica', weekday: 'short', day: 'numeric', month: 'short' });
const clock = (iso) => (iso ? fmtClock.format(new Date(iso)) : '');
// "just now", "12 minutes ago", "5 hours ago", "Yesterday, 3:15 PM", "Thu 26 Nov, 3:15 PM"
function rel(iso) {
  if (!iso) return '';
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? '' : 's'} ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const day = jmDay(iso);
  if (day === addDays(jmToday(), -1)) return `Yesterday, ${clock(iso)}`;
  return `${fmtShort.format(new Date(iso)).replace(',', '')}, ${clock(iso)}`;
}
// the same, for use mid-sentence ("placed yesterday, 3:15 PM")
const relLower = (iso) => { const r = rel(iso); return /^(Yesterday|Just)/.test(r) ? r[0].toLowerCase() + r.slice(1) : r; };
// "1 item", "3 items"
const pl = (n, word, many) => `${n} ${n === 1 ? word : many || word + 's'}`;

function ago(iso) {
  if (!iso) return '';
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

// ---- pickup codes: 6 characters, no look-alikes (0/O, 1/I/L), shown as ABC-123
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function newPickupCode() {
  let c = '';
  for (let i = 0; i < 6; i++) c += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return `${c.slice(0, 3)}-${c.slice(3)}`;
}
// accepts "abc123", "ABC 123", "abc-123"; anything else is not a code (no guessing)
function normalizeCode(input) {
  const raw = String(input || '').toUpperCase().replace(/[\s-]/g, '');
  if (raw.length !== 6 || [...raw].some((ch) => !CODE_ALPHABET.includes(ch))) return '';
  return `${raw.slice(0, 3)}-${raw.slice(3)}`;
}

const randomToken = (bytes = 18) => crypto.randomBytes(bytes).toString('base64url');

// ---- phone numbers (Jamaica: 876 / 658, 7-digit local numbers default to 876)
function normalizePhone(input) {
  let d = String(input || '').replace(/\D/g, '');
  if (d.length === 7) d = '1876' + d;
  else if (d.length === 10) d = '1' + d;
  if (!/^1\d{10}$/.test(d)) return null;
  return d; // e.g. 18765551234
}
const displayPhone = (d) => (d && d.length === 11 ? `(${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}` : d || '');
const waLink = (d, text) => `https://wa.me/${d}${text ? '?text=' + encodeURIComponent(text) : ''}`;

const validEmail = (e) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(e);
const clean = (s, max = 200) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

module.exports = {
  money, parseMoney, now, jmDay, jmToday, jmDayStartIso, addDays, when, dayLabel, ago, rel, relLower, clock, pl,
  newPickupCode, normalizeCode, randomToken, normalizePhone, displayPhone, waLink, validEmail, clean, slug,
};
