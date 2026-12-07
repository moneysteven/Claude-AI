// Students sign in with their school code and student number. Behind the
// scenes their account has a hidden sign-in address that can never
// receive email (".invalid" is reserved for exactly this), built from
// those two values.

export function normaliseSchoolCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function normaliseStudentNumber(num: string): string {
  return num.trim().toUpperCase().replace(/\s+/g, '').replace(/[^A-Z0-9-]/g, '');
}

/** Returns null if either part is not valid. */
export function studentSignInEmail(schoolCode: string, studentNumber: string): string | null {
  const code = normaliseSchoolCode(schoolCode);
  const num = normaliseStudentNumber(studentNumber);
  if (!/^[A-Z0-9]{2,8}$/.test(code) || !/^[A-Z0-9-]{3,20}$/.test(num)) return null;
  return `${num.toLowerCase()}@${code.toLowerCase()}.students.scholarhelm.invalid`;
}

export function isStudentEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.endsWith('.students.scholarhelm.invalid'));
}
