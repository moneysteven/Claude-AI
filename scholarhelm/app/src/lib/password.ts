// Password rules (docs/PHASES.md, step 3, "Passwords").
//
// - At least 15 characters, with letters and numbers. The server refuses
//   anything shorter too (minimum_password_length in supabase/config.jsonc).
// - Not one of the 10,000 most common passwords, and not one of them with
//   only numbers or symbols added before or after ("password1234567").
//   App only: Supabase's leaked-password check is a paid feature.
// - Not the person's own name, the school's name or the school's code.
//   App only.
// The common list is about 70 KB, so it is a separate file downloaded the
// first time someone chooses a password, not with the app's first screen.
// The list is SecLists "10k-most-common" (MIT licence), in lower case.

import { t, type StringKey } from './i18n';

export const MIN_LENGTH = 15;

export type Refusal = 'short' | 'letters_digits' | 'common' | 'name' | 'school' | 'simple';

export interface PasswordContext {
  /** The person's first and last name, and the part of their email before the @. */
  names?: string[];
  /** The school's name and its short code (for example DHS). */
  school?: string[];
}

export interface PasswordCheck {
  ok: boolean;              // passes every rule except the common list (checked by passwordRefusal)
  score: 0 | 1 | 2 | 3 | 4; // 0 not allowed .. 4 strong
  label: 'Too short' | 'Not allowed' | 'Fair' | 'Good' | 'Strong';
  refusal: Refusal | null;
  tips: string[];
}

let listP: Promise<Set<string>> | null = null;

/** The common-password list, downloaded once and kept in memory. */
export function commonPasswords(): Promise<Set<string>> {
  listP ??= import('./common-passwords.txt?raw')
    .then((m) => new Set(m.default.split('\n').map((w) => w.trim()).filter(Boolean)))
    .catch((e: unknown) => {
      listP = null;
      throw e;
    });
  return listP;
}

const lettersOnly = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** The part of the password left after removing numbers and symbols at either end. */
export function core(pw: string): string {
  return pw.toLowerCase().replace(/^[^a-z]+/, '').replace(/[^a-z]+$/, '');
}

/** Is it a common password, or a common password with only numbers or symbols around it, or one repeated? */
export function isCommon(pw: string, list: Set<string>): boolean {
  const lower = pw.toLowerCase();
  if (list.has(lower)) return true;
  const c = core(pw);
  if (c && list.has(c)) return true;
  const plain = lettersOnly(pw);
  if (list.has(plain)) return true;
  // "passwordpassword", "qwertyqwertyqwerty"
  const repeated = (x: string) => {
    for (let n = 3; n <= x.length / 2; n++) {
      if (x.length % n === 0 && x.slice(0, n).repeat(x.length / n) === x && list.has(x.slice(0, n))) return true;
    }
    return false;
  };
  return repeated(plain) || (!!c && repeated(c));
}

/** Rules that need no download. Returns the first one broken, or null. */
export function quickRefusal(pw: string, ctx: PasswordContext = {}): Refusal | null {
  if (pw.length < MIN_LENGTH) return 'short';
  if (!/[a-z]/i.test(pw) || !/\d/.test(pw)) return 'letters_digits';
  if (new Set(pw.toLowerCase()).size < 5) return 'simple';
  const plain = lettersOnly(pw);
  // A name counts whole ("demohighschool") and word by word ("demo"), but
  // everyday words in school names ("high", "school") do not count alone.
  const everyday = /^(the|of|and|high|school|primary|secondary|college|academy|infant|prep|preparatory|technical|all|age|junior|basic)$/;
  const has = (words: string[] | undefined) =>
    (words ?? []).flatMap((w) => [lettersOnly(w), ...w.split(/[\s-]+/).map(lettersOnly).filter((x) => !everyday.test(x))])
      .filter((w) => w.length >= 3)
      .some((w) => plain.includes(w));
  if (has(ctx.names)) return 'name';
  if (has(ctx.school)) return 'school';
  return null;
}

/** Every rule, including the common list. */
export async function passwordRefusal(pw: string, ctx: PasswordContext = {}): Promise<Refusal | null> {
  const quick = quickRefusal(pw, ctx);
  if (quick) return quick;
  return isCommon(pw, await commonPasswords()) ? 'common' : null;
}

/** The words shown for a refusal. */
export function refusalText(r: Refusal): string {
  return t(`password.refuse.${r}` as StringKey);
}

/** Strength shown while typing. */
export function checkPassword(pw: string, ctx: PasswordContext = {}): PasswordCheck {
  const refusal = quickRefusal(pw, ctx);
  const tips: string[] = [];
  if (refusal) tips.push(refusalText(refusal));
  if (refusal) return { ok: false, score: 0, label: refusal === 'short' ? 'Too short' : 'Not allowed', refusal, tips };
  const hasMixed = /[A-Z]/.test(pw) && /[a-z]/.test(pw);
  const hasSymbol = /[^A-Za-z0-9]/.test(pw);
  let score = 2;
  if (pw.length >= 20) score++;
  if (hasMixed || hasSymbol) score++;
  if (/(.)\1{3,}/.test(pw)) {
    score = 2;
    tips.push(t('password.tip.repeat'));
  }
  if (score < 3) tips.push(t('password.tip.longer'));
  const s = Math.min(4, score) as 2 | 3 | 4;
  return { ok: true, score: s, label: (['Fair', 'Good', 'Strong'] as const)[s - 2]!, refusal: null, tips };
}
