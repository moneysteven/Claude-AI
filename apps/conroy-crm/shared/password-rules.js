// The password rules (PHASE-1-BRIEF.md §7.1), shown live in the browser and enforced on the server. Pure ES module.
//   15 to 128 characters after NFC normalisation; not the business's or the person's name (or containing either).
// The server adds two more checks this module cannot make in the browser: the common-passwords list
// (server/auth/common-passwords.txt) and the breach check (Have I Been Pwned's range query).
export const PASSWORD_MIN = 15;
export const PASSWORD_MAX = 128;

export function normalizePassword(pw) {
  return typeof pw === 'string' ? pw.normalize('NFC') : '';
}

// Length in characters (code points), as a person counts them.
export function passwordLength(pw) {
  return [...normalizePassword(pw)].length;
}

const fold = (s) => String(s || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

// The names a password must not contain: each whole name of 3 letters or more and each of its words of 4 letters or
// more ("Ocean Grill" → "oceangrill", "ocean", "grill"; "Bob" → "bob").
export function nameParts(names = []) {
  const out = new Set();
  for (const n of names) {
    if (typeof n !== 'string') continue;
    const whole = fold(n);
    if (whole.length >= 3) out.add(whole);
    for (const w of n.split(/[^\p{L}\p{N}]+/u)) {
      const f = fold(w);
      if (f.length >= 4) out.add(f);
    }
  }
  return [...out];
}

// → [] when the password passes, else a list of reasons: too_short, too_long, contains_name.
export function passwordProblems(pw, { names = [] } = {}) {
  const problems = [];
  const n = passwordLength(pw);
  if (n < PASSWORD_MIN) problems.push('too_short');
  if (n > PASSWORD_MAX) problems.push('too_long');
  const folded = fold(pw);
  if (folded && nameParts(names).some((p) => folded.includes(p))) problems.push('contains_name');
  return problems;
}
