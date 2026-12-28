// lockout › the `sign-in` Edge Function's rules (Deno, no server). The
// served function is tested in scripts/api-security-v3-test.mjs.
import { assertEquals } from 'jsr:@std/assert@1.0.13';
import { decide, MIN_ANSWER_MS, validInput } from '../sign-in/rules.ts';

Deno.test('lockout › sign-in input: email and password checked, captcha answer optional', () => {
  assertEquals(validInput({ email: ' Demo.Parent@Example.TEST ', password: 'x' }), { email: 'demo.parent@example.test', password: 'x', captchaToken: null });
  assertEquals(validInput({ email: 'a@b.c', password: 'pw', captcha_token: 'XXXX.DUMMY.TOKEN.XXXX' })?.captchaToken, 'XXXX.DUMMY.TOKEN.XXXX');
  for (const bad of [
    {}, { email: 'not-an-email', password: 'x' }, { email: 'a@b.c', password: '' }, { email: 'a@b.c', password: 'x'.repeat(129) },
    { email: 'a@b.c', password: 'x', captcha_token: 5 }, { email: `${'a'.repeat(65)}@b.c`, password: 'x' }, { email: ['a@b.c'], password: 'x' },
  ]) assertEquals(validInput(bad as Record<string, unknown>), null, JSON.stringify(bad));
});

Deno.test('lockout › only a wrong password counts (not a robot check failure or a busy server)', () => {
  assertEquals(decide({ status: 200, code: '', message: '' }), 'signed_in');
  assertEquals(decide({ status: 400, code: 'invalid_credentials', message: 'Invalid login credentials' }), 'wrong');
  assertEquals(decide({ status: 400, code: 'email_not_confirmed', message: 'Email not confirmed' }), 'wrong');
  assertEquals(decide({ status: 400, code: 'captcha_failed', message: 'captcha protection: request disallowed' }), 'captcha');
  assertEquals(decide({ status: 429, code: 'over_request_rate_limit', message: 'Request rate limit reached' }), 'too_many');
  assertEquals(decide({ status: 429, code: '', message: 'This account is locked for a short time after too many wrong passwords.' }), 'locked');
  assertEquals(decide({ status: 500, code: 'unexpected_failure', message: '' }), 'other');
});

Deno.test('lockout › every answer but a sign-in takes the same minimum time', () => {
  assertEquals(MIN_ANSWER_MS >= 300, true);
});

// 27 December 2026 (owner): students sign in with an email like everyone else.
Deno.test('lockout › sign-in input: a student signs in by email; the old student-number address is refused', () => {
  assertEquals(validInput({ email: 'demo.student@demohigh.example', password: 'x' })?.email, 'demo.student@demohigh.example');
  assertEquals(validInput({ email: 'dhs-0001@dhs.students.scholarhelm.invalid', password: 'x' }), null);
  assertEquals(validInput({ email: ' DHS-0001@DHS.Students.ScholarHelm.Invalid ', password: 'x' }), null);
});
