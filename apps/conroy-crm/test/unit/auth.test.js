// Password rules and the breach check (PHASE-1-BRIEF.md §7.1, §9.1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { passwordProblems, passwordLength, nameParts, PASSWORD_MIN, PASSWORD_MAX } from '../../shared/password-rules.js';
import { PASSWORD_PROBLEMS, PASSWORD_HINT } from '../../shared/plain-words.js';
import { passwordProblem, isCommon, commonPasswords, checkNewPassword } from '../../server/auth/passwords.js';
import { createHibp } from '../../server/ports/breach/hibp.js';
import { startFakeHibp } from '../fakes/hibp.js';

test('auth.password_rules', async (t) => {
  await t.test('15 to 128 characters, counted after NFC', () => {
    assert.equal(PASSWORD_MIN, 15);
    assert.equal(PASSWORD_MAX, 128);
    assert.deepEqual(passwordProblems('a'.repeat(14)), ['too_short']);
    assert.deepEqual(passwordProblems('a'.repeat(15)), []);
    assert.deepEqual(passwordProblems('a'.repeat(128)), []);
    assert.deepEqual(passwordProblems('a'.repeat(129)), ['too_long']);
    // "é" typed as e + combining accent is one character after NFC; emoji count once each.
    const decomposed = 'café'.repeat(3) + 'abc';   // 15 characters once composed, 18 code units before
    assert.equal(passwordLength(decomposed), 15);
    assert.deepEqual(passwordProblems(decomposed), []);
    assert.equal(passwordLength('🐢'.repeat(15)), 15);
    assert.deepEqual(passwordProblems('🐢'.repeat(14)), ['too_short']);
    assert.deepEqual(passwordProblems(undefined), ['too_short']);
  });
  await t.test("not the business's or the person's name", () => {
    const names = ['Ocean Grill', 'Ann Lee'];
    assert.deepEqual(nameParts(names).sort(), ['annlee', 'grill', 'ocean', 'oceangrill']);
    for (const pw of ['I love the Ocean Grill fish', 'oceangrill is the best place', 'my GRILL is very hot today', 'ann-lee-the-cook-of-the-year']) {
      assert.deepEqual(passwordProblems(pw, { names }), ['contains_name'], pw);
    }
    // Short words of a name do not count on their own ("Ann", "Lee"), so ordinary words stay usable.
    assert.deepEqual(passwordProblems('annual leeway for the boats', { names }), []);
    assert.deepEqual(passwordProblems('blue boats at Port Royal in June', { names }), []);
  });
  await t.test('the common-passwords list', () => {
    const header = readFileSync(new URL('../../server/auth/common-passwords.txt', import.meta.url), 'utf8').split('\n')[0];
    assert.match(header, /^# .*Source: .*SecLists.*licence: MIT/i, 'its first line names the source and licence');
    assert.ok(commonPasswords().size > 90_000);
    assert.ok(!commonPasswords().has(header.toLowerCase()), 'the header line is not a password');
    assert.equal(isCommon('Password1234567'), commonPasswords().has('password1234567'));
    const long = [...commonPasswords()].find((p) => [...p].length >= 15 && !/\s/.test(p));
    assert.ok(long, 'the list has passwords of 15 characters or more');
    assert.equal(isCommon(long.toUpperCase()), true, 'compared without regard to capitals');
  });
  await t.test('the reasons in plain words', async () => {
    assert.match(PASSWORD_HINT, /15/);
    const long = [...commonPasswords()].find((p) => [...p].length >= 15 && !/\s/.test(p));
    assert.equal(await passwordProblem(long), 'common');
    assert.equal(await passwordProblem('short'), 'too_short');
    assert.equal(await passwordProblem('blue boats at Port Royal in June'), null);
    for (const k of ['too_short', 'too_long', 'contains_name', 'common', 'breached']) {
      assert.ok(PASSWORD_PROBLEMS[k] && !/free/i.test(PASSWORD_PROBLEMS[k]), k);
    }
    await assert.rejects(checkNewPassword('short', { field: 'newPassword' }), (e) => e.status === 400 && e.fields.newPassword === PASSWORD_PROBLEMS.too_short);
  });
});

test('auth.breach_check_fake_server', async () => {
  const fake = await startFakeHibp({ breached: ['correct horse battery staple', 'the quick brown fox jumps'] });
  try {
    const hibp = createHibp({ base: fake.base });
    const hit = await hibp.check('correct horse battery staple');
    assert.equal(hit.ok, true);
    assert.equal(hit.breached, true);
    assert.ok(hit.count > 0);
    const miss = await hibp.check('blue boats at Port Royal in June');
    assert.deepEqual(miss, { ok: true, breached: false, count: 0 });
    // Only the first 5 characters of the SHA-1 left the server.
    const sha = createHash('sha1').update('correct horse battery staple').digest('hex').toUpperCase();
    assert.equal(fake.state.requests[0], `/range/${sha.slice(0, 5)}`);
    assert.ok(fake.state.requests.every((u) => /^\/range\/[0-9A-F]{5}$/.test(u)));
    // Through the password rules: a breached password is refused with the plain reason.
    assert.equal(await passwordProblem('the quick brown fox jumps', { breach: hibp }), 'breached');
    await assert.rejects(checkNewPassword('the quick brown fox jumps', { deps: { breach: hibp } }), (e) => e.fields.password === PASSWORD_PROBLEMS.breached);
    // The NFC form is what gets checked.
    assert.equal(await passwordProblem('blue boats at Port Royal in June', { breach: hibp }), null);
  } finally {
    await fake.close();
  }
});

test('auth.breach_check_unreachable_fails_open', async () => {
  const fake = await startFakeHibp({ hang: true });
  try {
    const hibp = createHibp({ base: fake.base, timeoutMs: 2000 });
    const started = Date.now();
    const r = await hibp.check('the quick brown fox jumps');
    const took = Date.now() - started;
    assert.deepEqual(r, { ok: false, reason: 'timeout' });
    assert.ok(took >= 1900 && took < 3500, `gives up after 2 seconds (${took} ms)`);
    // The password is allowed and a platform log line is written (here: a fake log pool).
    const lines = [];
    const deps = {
      breach: hibp,
      config: { secrets: { hmacKey: Buffer.alloc(32, 1) } },
      pools: { web: { query: async (sql, params) => { lines.push({ sql, params }); return { rows: [] }; } } },
    };
    await checkNewPassword('the quick brown fox jumps', { deps, ip: '203.0.113.9' });
    assert.equal(lines.length, 1);
    assert.match(lines[0].sql, /INSERT INTO crm\.platform_log/);
    assert.ok(lines[0].params.includes('breach.unavailable'));
    assert.ok(!JSON.stringify(lines[0].params).includes('quick brown'), 'the password never reaches the log');
  } finally {
    await fake.close();
  }
  // Nothing listening at all: also allowed.
  const gone = createHibp({ base: 'http://127.0.0.1:9', timeoutMs: 2000 });
  const r = await gone.check('the quick brown fox jumps');
  assert.equal(r.ok, false);
  assert.equal(await passwordProblem('the quick brown fox jumps', { breach: gone }), null);
});
