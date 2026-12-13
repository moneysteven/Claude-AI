// Database attacks, part 1 (PHASE-1-BRIEF.md §9.3): coverage, no context, no TEMP, who may connect.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MIGRATIONS_DIR } from '../../server/db/migrate.js';
import { connect } from '../helpers/cluster.js';
import { seed, n, expectErr } from './seed.js';

let t;
before(async () => { t = await seed(); });
after(async () => { await t?.close(); });

test('rls.coverage', async () => {
  // PART 14 checks (a)-(l), exactly as the migration runs them (they raise on the first problem).
  const sql = readFileSync(join(MIGRATIONS_DIR, '0001_phase1.sql'), 'utf8');
  const block = /DO \$checks\$[\s\S]*?\$checks\$;/.exec(sql);
  assert.ok(block, 'the PART 14 checks are in 0001');
  await t.su.query(block[0]);
  // The same facts, asked one by one, so a failure says which.
  const noRls = await t.su.query(`SELECT n.nspname||'.'||c.relname AS t FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname IN ('crm','crm_log') AND c.relkind='r' AND c.relname <> 'tenant_registry'
      AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attname='tenant_id' AND NOT a.attisdropped)
      AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity OR NOT EXISTS (SELECT 1 FROM pg_policies p WHERE p.schemaname=n.nspname AND p.tablename=c.relname))`);
  assert.deepEqual(noRls.rows, [], 'every business table has RLS enabled, forced and a policy');
  const tenantTables = await n(t.su, `SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname IN ('crm','crm_log') AND c.relkind='r' AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attname='tenant_id')`);
  assert.ok(tenantTables >= 25, `phase 1 has many business tables (${tenantTables})`);
  for (const role of ['crm_app', 'crm_jobs', 'crm_maint', 'crm_migrator']) {
    const r = (await t.su.query(`SELECT rolsuper, rolbypassrls,
        (SELECT count(*) FROM pg_class WHERE relowner = r.oid) AS owns,
        has_database_privilege(r.rolname, current_database(), 'TEMP') AS temp,
        has_schema_privilege(r.rolname, 'crm', 'CREATE') AS create_crm,
        has_schema_privilege(r.rolname, 'public', 'CREATE') AS create_public
      FROM pg_roles r WHERE rolname = $1`, [role])).rows[0];
    assert.equal(r.rolsuper, false, `${role} is not superuser`);
    assert.equal(r.rolbypassrls, false, `${role} has no BYPASSRLS`);
    assert.equal(Number(r.owns), 0, `${role} owns nothing`);
    assert.equal(r.temp, false, `${role} cannot create temporary tables`);
    // crm_migrator may change business tables (it is a member of crm_owner); the others may create nothing.
    if (role !== 'crm_migrator') assert.equal(r.create_crm || r.create_public, false, `${role} cannot create objects`);
    else assert.equal(r.create_public, false, 'crm_migrator cannot create objects in public');
  }
  const members = await t.su.query(`SELECT r.rolname || ' in ' || g.rolname AS m FROM pg_auth_members m
    JOIN pg_roles g ON g.oid = m.roleid JOIN pg_roles r ON r.oid = m.member
    WHERE g.rolname IN ('crm_log_owner','crm_auth') AND NOT r.rolsuper AND (m.set_option OR m.inherit_option)`);
  assert.deepEqual(members.rows, [], 'nobody can act as crm_auth or crm_log_owner');
  const logins = await t.su.query(`SELECT rolname FROM pg_roles WHERE rolname IN ('crm_auth','crm_log_owner','crm_owner','crm_rw','crm_scoped','crm_ai_reader') AND rolcanlogin`);
  assert.deepEqual(logins.rows, [], 'the owner roles and groups have no login');
  const pub = await n(t.su, `SELECT count(*) FROM pg_proc p WHERE p.pronamespace IN ('crm'::regnamespace,'crm_log'::regnamespace)
    AND (p.proacl IS NULL OR EXISTS (SELECT 1 FROM aclexplode(p.proacl) x WHERE x.grantee = 0 AND x.privilege_type = 'EXECUTE'))`);
  assert.equal(pub, 0, 'nothing is executable by PUBLIC');
  assert.equal((await t.su.query(`SELECT has_database_privilege('public', current_database(), 'CONNECT') AS c`)).rows[0].c, false, 'PUBLIC has no CONNECT');
  assert.deepEqual((await t.jobs.query('SELECT * FROM crm_log.integrity_check()')).rows, [], 'the tripwire is clean');
});

test('rls.no_context_zero_rows', async () => {
  const tables = (await t.su.query(`SELECT n.nspname||'.'||c.relname AS t FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname IN ('crm','crm_log') AND c.relkind='r' AND has_table_privilege('crm_app', c.oid, 'SELECT') ORDER BY 1`)).rows.map((r) => r.t);
  assert.ok(tables.length >= 25, `crm_app can read ${tables.length} tables`);
  // Put rows into the platform tables too, so "0 rows" is not just "empty".
  await t.su.query(`INSERT INTO crm.rate_counters (key, window_start, count) VALUES (decode(repeat('ab',32),'hex'), now(), 1)`);
  await t.app.query('BEGIN');
  const leaks = [];
  for (const tb of tables) { const k = await n(t.app, `SELECT count(*) FROM ${tb}`); if (k > 0) leaks.push(`${tb}=${k}`); }
  await t.app.query('ROLLBACK');
  // Only the platform lookups (no business data) are readable without a context.
  const platform = /^crm\.(permission_defaults|rate_counters|email_suppressions)=/;
  assert.deepEqual(leaks.filter((x) => !platform.test(x)), [], 'no business rows without a context');
  assert.ok(leaks.some((x) => x.startsWith('crm.permission_defaults=128')), 'the 128 permission defaults are readable');
  await t.su.query('DELETE FROM crm.rate_counters');
  // The same as crm_jobs.
  await t.jobs.query('BEGIN');
  for (const tb of ['crm.tenants', 'crm.users', 'crm.memberships', 'crm.sessions', 'crm.files', 'crm_log.security_log', 'crm.email_outbox']) {
    assert.equal(await n(t.jobs, `SELECT count(*) FROM ${tb}`), 0, `crm_jobs without a context: ${tb}`);
  }
  await t.jobs.query('ROLLBACK');
});

test('rls.no_temp', async () => {
  for (const c of [t.app, t.jobs]) {
    await c.query('BEGIN');
    await expectErr(c, 'CREATE TEMP TABLE t (x int)', [], '42501');
    await c.query('ROLLBACK');
  }
});

test('db.connect_only_crm_logins', async () => {
  const probe = `crm_probe_${process.pid}_${Date.now()}`;
  await t.su.query(`CREATE ROLE ${probe} LOGIN`);
  try {
    let err = null;
    try { const c = await connect(t.db.cluster, probe, t.db.dbName); await c.end(); } catch (e) { err = e; }
    assert.ok(err, 'a login that is not a CRM role cannot connect');
    assert.equal(err.code, '42501', err.message);
    for (const role of ['crm_app', 'crm_jobs', 'crm_migrator', 'crm_maint']) {
      const c = await connect(t.db.cluster, role, t.db.dbName);
      await c.end();
    }
  } finally {
    await t.su.query(`DROP ROLE ${probe}`);
  }
});

// Finding T7: large objects sit outside row-level security, so no CRM login may make one.
test('rls.no_large_objects', async () => {
  for (const role of ['crm_app', 'crm_jobs', 'crm_maint', 'crm_migrator']) {
    const c = await connect(t.db.cluster, role, t.db.dbName);
    try {
      for (const sql of ['SELECT lo_create(0)', 'SELECT lo_creat(-1)', "SELECT lo_from_bytea(0, '\\x00'::bytea)", "SELECT lo_import('/etc/hostname')"]) {
        await assert.rejects(c.query(sql), (e) => e.code === '42501', `${role}: ${sql}`);
      }
    } finally { await c.end(); }
  }
  assert.equal(await n(t.su, 'SELECT count(*) FROM pg_largeobject_metadata'), 0, 'none were made');
});
