// ScholarHelm JA - the `set-up` function's input rules (tested in Deno).

export const PARISHES = ['kingston', 'st_andrew', 'st_thomas', 'portland', 'st_mary', 'st_ann', 'trelawny', 'st_james',
  'hanover', 'westmoreland', 'st_elizabeth', 'manchester', 'clarendon', 'st_catherine'];

// 27 December 2026 (owner): everyone, students too, sets up with the email
// the school has for them. The old school code + student number route is gone.
export interface Claim { login: string; code: string; password: string }

export function claimInput(b: Record<string, unknown>): Claim | null {
  const code = typeof b.code === 'string' ? b.code.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  const password = typeof b.password === 'string' ? b.password : '';
  if (code.length < 8 || code.length > 20 || password.length > 128) return null;
  let login: string | null = null;
  if (typeof b.email === 'string' && b.email.trim()) {
    const e = b.email.trim().toLowerCase();
    login = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && e.length <= 254 && !e.endsWith('.invalid') ? e : null;
  }
  return login ? { login, code, password } : null;
}
