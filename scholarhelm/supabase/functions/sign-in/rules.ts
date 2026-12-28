// ScholarHelm JA - the `sign-in` function's rules, kept apart so the Deno
// tests can check them without a server.

/** Every answer but a sign-in waits at least this long (ms). */
export const MIN_ANSWER_MS = 400;

export interface SignInInput { email: string; password: string; captchaToken: string | null }

const EMAIL = /^[^@\s]{1,64}@[^@\s]{1,255}$/;

export function validInput(body: Record<string, unknown>): SignInInput | null {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const captcha = body.captcha_token;
  if (!EMAIL.test(email) || email.length > 320) return null;
  // 27 December 2026: the old student-number sign-in (a hidden address the
  // app built from the school code and student number) is gone.
  if (email.endsWith('.students.scholarhelm.invalid')) return null;
  if (password.length < 1 || password.length > 128) return null;
  if (captcha !== undefined && captcha !== null && (typeof captcha !== 'string' || captcha.length > 4096)) return null;
  return { email, password, captchaToken: typeof captcha === 'string' && captcha ? captcha : null };
}

export interface AuthAnswer { status: number; code: string; message: string }
export type Outcome = 'signed_in' | 'wrong' | 'locked' | 'captcha' | 'too_many' | 'other';

/** What Supabase Auth's answer means for the count. */
export function decide(a: AuthAnswer): Outcome {
  if (a.status === 200) return 'signed_in';
  if (/captcha/i.test(a.code) || /captcha/i.test(a.message)) return 'captcha';
  if (/locked for a short time/i.test(a.message)) return 'locked';
  if (a.status === 429) return 'too_many';
  // A wrong password and an address with no account are the same answer from Supabase Auth.
  if (a.status === 400 && ['invalid_credentials', 'invalid_grant', 'email_not_confirmed'].includes(a.code)) return 'wrong';
  return 'other';
}
