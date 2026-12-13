// config.* (PHASE-1-BRIEF.md §7.10, ARCHITECTURE.md §11): keys are judged by their randomness, never by chance
// letters in them; weak, short or placeholder keys stop the boot with a plain reason that never shows a value; secrets
// are removed from the environment after reading and hidden from logs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { inspect } from 'node:util';
import { loadConfig, ConfigError } from '../../server/config.js';

const key = () => randomBytes(32).toString('base64');
function env(extra = {}) {
  return {
    NODE_ENV: 'test',
    APP_ORIGIN: 'http://localhost:8080',
    DATABASE_URL: 'postgres://crm_app@127.0.0.1:5432/crm?sslmode=disable',
    JOBS_DATABASE_URL: 'postgres://crm_jobs@127.0.0.1:5432/crm?sslmode=disable',
    CRM_DATA_KEYS: `k1:${key()}`,
    CRM_DATA_KEY_ID: 'k1',
    CRM_HMAC_KEY: key(),
    CRM_DB_ASSERT_KEY: key(),
    MAILER: 'outbox', MAIL_OUTBOX_DIR: './var/outbox',
    FILE_STORE: 'disk', FILE_STORE_DIR: './var/files',
    ANCHOR_STORE: 'disk', ANCHOR_STORE_DIR: './var/anchors',
    BREACH_CHECK: 'fake',
    ...extra,
  };
}
const problemsOf = (e) => { try { loadConfig(e, { deleteSecrets: false }); return []; } catch (err) { assert.ok(err instanceof ConfigError, String(err)); return err.problems; } };

test('config.random_keys_accepted_whatever_letters_they_contain', () => {
  // Random keys that happen to contain the placeholder words are still random keys.
  for (const word of ['XxXx', 'xxxx', 'secret', 'Dummy', 'testKey', 'example']) {
    const k = key();
    const withWord = k.slice(0, 5) + word + k.slice(5 + word.length);
    assert.equal(Buffer.from(withWord, 'base64').length, 32);
    assert.deepEqual(problemsOf(env({ CRM_DB_ASSERT_KEY: withWord })), [], word);
    assert.deepEqual(problemsOf(env({ CRM_HMAC_KEY: withWord })), [], word);
    assert.deepEqual(problemsOf(env({ CRM_DATA_KEYS: `k1:${withWord}` })), [], word);
  }
  // Many fresh keys in a row: none is ever refused.
  for (let i = 0; i < 2000; i++) assert.deepEqual(problemsOf(env()), []);
});

test('config.weak_short_or_placeholder_keys_refused', () => {
  const cases = [
    ['change-me', /CRM_HMAC_KEY looks like a placeholder/],
    ['secretsecretsecretsecretsecretsecretsecretsecret', /CRM_HMAC_KEY looks like a placeholder/],
    [randomBytes(16).toString('base64'), /CRM_HMAC_KEY must be at least 32 random bytes/],
    [Buffer.alloc(32, 7).toString('base64'), /CRM_HMAC_KEY is too weak/],
    [Buffer.from('abcd'.repeat(8)).toString('base64'), /CRM_HMAC_KEY is too weak/],
    ['', /CRM_HMAC_KEY is missing/],
  ];
  for (const [value, pattern] of cases) {
    const problems = problemsOf(env({ CRM_HMAC_KEY: value }));
    assert.ok(problems.some((p) => pattern.test(p)), `${value}: ${problems.join('; ')}`);
    if (value) assert.ok(!problems.join(' ').includes(value), 'the value is never shown');
  }
  assert.ok(problemsOf(env({ CRM_DATA_KEYS: 'k1:changeme' })).some((p) => /CRM_DATA_KEYS looks like a placeholder/.test(p)));
  const same = key();
  assert.ok(problemsOf(env({ CRM_HMAC_KEY: same, CRM_DB_ASSERT_KEY: same })).some((p) => /must all be different/.test(p)));
});

test('config.secrets_removed_and_hidden', () => {
  const e = env();
  const assertKey = e.CRM_DB_ASSERT_KEY;
  const config = loadConfig(e, { deleteSecrets: true });
  for (const name of ['DATABASE_URL', 'JOBS_DATABASE_URL', 'CRM_DATA_KEYS', 'CRM_HMAC_KEY', 'CRM_DB_ASSERT_KEY']) {
    assert.equal(e[name], undefined, `${name} removed from the environment`);
  }
  assert.equal(config.secrets.assertKey.toString('base64'), assertKey);
  assert.ok(Object.isFrozen(config));
  const shown = JSON.stringify(config) + inspect(config, { depth: 10 });
  assert.ok(!shown.includes(assertKey), 'never in a log line');
  assert.ok(!shown.includes('crm_app@'), 'connection strings hidden');
});
