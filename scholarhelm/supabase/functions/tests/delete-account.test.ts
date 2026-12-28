// delete-account › the `delete-account` Edge Function's rules (Deno, no server).
// A fake database API and a fake Supabase Auth stand in for the real ones.
// The served function, deleting a real (throwaway, never a seeded demo) sign-in
// on the local stack, is tested in scripts/api-ck7-delete-account-test.mjs.
import { assertEquals } from 'jsr:@std/assert@1.0.13';
import type { RpcResult } from '../_shared/http.ts';
import { makeHandler } from '../delete-account/handler.ts';

const ID = '11111111-2222-4333-8444-555555555555';
const ok = <T>(data: T): RpcResult<T> => ({ ok: true, status: 200, data, code: null, detail: null });
const fail = (status: number, code: string, detail: string | null = null): RpcResult<never> => ({ ok: false, status, data: null, code, detail });

function setup(answer: RpcResult<unknown>, authOk: boolean[] = [true]) {
  const calls: { fn: string; args: Record<string, unknown>; token: string }[] = [];
  const deleted: string[] = [];
  let i = 0;
  const handle = makeHandler({
    rpc: <T>(fn: string, args: Record<string, unknown>, token: string) => { calls.push({ fn, args, token }); return Promise.resolve(answer as RpcResult<T>); },
    deleteAuthUser: (id: string) => { deleted.push(id); return Promise.resolve(authOk[Math.min(i++, authOk.length - 1)]); },
  });
  return { handle, calls, deleted };
}
function post(body: unknown, token: string | null = 'the.persons.token') {
  const text = JSON.stringify(body);
  const headers: Record<string, string> = { 'content-type': 'application/json', 'content-length': String(text.length) };
  if (token) headers.authorization = `Bearer ${token}`;
  return new Request('http://local/functions/v1/delete-account', { method: 'POST', headers, body: text });
}
const json = async (r: Response) => ({ status: r.status, body: await r.json() });

Deno.test('delete-account › no token: refused before anything else', async () => {
  const s = setup(ok({ deleted: true, user_id: ID }));
  assertEquals(await json(await s.handle(post({ confirm: 'DELETE' }, null))), { status: 401, body: { error: 'not_signed_in' } });
  assertEquals(s.calls.length, 0);
  assertEquals(s.deleted.length, 0);
});

Deno.test('delete-account › the word must be DELETE', async () => {
  const s = setup(ok({ deleted: true, user_id: ID }));
  assertEquals((await json(await s.handle(post({ confirm: 'delete' })))).status, 400);
  assertEquals((await json(await s.handle(post({})))).status, 400);
  assertEquals(s.calls.length, 0);
  assertEquals(s.deleted.length, 0);
});

Deno.test('delete-account › the database is asked with the person\'s own token, then the sign-in is deleted', async () => {
  const s = setup(ok({ deleted: true, user_id: ID }));
  assertEquals(await json(await s.handle(post({ confirm: 'DELETE' }))), { status: 200, body: { deleted: true } });
  assertEquals(s.calls, [{ fn: 'delete_my_account', args: { p_confirm: 'DELETE' }, token: 'the.persons.token' }]);
  assertEquals(s.deleted, [ID]);
});

Deno.test('delete-account › only the id the database gave is deleted (never one from the request)', async () => {
  const s = setup(ok({ deleted: true, user_id: ID }));
  await s.handle(post({ confirm: 'DELETE', user_id: '99999999-2222-4333-8444-555555555555' }));
  assertEquals(s.deleted, [ID]);
});

Deno.test('delete-account › a demo account: nothing is deleted', async () => {
  const s = setup(ok({ deleted: false, demo: true }));
  assertEquals(await json(await s.handle(post({ confirm: 'DELETE' }))), { status: 200, body: { deleted: false, demo: true } });
  assertEquals(s.deleted.length, 0);
});

Deno.test('delete-account › the database\'s refusals become clear answers, and nothing is deleted', async () => {
  const cases: [RpcResult<never>, number, Record<string, unknown>][] = [
    [fail(403, 'reauth_required'), 403, { error: 'reauth_required' }],
    [fail(400, 'last_admin', 'You are the only school admin at Demo High School.'), 409, { error: 'last_admin', detail: 'You are the only school admin at Demo High School.' }],
    [fail(429, 'rate_limited'), 429, { error: 'rate_limited' }],
    [fail(401, 'JWT expired'), 401, { error: 'not_signed_in' }],
    [fail(401, 'not_signed_in'), 401, { error: 'not_signed_in' }],
    [fail(500, 'something else'), 500, { error: 'error' }],
  ];
  for (const [answer, status, body] of cases) {
    const s = setup(answer);
    assertEquals(await json(await s.handle(post({ confirm: 'DELETE' }))), { status, body });
    assertEquals(s.deleted.length, 0);
  }
});

Deno.test('delete-account › a blip deleting the sign-in is tried again', async () => {
  const s = setup(ok({ deleted: true, user_id: ID }), [false, true]);
  assertEquals((await json(await s.handle(post({ confirm: 'DELETE' })))).status, 200);
  assertEquals(s.deleted, [ID, ID]);
});

Deno.test('delete-account › if the sign-in still cannot be deleted, the answer says so (never a silent success)', async () => {
  const s = setup(ok({ deleted: true, user_id: ID }), [false]);
  assertEquals(await json(await s.handle(post({ confirm: 'DELETE' }))), { status: 502, body: { error: 'auth_delete_pending' } });
  assertEquals(s.deleted.length, 3);
});

Deno.test('delete-account › only POST', async () => {
  const s = setup(ok({ deleted: true, user_id: ID }));
  const r = await s.handle(new Request('http://local/functions/v1/delete-account', { method: 'GET' }));
  assertEquals(r.status, 405);
  await r.body?.cancel();
});
