// boot.* (PHASE-1-BRIEF.md §9.2): the server will not start unsafely. Every refusal happens before a port is opened,
// carries a plain reason and nothing secret. This file changes cluster-wide roles (crm_app's flags and memberships),
// so it runs in a cluster of its own and never disturbs other test files.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { testDatabase } from '../helpers/cluster.js';
import { testEnv, freePort, memoryLogger, rawRequest } from '../helpers/app.js';
import { boot } from '../../server/index.js';
import { ConfigError } from '../../server/config.js';
import { BootError } from '../../server/db/checks.js';
import { runMigrations } from '../../tools/migrate.mjs';

let db, dir, su;

before(async () => {
  db = await testDatabase({ ownCluster: true });
  dir = await mkdtemp(join(tmpdir(), 'crm-boot-'));
  su = await db.connect('postgres');
});

after(async () => {
  await su?.end().catch(() => {});
  await db?.close();
  if (dir) await rm(dir, { recursive: true, force: true });
});

async function envFor(extra = {}) {
  return testEnv({ db, port: await freePort(), dir, extra });
}

// Boots with this environment; returns the error it refused with, or null after closing a server that started.
async function tryBoot(env) {
  const mem = memoryLogger();
  let started;
  try {
    started = await boot({ env, deleteSecrets: false, overrides: { logger: mem.logger }, listen: false });
  } catch (e) {
    return e;
  }
  await started.close();
  return null;
}

function assertRefused(err, pattern, env) {
  assert.ok(err, 'the server started when it should have refused');
  assert.ok(err instanceof BootError, `expected a BootError, got ${err?.name}: ${err?.message}`);
  assert.match(err.message, pattern);
  // Nothing secret in the reason: no key, no password, no connection string.
  for (const name of ['CRM_DB_ASSERT_KEY', 'CRM_HMAC_KEY', 'CRM_DATA_KEYS']) {
    const value = env[name].replace(/^k1:/, '');
    assert.ok(!err.message.includes(value), `the reason shows ${name}`);
  }
  assert.ok(!err.message.includes('postgres://'), 'the reason shows a connection string');
}

test('boot.refuses_unsafe_role', async (t) => {
  // The safe setup boots (so each refusal below is caused by the one change it makes).
  assert.equal(await tryBoot(await envFor()), null);

  await t.test('the web login is a superuser', async () => {
    const env = await envFor({ DATABASE_URL: db.url('postgres') });
    assertRefused(await tryBoot(env), /DATABASE_URL login must be crm_app, not postgres/, env);
  });

  await t.test('the web login is the deploy login', async () => {
    const env = await envFor({ DATABASE_URL: db.url('crm_migrator') });
    assertRefused(await tryBoot(env), /must be crm_app, not crm_migrator/, env);
  });

  await t.test('the jobs login is the web login', async () => {
    const env = await envFor({ JOBS_DATABASE_URL: db.url('crm_app') });
    assertRefused(await tryBoot(env), /JOBS_DATABASE_URL login must be crm_jobs, not crm_app/, env);
  });

  await t.test('crm_app has BYPASSRLS', async () => {
    await su.query('ALTER ROLE crm_app BYPASSRLS');
    try {
      const env = await envFor();
      assertRefused(await tryBoot(env), /crm_app must not have rolbypassrls/, env);
    } finally {
      await su.query('ALTER ROLE crm_app NOBYPASSRLS');
    }
  });

  await t.test('crm_app is a superuser', async () => {
    await su.query('ALTER ROLE crm_app SUPERUSER');
    try {
      const env = await envFor();
      assertRefused(await tryBoot(env), /crm_app must not have rolsuper/, env);
    } finally {
      await su.query('ALTER ROLE crm_app NOSUPERUSER');
    }
  });

  await t.test('crm_jobs can create roles', async () => {
    await su.query('ALTER ROLE crm_jobs CREATEROLE');
    try {
      const env = await envFor();
      assertRefused(await tryBoot(env), /crm_jobs must not have rolcreaterole/, env);
    } finally {
      await su.query('ALTER ROLE crm_jobs NOCREATEROLE');
    }
  });

  for (const role of ['crm_owner', 'crm_auth', 'crm_log_owner']) {
    await t.test(`crm_app is made a member of ${role}`, async () => {
      await su.query(`GRANT ${role} TO crm_app`);
      try {
        const env = await envFor();
        assertRefused(await tryBoot(env), new RegExp(`crm_app must not be able to act as ${role}`), env);
      } finally {
        await su.query(`REVOKE ${role} FROM crm_app`);
      }
    });
  }

  await t.test('crm_app may switch to crm_owner without inheriting it', async () => {
    await su.query('GRANT crm_owner TO crm_app WITH INHERIT FALSE, SET TRUE');
    try {
      const env = await envFor();
      assertRefused(await tryBoot(env), /crm_app must not be able to act as crm_owner/, env);
    } finally {
      await su.query('REVOKE crm_owner FROM crm_app');
    }
  });

  await t.test('a protection switched off: the tripwire stops the boot', async () => {
    await su.query('ALTER TABLE crm.tenant_settings NO FORCE ROW LEVEL SECURITY');
    try {
      const env = await envFor();
      assertRefused(await tryBoot(env), /protections are not all in place/, env);
    } finally {
      await su.query('ALTER TABLE crm.tenant_settings FORCE ROW LEVEL SECURITY');
    }
  });

  await t.test('a database without the migrations', async () => {
    await su.query('CREATE DATABASE crm_boot_empty');
    try {
      const url = db.url('crm_app').replace(`/${db.dbName}?`, '/crm_boot_empty?');
      const jobs = db.url('crm_jobs').replace(`/${db.dbName}?`, '/crm_boot_empty?');
      const env = await envFor({ DATABASE_URL: url, JOBS_DATABASE_URL: jobs });
      assertRefused(await tryBoot(env), /missing tables \(run the migrations first\)/, env);
    } finally {
      await su.query('DROP DATABASE crm_boot_empty WITH (FORCE)');
    }
  });

  // Everything put back: the safe setup boots again.
  assert.equal(await tryBoot(await envFor()), null);
});

test('boot.assert_key_matches_database', async (t) => {
  const keyA = db.key;
  const keyB = randomBytes(32);
  const keyC = randomBytes(32);
  const loadKey = (key) => runMigrations({
    adminUrl: db.url('postgres'), migratorUrl: db.url('crm_migrator'), assertKey: key.toString('base64'), setKey: true, log: () => {},
  });

  await t.test('a key the database does not hold is refused', async () => {
    const env = await envFor({ CRM_DB_ASSERT_KEY: randomBytes(32).toString('base64') });
    assertRefused(await tryBoot(env), /CRM_DB_ASSERT_KEY does not match the key loaded in the database/, env);
  });

  await t.test('the loaded key boots and the server answers', async () => {
    const env = await envFor({ CRM_DB_ASSERT_KEY: keyA.toString('base64') });
    const mem = memoryLogger();
    const s = await boot({ env, deleteSecrets: false, overrides: { logger: mem.logger } });
    try {
      const r = await rawRequest(s.url, 'GET', '/healthz');
      assert.equal(r.status, 200);
      assert.equal(r.text, 'ok');
    } finally {
      await s.close();
    }
  });

  await t.test('after a change of key, the new key and the previous key both boot; the one before is refused', async () => {
    await loadKey(keyB);
    assert.equal(await tryBoot(await envFor({ CRM_DB_ASSERT_KEY: keyB.toString('base64') })), null, 'new key');
    assert.equal(await tryBoot(await envFor({ CRM_DB_ASSERT_KEY: keyA.toString('base64') })), null, 'previous key (change-over)');
    await loadKey(keyC);
    assert.equal(await tryBoot(await envFor({ CRM_DB_ASSERT_KEY: keyC.toString('base64') })), null, 'newest key');
    assert.equal(await tryBoot(await envFor({ CRM_DB_ASSERT_KEY: keyB.toString('base64') })), null, 'previous key');
    const env = await envFor({ CRM_DB_ASSERT_KEY: keyA.toString('base64') });
    assertRefused(await tryBoot(env), /CRM_DB_ASSERT_KEY does not match/, env);
  });

  await t.test('crm_app cannot read or load the key itself', async () => {
    const app = await db.connect('crm_app');
    try {
      await assert.rejects(app.query('SELECT * FROM crm_log.keys'), { code: '42501' });
      await assert.rejects(app.query('SELECT crm_log.set_assert_key($1)', [randomBytes(32)]), { code: '42501' });
    } finally {
      await app.end();
    }
  });
});

test('boot.refuses_outbox_in_production', async (t) => {
  // A listener in place of the database: any connection attempt would show here.
  let contacts = 0;
  const trap = createServer((s) => { contacts++; s.destroy(); });
  await new Promise((resolve) => trap.listen(0, '127.0.0.1', resolve));
  const trapPort = trap.address().port;
  const prodEnv = (extra = {}) => ({
    NODE_ENV: 'production',
    APP_ORIGIN: 'https://crm.example.test',
    PORT: '8080',
    DATABASE_URL: `postgres://crm_app:not-a-real-password-just-a-test@127.0.0.1:${trapPort}/crm?sslmode=verify-full`,
    JOBS_DATABASE_URL: `postgres://crm_jobs:not-a-real-password-just-a-test@127.0.0.1:${trapPort}/crm?sslmode=verify-full`,
    CRM_DATA_KEYS: `k1:${randomBytes(32).toString('base64')}`,
    CRM_DATA_KEY_ID: 'k1',
    CRM_HMAC_KEY: randomBytes(32).toString('base64'),
    CRM_DB_ASSERT_KEY: randomBytes(32).toString('base64'),
    MAIL_FROM_DOMAIN: 'mail.example.test',
    MAILER: 'outbox',
    MAIL_OUTBOX_DIR: join(dir, 'outbox'),
    ...extra,
  });
  try {
    await t.test('MAILER=outbox in production', async () => {
      const err = await tryBoot(prodEnv());
      assert.ok(err instanceof ConfigError, `expected a ConfigError, got ${err?.name}: ${err?.message}`);
      assert.ok(err.problems.some((p) => /MAILER=outbox .* refused in production/.test(p)), err.problems.join('\n'));
    });

    await t.test('the disk anchor store in production', async () => {
      const err = await tryBoot(prodEnv({ ANCHOR_STORE: 'disk', ANCHOR_STORE_DIR: join(dir, 'anchors') }));
      assert.ok(err instanceof ConfigError);
      assert.ok(err.problems.some((p) => /ANCHOR_STORE=disk .* refused in production/.test(p)), err.problems.join('\n'));
    });

    await t.test('the fake breach check outside tests', async () => {
      for (const nodeEnv of ['production', 'development']) {
        const err = await tryBoot(prodEnv({ NODE_ENV: nodeEnv, BREACH_CHECK: 'fake' }));
        assert.ok(err instanceof ConfigError);
        assert.ok(err.problems.some((p) => /BREACH_CHECK=fake is for tests only/.test(p)), `${nodeEnv}: ${err.problems.join('\n')}`);
      }
    });

    await t.test('no secret appears in the problems', async () => {
      const env = prodEnv({ CRM_HMAC_KEY: 'short' });
      const err = await tryBoot(env);
      assert.ok(err instanceof ConfigError);
      const text = JSON.stringify(err.problems) + err.message;
      for (const name of ['CRM_DB_ASSERT_KEY', 'CRM_DATA_KEYS']) assert.ok(!text.includes(env[name].replace(/^k1:/, '')), name);
      assert.ok(!text.includes('not-a-real-password-just-a-test'));
    });

    // The configuration is refused before the database is ever contacted.
    assert.equal(contacts, 0);
  } finally {
    await new Promise((resolve) => trap.close(resolve));
  }
});
