// pin › the parts of the phone PIN that do not need a server (Deno).
// The served function is tested in scripts/api-step3-test.mjs.
import { assert, assertEquals } from 'jsr:@std/assert@1.0.13';
import { pinProblem } from '../_shared/pinrules.ts';
import { checkPin, hashPin, SCRYPT } from '../_shared/slowhash.ts';

Deno.test('pin › easy pins refused', () => {
  for (const p of ['123456', '111111', '654321', '000000', '121212', '123123', '112233', '890123', '987654', '110011', '696969']) {
    assertEquals(pinProblem(p), 'easy', p);
  }
  for (const p of ['12345', '1234567', 'abcdef', '12 456', '', null, 123456]) assertEquals(pinProblem(p), 'format', String(p));
  for (const p of ['493817', '205839', '730162']) assertEquals(pinProblem(p), null, p);
});

Deno.test('pin › stored only as a slow hash on the server', async () => {
  const t = performance.now();
  const stored = await hashPin('493817');
  const ms = performance.now() - t;
  assert(stored.startsWith(`scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$`), stored);
  assertEquals(SCRYPT.N, 65536);
  assert(!stored.includes('493817'), 'the PIN itself is not stored');
  assert(await checkPin('493817', stored), 'the right PIN matches');
  assert(!(await checkPin('493818', stored)), 'a wrong PIN does not');
  assert(stored !== (await hashPin('493817')), 'each hash has its own salt');
  console.log(`scrypt N=2^16 r=8 p=1: ${ms.toFixed(0)} ms on this computer`);
  assert(ms < 2000, 'inside the 2-second CPU limit');
  // A stored value asking for more work than the limits allow is not run.
  assert(!(await checkPin('493817', 'scrypt$1048576$8$1$c2FsdA==$aGFzaA==')));
});
