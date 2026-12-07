// Password strength check shown while typing. The server has the final
// say (at least 10 characters, with letters and digits); this helps
// people pick a good one before they press Save.

export interface PasswordCheck {
  ok: boolean;              // meets the server's minimum
  score: 0 | 1 | 2 | 3 | 4; // 0 very weak .. 4 strong
  label: 'Too short' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  tips: string[];
}

const COMMON = ['password', 'qwerty', '123456', 'jamaica', 'scholar', 'school', 'letmein', 'welcome', 'iloveyou', 'abc123'];

export function checkPassword(pw: string, context: string[] = []): PasswordCheck {
  const tips: string[] = [];
  const lower = pw.toLowerCase();
  const hasLetter = /[a-z]/i.test(pw);
  const hasDigit = /\d/.test(pw);
  const hasUpper = /[A-Z]/.test(pw) && /[a-z]/.test(pw);
  const hasSymbol = /[^A-Za-z0-9]/.test(pw);

  if (pw.length < 10) tips.push('Use at least 10 characters.');
  if (!hasLetter || !hasDigit) tips.push('Use both letters and numbers.');
  const common = COMMON.some((w) => lower.includes(w));
  if (common) tips.push('Avoid common words like "password" or "school".');
  const personal = context.filter((c) => c.length >= 3).some((c) => lower.includes(c.toLowerCase()));
  if (personal) tips.push("Don't use your own name or email.");
  if (/(.)\1{3,}/.test(pw)) tips.push('Avoid repeating the same character.');

  const ok = pw.length >= 10 && hasLetter && hasDigit;
  if (!ok) return { ok, score: 0, label: pw.length < 10 ? 'Too short' : 'Weak', tips };

  let score = 1;
  if (pw.length >= 12) score++;
  if (pw.length >= 16) score++;
  if (hasUpper || hasSymbol) score++;
  if (common || personal) score = Math.max(1, score - 2);
  if (!hasUpper && !hasSymbol && pw.length < 14) tips.push('Longer is stronger: try a short sentence you can remember.');
  const s = Math.min(4, score) as 1 | 2 | 3 | 4;
  const label = (['Weak', 'Fair', 'Good', 'Strong'] as const)[s - 1] ?? 'Weak';
  return { ok, score: s, label, tips };
}
