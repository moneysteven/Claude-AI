// A student's parent code (28 December 2026, the owner's "Student Unique QR
// Code & Instant Parent Linking"). The database makes the codes
// (supabase/migrations/20261228000100_qr_parent_linking.sql); these helpers
// only read what a parent typed or scanned, the same way the database does
// (private.normalise_link_code), so the screen can say "that is not a code"
// before asking the server.
//
// A code is SH- and 10 symbols of Crockford base32 (0-9 and A-Z without I, L,
// O and U), shown as SH-8K4M-92QX-7P.

export const LINK_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const LINK_CODE_PATTERN = /^SH-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{2}$/;

/** Letters and digits only, in capitals, with the misread letters fixed (I and L are 1, O is 0). */
function symbols(raw: string): string {
  const up = raw.trim().toUpperCase();
  // "SH-..." or "SH ...": the SH is the prefix (S and H are also code symbols, so this matters).
  let v = (/^SH[^A-Z0-9]/.test(up) ? up.slice(2) : up).replace(/[^A-Z0-9]/g, '');
  if (v.length === 12 && v.startsWith('SH')) v = v.slice(2);
  return v.replace(/[IL]/g, '1').replace(/O/g, '0');
}

/** The code in its stored form ("SH-8K4M-92QX-7P"), or null if it cannot be a code. */
export function normaliseLinkCode(raw: string | null | undefined): string | null {
  const v = symbols(raw ?? '');
  if (!/^[0-9A-HJKMNP-TV-Z]{10}$/.test(v)) return null;
  return `SH-${v.slice(0, 4)}-${v.slice(4, 8)}-${v.slice(8, 10)}`;
}

/**
 * Reads a scanned QR. The student's QR holds just the code; a QR that holds a
 * link or other words with a code inside also works. Anything else is null.
 */
export function codeFromScan(text: string | null | undefined): string | null {
  const t = (text ?? '').trim();
  // A school ID card's QR (ID-XXXX-XXXX-XXXX, Friday 1 January 2027) is never a parent code.
  if (/^ID[-\s]/i.test(t)) return null;
  const direct = normaliseLinkCode(t);
  if (direct && /^\s*(SH)?[-\s]?[0-9A-Z]{4}[-\s]?[0-9A-Z]{4}[-\s]?[0-9A-Z]{2}\s*$/i.test(t)) return direct;
  const m = /SH-?[0-9A-Z]{4}-?[0-9A-Z]{4}-?[0-9A-Z]{2}(?![0-9A-Z])/i.exec(t);
  return m ? normaliseLinkCode(m[0]) : null;
}

/** What the box shows while a parent types: capitals, with the dashes put in ("SH-8K4M-9"). */
export function formatAsTyped(raw: string): string {
  const all = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (all === 'S') return 'S';
  const v = (all.startsWith('SH') ? all.slice(2) : all).slice(0, 10);
  if (!v) return all.startsWith('SH') ? 'SH-' : '';
  return `SH-${[v.slice(0, 4), v.slice(4, 8), v.slice(8, 10)].filter(Boolean).join('-')}`;
}

/** "2013-02-02" for a date of birth picked in the date box; null if it is not a real past date. */
export function dobForServer(value: string, today = new Date()): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) return null;
  if (d.getTime() > today.getTime()) return null;
  if (value < '1990-01-02') return null;
  return value;
}
