// The student's school-only ID code (owner, Friday 1 January 2027): ID- and 12 symbols of Crockford base32,
// shown as ID-4KMR-7Q2X-9DHS. It is for attendance, library, canteen and gate check-in only, and can never
// link a parent (the parent code is SH- and 10 symbols). The database makes the codes
// (supabase/migrations/20270101001500_id_code_school_setup.sql); this reads what staff typed or scanned the
// same way private.normalise_id_code does, so the screen can say "that is not a school ID code" at once.

export const ID_CODE_PATTERN = /^ID-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/;

/** The code in its stored form, or null. The "ID" at the front is required; case, spaces and dashes do not matter. */
export function normaliseIdCode(raw: string | null | undefined): string | null {
  const up = (raw ?? '').trim().toUpperCase();
  if (!up.startsWith('ID')) return null;
  const v = up.slice(2).replace(/[^A-Z0-9]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0');
  if (!/^[0-9A-HJKMNP-TV-Z]{12}$/.test(v)) return null;
  return `ID-${v.slice(0, 4)}-${v.slice(4, 8)}-${v.slice(8, 12)}`;
}

/** Does this text look like a school ID code (so a parent scanning it is told it is not a parent code)? */
export function looksLikeIdCode(raw: string | null | undefined): boolean {
  return /^\s*ID[-\s]/i.test(raw ?? '') || normaliseIdCode(raw) !== null;
}
