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

Deno.test('pin › slow hash under 200 ms; stored only as a slow hash on the server', async () => {
  await hashPin('000001'); // warm up
  const times: number[] = [];
  let stored = '';
  for (let i = 0; i < 5; i++) {
    const t = performance.now();
    stored = await hashPin('493817');
    times.push(performance.now() - t);
  }
  const ms = times.sort((a, b) => a - b)[2];
  assert(stored.startsWith(`scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$`), stored);
  assertEquals(SCRYPT.N, 16384);
  assert(!stored.includes('493817'), 'the PIN itself is not stored');
  assert(await checkPin('493817', stored), 'the right PIN matches');
  assert(!(await checkPin('493818', stored)), 'a wrong PIN does not');
  assert(stored !== (await hashPin('493817')), 'each hash has its own salt');
  console.log(`scrypt N=2^14 r=8 p=1: ${ms.toFixed(0)} ms on this computer (median of 5)`);
  // pin › slow hash stays under the 200 ms CPU limit. Plain Deno is about
  // twice as slow as the Edge Runtime here, so this has room to spare.
  assert(ms < 200, `slow hash took ${ms.toFixed(0)} ms, over the 200 ms CPU limit`);
  // A stored value asking for more work than the limits allow is not run.
  assert(!(await checkPin('493817', 'scrypt$1048576$8$1$c2FsdA==$aGFzaA==')));
});
