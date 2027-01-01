// invite › the `set-up` Edge Function's input rules (Deno, no server). The
// served function is tested in scripts/api-step4-test.mjs.
import { assertEquals } from 'jsr:@std/assert@1.0.13';
import { claimInput, PARISHES, searchInput } from '../set-up/rules.ts';

Deno.test('invite › set-up input: an email, a code and a password (students too)', () => {
  assertEquals(claimInput({ email: ' New.Parent@Demo.Example ', code: 'abcde-fghjk', password: 'x'.repeat(15) }),
    { login: 'new.parent@demo.example', code: 'ABCDEFGHJK', password: 'x'.repeat(15) });
  assertEquals(claimInput({ email: 'demo.student@demohigh.example', code: 'ABCDEFGHJK', password: 'p' })?.login,
    'demo.student@demohigh.example');
  for (const bad of [
    {}, { email: 'nope', code: 'ABCDEFGHJK', password: 'p' }, { email: 'a@b.c', code: 'SHORT', password: 'p' },
    { email: 'a@b.c', code: 'ABCDEFGHJK', password: 'x'.repeat(129) },
    { email: ['a@b.c'], code: 'ABCDEFGHJK', password: 'p' },
  ]) assertEquals(claimInput(bad as Record<string, unknown>), null, JSON.stringify(bad));
});

// 27 December 2026 (owner): "remove to sign up with student ID". The old
// school code + student number route is refused, and so is the hidden
// student address it used to make.
Deno.test('invite › set-up input: the old school code and student number route is refused', () => {
  assertEquals(claimInput({ school_code: 'DHS', student_number: 'DHS-0501', code: 'ABCDEFGHJK', password: 'p' }), null);
  assertEquals(claimInput({ school_code: 'dhs', student_number: 'dhs-0501', code: 'ABCDEFGHJK', password: 'x'.repeat(15) }), null);
  assertEquals(claimInput({ email: 'dhs-0501@dhs.students.scholarhelm.invalid', code: 'ABCDEFGHJK', password: 'p' }), null);
});

Deno.test('picker › the 14 parishes', () => {
  assertEquals(PARISHES.length, 14);
});

// Stage 1, Checkpoint 2 (1 January 2027): search the school directory by name from the first step.
Deno.test('invite › set-up search: 2 to 60 letters, spaces squeezed, anything else refused', () => {
  assertEquals(searchInput({ q: '  Little   London ' }), 'Little London');
  assertEquals(searchInput({ q: 'Mo' }), 'Mo');
  for (const bad of [{}, { q: '' }, { q: 'x' }, { q: ' y ' }, { q: 'z'.repeat(61) }, { q: ['Mo'] }, { q: 12 }]) {
    assertEquals(searchInput(bad as Record<string, unknown>), null, JSON.stringify(bad));
  }
});
