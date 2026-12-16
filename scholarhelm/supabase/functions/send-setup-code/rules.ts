// The rules of the `send-setup-code` Edge Function, kept apart so the Deno
// tests can check them without a server.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CODE = /^[A-HJ-NP-Z2-9]{5}-?[A-HJ-NP-Z2-9]{5}$/;

export interface EmailSettings { key: string; from: string; setUpUrl: string }

/** Email is on only when the owner has set the Resend key, a sender address and the app's address. */
export function emailSettings(get: (k: string) => string): EmailSettings | null {
  const key = get('RESEND_API_KEY').trim();
  const from = get('SETUP_EMAIL_FROM').trim();
  const origin = get('APP_ORIGINS').split(',').map((s) => s.trim()).find((s) => /^https:\/\/[^/\s]+$/.test(s)) ?? '';
  if (!key || !from || !origin) return null;
  // "Name <address>" or a bare address, nothing else.
  if (!/^([^<>\r\n]{1,60} <)?[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+>?$/.test(from)) return null;
  return { key, from, setUpUrl: `${origin}/set-up` };
}

/** The body of an email request: a set-up id and a code in the shape the app shows. */
export function emailInput(body: Record<string, unknown>): { setup: string; code: string } | null {
  const setup = typeof body.setup_id === 'string' ? body.setup_id : '';
  const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
  if (!UUID.test(setup) || !CODE.test(code)) return null;
  return { setup, code: code.replace('-', '') };
}

/** "Tuesday 22 December 2026" in Jamaica time. */
export function longDate(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Jamaica', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    .formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('weekday')} ${get('day')} ${get('month')} ${get('year')}`;
}

/** The email: the first name only, the code, the set-up address and the last day. Plain text. */
export function setupEmail(p: { firstName: string; school: string; code: string; expiresAt: string; setUpUrl: string }) {
  const code = `${p.code.slice(0, 5)}-${p.code.slice(5)}`;
  const first = p.firstName.replace(/[\r\n<>]/g, '').slice(0, 60);
  const school = p.school.replace(/[\r\n<>]/g, '').slice(0, 120);
  return {
    subject: 'Your ScholarHelm JA set-up code',
    text: [
      `Hello ${first},`,
      '',
      `${school} has made you a ScholarHelm JA account.`,
      '',
      `Your set-up code is: ${code}`,
      '',
      `Open ${p.setUpUrl}, enter this email address and the code, then choose a password of at least 15 characters.`,
      `The code works once, until ${longDate(p.expiresAt)}.`,
      '',
      'If you did not expect this email, you can ignore it. Nobody can use the code without this email address.',
      '',
      'ScholarHelm JA',
    ].join('\n'),
  };
}

/** Sends one email through Resend. Returns true when Resend accepted it. Nothing is logged. */
export async function sendWithResend(fetchImpl: typeof fetch, s: EmailSettings, to: string, mail: { subject: string; text: string }): Promise<boolean> {
  try {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${s.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: s.from, to: [to], subject: mail.subject, text: mail.text }),
    });
    await res.body?.cancel();
    return res.ok;
  } catch {
    return false;
  }
}
