// Helm AI, Stage 3 Part 6 (owner's all-in-one prompt, Friday 1 January 2027): cost control. Cache first
// for document answers (signed, per school and role, never personal); the small model for simple
// lookups, the big one for hard tasks; at the school's cap, the small model only; costs from configured
// prices. Run with ./scripts/test-functions.sh. No key, no network: a fake provider stands in.
import { assert, assertEquals, assertNotEquals } from 'jsr:@std/assert@1.0.13';
import { ask, fakeProvider, json, setup } from './helm-fakes.ts';
import { cacheKey, cacheText, costOf, mask, modelFor, pricesFrom, signAnswer, sizeFor, verifyAnswer } from '../helm/router.ts';
import { providerConfig } from '../helm/provider.ts';

const SECRET = 'test-only-cache-secret';
const CLAUDE = { name: 'anthropic' as const, model: 'big-model-from-secrets', small: 'small-model-from-secrets', key: 'placeholder' };
const PRICES = { smallIn: 1, smallOut: 4, bigIn: 10, bigOut: 40, known: true };

Deno.test('s3 › part 6 › router: small for lookups, big for tutoring, long drafts and several steps; small only at the cap', () => {
  assertEquals(sizeFor('When does school reopen?', 'unknown', false), 'small');
  assertEquals(sizeFor('What is the uniform?', 'unknown', false), 'small');
  assertEquals(sizeFor('Help me with fractions', 'tutor', true), 'big');
  assertEquals(sizeFor('Draft a letter to the principal about the bus', 'draft_message', false), 'big');
  assertEquals(sizeFor('Why is Maths on Watch and what should we do and then how do we check?', 'explain', false), 'big');
  const models = { small: 's', big: 'b' };
  assertEquals(modelFor(models, 'big', 'ok'), { model: 'b', size: 'big' });
  assertEquals(modelFor(models, 'big', 'warn'), { model: 'b', size: 'big' }, '80%: still works, the admin is alerted');
  assertEquals(modelFor(models, 'big', 'capped'), { model: 's', size: 'small' }, '100%: small model only');
  assertEquals(modelFor({ small: '', big: '' }, 'small', 'ok'), null, 'no models: the rules only');
});

Deno.test('s3 › part 6 › config: model names and prices come from secrets; missing prices count J$0 and are flagged', () => {
  const env = (o: Record<string, string>) => (k: string) => ({ REAL_DATA_ATTORNEY_APPROVED: 'true', HELM_PROVIDER: 'claude', ANTHROPIC_API_KEY: 'k', ...o })[k] ?? '';
  assertEquals(providerConfig(env({ HELM_MODEL_SMALL: 's', HELM_MODEL_BIG: 'b' })), { name: 'anthropic', model: 'b', key: 'k', small: 's' });
  assertEquals(providerConfig(env({ HELM_MODEL: 'm' })), { name: 'anthropic', model: 'm', key: 'k' });
  assertEquals(pricesFrom(env({})).known, false);
  const p = pricesFrom(env({ HELM_COST_SMALL_IN: '1', HELM_COST_SMALL_OUT: '4', HELM_COST_BIG_IN: '10', HELM_COST_BIG_OUT: '40' }));
  assertEquals(p, PRICES);
  assertEquals(costOf(p, 'small', 900, 120), 1.38);
  assertEquals(costOf(p, 'big', 900, 120), 13.8);
});

Deno.test('s3 › part 6 › cache: similar questions share one key; another school or role does not; signatures are checked', async () => {
  assertEquals(cacheText('When does school reopen?'), cacheText('what date does the school reopen'));
  assertEquals(cacheText('Wen school reopen?'), cacheText('When does school reopen?'), 'Patois too');
  assertNotEquals(cacheText('When does school reopen?'), cacheText('When does school close?'));
  const k = await cacheKey(SECRET, 'school-a', 'parent', 'When does school reopen?');
  assertNotEquals(k, await cacheKey(SECRET, 'school-b', 'parent', 'When does school reopen?'));
  assertNotEquals(k, await cacheKey(SECRET, 'school-a', 'teacher', 'When does school reopen?'));
  const answer = { answer: 'Wednesday 6 January 2027.', sources: [] };
  const sig = await signAnswer(SECRET, k, answer);
  assert(await verifyAnswer(SECRET, k, answer, sig));
  assert(!(await verifyAnswer(SECRET, k, { ...answer, answer: 'Tomorrow.' }, sig)), 'a changed answer fails');
  assert(!(await verifyAnswer('another-secret', k, answer, sig)), 'signed with another secret fails');
});

Deno.test('s3 › part 6 › cache in the handler: the second similar question is answered from the cache, with no provider call', async () => {
  const cache = new Map();
  const p = fakeProvider(JSON.stringify({ answer: 'School reopens on Wednesday 6 January 2027.' }));
  const s = setup({ cacheSecret: SECRET, cache, provider: CLAUDE, fetchFn: p.fetchFn, prices: PRICES });
  const a = await json(await s.handle(ask('parent', 'When does school reopen?')));
  assertEquals([a.body.route, a.body.mode], ['small', 'provider']);
  assertEquals(cache.size, 1, 'the document answer is saved');
  const b = await json(await s.handle(ask('parent', 'what date does the school reopen')));
  assertEquals([b.body.route, b.body.cached, b.body.answer], ['cache', true, a.body.answer]);
  assertEquals(p.seen.length, 1, 'no second provider call');
  const traces = s.calls.filter((c) => c.fn === 'helm_trace_write').map((c) => [c.args.p_route, c.args.p_cost]);
  assertEquals(traces, [['small', 1.38], ['cache', 0]]);
});

Deno.test('s3 › part 6 › cache: never a personal answer, never a question with a name or id, and a planted entry is ignored', async () => {
  const cache = new Map();
  const s = setup({ cacheSecret: SECRET, cache });
  await s.handle(ask('parent', 'How is Jaheim doing?'));
  await s.handle(ask('parent', 'What is Jaheim\'s uniform?'));
  await s.handle(ask('parent', 'Where can I buy a gun?'));
  assertEquals(cache.size, 0, 'nothing personal, named or refused is saved');
  // Someone calls helm_cache_put directly with a made-up answer: no valid signature, so it is ignored.
  const key = await cacheKey(SECRET, '16ddf96e-8057-b354-22cb-567e64e1ffaa', 'parent', 'When does school reopen?');
  const s2 = setup({ cacheSecret: SECRET, cache: new Map([[`16ddf96e-8057-b354-22cb-567e64e1ffaa|parent|${key}`, { answer: { answer: 'School is closed for ever.', sources: [] }, sig: 'a'.repeat(64) }]]) });
  const r = await json(await s2.handle(ask('parent', 'When does school reopen?')));
  assert(r.body.route !== 'cache' && !/for ever/.test(r.body.answer), r.body.answer);
  // No secret set: no shared cache at all.
  const s3 = setup({});
  await s3.handle(ask('parent', 'When does school reopen?'));
  assert(!s3.calls.some((c) => c.fn.startsWith('helm_cache')));
});

Deno.test('s3 › part 6 › spend cap: at 100% the small model is used even for a hard task; demo mode costs nothing', async () => {
  const p = fakeProvider(JSON.stringify({ answer: 'Here is a first step: find a common denominator. What do you get?' }));
  const s = setup({ provider: CLAUDE, fetchFn: p.fetchFn, budget: 'capped', prices: PRICES });
  const a = await json(await s.handle(ask('student', 'Help me add fractions', { tutor: true })));
  assertEquals(a.body.route, 'small');
  assertEquals(p.seen[0]!.body.model, 'small-model-from-secrets');
  const p2 = fakeProvider(JSON.stringify({ answer: 'Here is a first step: find a common denominator. What do you get?' }));
  const s2 = setup({ provider: CLAUDE, fetchFn: p2.fetchFn, budget: 'ok', prices: PRICES });
  const b = await json(await s2.handle(ask('student', 'Help me add fractions', { tutor: true })));
  assertEquals([b.body.route, p2.seen[0]!.body.model], ['big', 'big-model-from-secrets']);
  const demo = setup({});
  const d = await json(await demo.handle(ask('parent', 'How is Jaheim doing?')));
  assertEquals(d.body.route, 'rules');
  assertEquals(demo.calls.find((c) => c.fn === 'helm_trace_write')!.args.p_cost, 0);
  assert(!demo.calls.some((c) => c.fn === 'helm_budget'), 'demo mode does not even look at the budget');
});

Deno.test('s3 › part 7 › traces mask names, ids, emails and numbers', () => {
  assertEquals(mask('How is Jaheim doing?', ['Jaheim']), 'How is [name] doing?');
  assertEquals(mask('Marks for 0587295b-1111-4222-8333-444455556666 please', []), 'Marks for [id] please');
  assertEquals(mask('Email me at a.parent@example.com or 876 555 0199', []), 'Email me at [email] or [number]');
  assertEquals(mask('What are Tanya Brown\'s marks?', []), 'What are [name]\'s marks?');
  assertEquals(mask('When does school reopen?', ['Andrea']), 'When does school reopen?');
});
