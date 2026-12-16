// ScholarHelm JA - the `set-up` function's input rules (tested in Deno).

export const PARISHES = ['kingston', 'st_andrew', 'st_thomas', 'portland', 'st_mary', 'st_ann', 'trelawny', 'st_james',
  'hanover', 'westmoreland', 'st_elizabeth', 'manchester', 'clarendon', 'st_catherine'];

/** The same hidden sign-in address the app builds (app/src/lib/studentEmail.ts). */
export function studentLogin(schoolCode: string, number: string): string | null {
  const code = schoolCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const num = number.trim().toUpperCase().replace(/\s+/g, '').replace(/[^A-Z0-9-]/g, '');
  if (!/^[A-Z0-9]{2,8}$/.test(code) || !/^[A-Z0-9-]{3,20}$/.test(num)) return null;
  return `${num.toLowerCase()}@${code.toLowerCase()}.students.scholarhelm.invalid`;
}

export interface Claim { login: string; code: string; password: string }

export function claimInput(b: Record<string, unknown>): Claim | null {
  const code = typeof b.code === 'string' ? b.code.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  const password = typeof b.password === 'string' ? b.password : '';
  if (code.length < 8 || code.length > 20 || password.length > 128) return null;
  let login: string | null = null;
  if (typeof b.email === 'string' && b.email.trim()) {
    const e = b.email.trim().toLowerCase();
    login = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && e.length <= 254 ? e : null;
  } else if (typeof b.school_code === 'string' && typeof b.student_number === 'string') {
    login = studentLogin(b.school_code, b.student_number);
  }
  return login ? { login, code, password } : null;
}
