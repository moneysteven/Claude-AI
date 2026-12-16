// invite › the `set-up` Edge Function's input rules (Deno, no server). The
// served function is tested in scripts/api-step4-test.mjs.
import { assertEquals } from 'jsr:@std/assert@1.0.13';
import { claimInput, PARISHES, studentLogin } from '../set-up/rules.ts';

Deno.test('invite › set-up input: an email or a school code and student number, a code and a password', () => {
  assertEquals(claimInput({ email: ' New.Parent@Demo.Example ', code: 'abcde-fghjk', password: 'x'.repeat(15) }),
    { login: 'new.parent@demo.example', code: 'ABCDEFGHJK', password: 'x'.repeat(15) });
  assertEquals(claimInput({ school_code: 'dhs', student_number: 'dhs-0501', code: 'ABCDEFGHJK', password: 'p' })?.login,
    'dhs-0501@dhs.students.scholarhelm.invalid');
  for (const bad of [
    {}, { email: 'nope', code: 'ABCDEFGHJK', password: 'p' }, { email: 'a@b.c', code: 'SHORT', password: 'p' },
    { email: 'a@b.c', code: 'ABCDEFGHJK', password: 'x'.repeat(129) }, { school_code: 'D', student_number: '1', code: 'ABCDEFGHJK', password: 'p' },
    { email: ['a@b.c'], code: 'ABCDEFGHJK', password: 'p' },
  ]) assertEquals(claimInput(bad as Record<string, unknown>), null, JSON.stringify(bad));
});

Deno.test('picker › the 14 parishes, and the same student address as the app', () => {
  assertEquals(PARISHES.length, 14);
  assertEquals(studentLogin(' dhs ', 'DHS-0001'), 'dhs-0001@dhs.students.scholarhelm.invalid');
  assertEquals(studentLogin('DHS', 'x'), null);
});
