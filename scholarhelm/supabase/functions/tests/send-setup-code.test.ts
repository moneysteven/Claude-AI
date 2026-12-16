// codes › the `send-setup-code` Edge Function's rules (Deno, no server):
// email off until the owner sets the secrets, the input, the email text
// (first name only, the code, the set-up address) and the Resend request.
import { assert, assertEquals } from 'jsr:@std/assert@1.0.13';
import { emailInput, emailSettings, sendWithResend, setupEmail } from '../send-setup-code/rules.ts';

const envOf = (v: Record<string, string>) => (k: string) => v[k] ?? '';

Deno.test('codes › email is off until the Resend key and sender are set', () => {
  assertEquals(emailSettings(envOf({})), null);
  assertEquals(emailSettings(envOf({ RESEND_API_KEY: 'test-key-not-real', APP_ORIGINS: 'https://app.example' })), null);
  assertEquals(emailSettings(envOf({ SETUP_EMAIL_FROM: 'ScholarHelm JA <codes@school.example>', APP_ORIGINS: 'https://app.example' })), null);
  assertEquals(emailSettings(envOf({ RESEND_API_KEY: 'test-key-not-real', SETUP_EMAIL_FROM: 'codes@school.example' })), null, 'no app address, no link');
  assertEquals(emailSettings(envOf({ RESEND_API_KEY: 'test-key-not-real', SETUP_EMAIL_FROM: 'Bad\r\nBcc: x@y.z', APP_ORIGINS: 'https://app.example' })), null);
  assertEquals(emailSettings(envOf({ RESEND_API_KEY: 'test-key-not-real', SETUP_EMAIL_FROM: 'ScholarHelm JA <codes@school.example>', APP_ORIGINS: 'http://127.0.0.1:4173, https://app.example' }))?.setUpUrl,
    'https://app.example/set-up');
});

Deno.test('codes › email input: a set-up id and a code as the app shows it', () => {
  assertEquals(emailInput({ setup_id: '6f1c2b0a-1d2e-4f3a-8b9c-0d1e2f3a4b5c', code: 'abcde-fghjk' }), { setup: '6f1c2b0a-1d2e-4f3a-8b9c-0d1e2f3a4b5c', code: 'ABCDEFGHJK' });
  for (const bad of [{}, { setup_id: 'x', code: 'ABCDE-FGHJK' }, { setup_id: '6f1c2b0a-1d2e-4f3a-8b9c-0d1e2f3a4b5c', code: 'ABCDE-FGHJ1' }, { setup_id: '6f1c2b0a-1d2e-4f3a-8b9c-0d1e2f3a4b5c', code: ['ABCDEFGHJK'] }]) {
    assertEquals(emailInput(bad as Record<string, unknown>), null, JSON.stringify(bad));
  }
});

Deno.test('codes › the email has the first name, the code and the set-up address only', () => {
  const m = setupEmail({ firstName: 'Marcia', school: 'Demo High School', code: 'ABCDEFGHJK', expiresAt: '2026-12-23T15:00:00Z', setUpUrl: 'https://app.example/set-up' });
  assert(m.text.startsWith('Hello Marcia,'));
  assert(m.text.includes('ABCDE-FGHJK'));
  assert(m.text.includes('https://app.example/set-up'));
  assert(m.text.includes('Wednesday 23 December 2026'));
  assert(!/Brown|@/.test(m.text), 'no surname and no address in the text');
});

Deno.test('codes › the request to Resend, and nothing logged', async () => {
  const seen: { url: string; init: RequestInit }[] = [];
  const logged: unknown[] = [];
  const keep = { log: console.log, error: console.error, warn: console.warn, info: console.info };
  console.log = console.error = console.warn = console.info = (...a: unknown[]) => { logged.push(a); };
  try {
    const fake = ((url: string, init: RequestInit) => { seen.push({ url, init }); return Promise.resolve(new Response('{"id":"x"}', { status: 200 })); }) as typeof fetch;
    const s = { key: 'test-key-not-real', from: 'ScholarHelm JA <codes@school.example>', setUpUrl: 'https://app.example/set-up' };
    const ok = await sendWithResend(fake, s, 'marcia@family.example', { subject: 'S', text: 'Code ABCDE-FGHJK' });
    assertEquals(ok, true);
    assertEquals(seen[0].url, 'https://api.resend.com/emails');
    assertEquals((seen[0].init.headers as Record<string, string>).Authorization, 'Bearer test-key-not-real');
    assertEquals(JSON.parse(String(seen[0].init.body)).to, ['marcia@family.example']);
    const down = ((() => Promise.reject(new Error('offline'))) as unknown) as typeof fetch;
    assertEquals(await sendWithResend(down, s, 'marcia@family.example', { subject: 'S', text: 'T' }), false);
  } finally {
    Object.assign(console, keep);
  }
  assertEquals(logged.length, 0);
});
