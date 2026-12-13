// Database attacks, part 7 (PHASE-1-BRIEF.md §9.3): the tripwire. It changes a cluster-wide role membership, so it
// runs on a cluster of its own (other test files would see crm_migrator in crm_log_owner while it runs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { seed } from './seed.js';

let t;
before(async () => { t = await seed({ ownCluster: true }); });
after(async () => { await t?.close(); });

const problems = async () => (await t.jobs.query('SELECT problem FROM crm_log.integrity_check()')).rows.map((r) => r.problem).sort();

test('log.tripwire_reports_disabled_protections', async () => {
  assert.deepEqual(await problems(), [], 'clean after the migration');
  await t.su.query('ALTER TABLE crm_log.security_log DISABLE TRIGGER security_log_no_update');
  await t.su.query('ALTER TABLE crm.tenant_settings NO FORCE ROW LEVEL SECURITY');
  await t.su.query('GRANT crm_log_owner TO crm_migrator');
  try {
    const trip = await problems();
    assert.ok(trip.includes('trigger_off: security_log_no_update'), trip.join('; '));
    assert.ok(trip.includes('rls_off: crm.tenant_settings'), trip.join('; '));
    assert.ok(trip.includes('member: crm_migrator in crm_log_owner'), trip.join('; '));
    assert.equal(trip.length, 3, `exactly the three: ${trip.join('; ')}`);
  } finally {
    await t.su.query('ALTER TABLE crm_log.security_log ENABLE TRIGGER security_log_no_update');
    await t.su.query('ALTER TABLE crm.tenant_settings FORCE ROW LEVEL SECURITY');
    await t.su.query('REVOKE crm_log_owner FROM crm_migrator');
  }
  assert.deepEqual(await problems(), [], 'clean again after the repair');
  // Two more it watches: RLS switched off entirely, and an app login given BYPASSRLS.
  await t.su.query('ALTER TABLE crm.memberships DISABLE ROW LEVEL SECURITY');
  await t.su.query('ALTER ROLE crm_app BYPASSRLS');
  try {
    const trip = await problems();
    assert.ok(trip.includes('rls_off: crm.memberships'), trip.join('; '));
    assert.ok(trip.some((p) => p.startsWith('role_flags: crm_app')), trip.join('; '));
  } finally {
    await t.su.query('ALTER TABLE crm.memberships ENABLE ROW LEVEL SECURITY');
    await t.su.query('ALTER ROLE crm_app NOBYPASSRLS');
  }
  assert.deepEqual(await problems(), [], 'clean at the end');
});

// Findings T3 and T4: the deploy login can change code that runs as crm_auth (a trigger function on a sign-in table,
// a new trigger), and any login can lift its own role timeouts. Grants cannot stop either, so the tripwire compares
// the catalogue with the seal the migration took, and names what changed. Only crm_log_owner can take a new seal.
test('log.tripwire_catalogue_seal', async () => {
  assert.deepEqual(await problems(), [], 'clean after the migration');
  const { rows: [{ def }] } = await t.su.query("SELECT pg_get_functiondef('crm.touch_updated_at()'::regprocedure) AS def");
  await t.mig.query(`CREATE OR REPLACE FUNCTION crm.touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $f$
    BEGIN RAISE NOTICE 'planted code ran as %', current_user; NEW.updated_at := now(); RETURN NEW; END $f$`);
  await t.mig.query(`CREATE FUNCTION crm.planted() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN RETURN NEW; END $f$`);
  await t.mig.query('CREATE TRIGGER planted BEFORE UPDATE ON crm.users FOR EACH ROW EXECUTE FUNCTION crm.planted()');
  await t.mig.query('ALTER TABLE crm.users DISABLE TRIGGER a_guard');
  try {
    const trip = await problems();
    assert.ok(trip.includes('catalogue: changed function crm.touch_updated_at()'), trip.join('; '));
    assert.ok(trip.includes('catalogue: added function crm.planted()'), trip.join('; '));
    assert.ok(trip.includes('catalogue: added trigger crm.users planted'), trip.join('; '));
    assert.ok(trip.includes('catalogue: changed trigger crm.users a_guard'), trip.join('; '));
    // The deploy login cannot take a new seal to hide it.
    await assert.rejects(t.mig.query('REFRESH MATERIALIZED VIEW crm_log.catalogue_seal'), (e) => e.code === '42501');
  } finally {
    await t.su.query('DROP TRIGGER planted ON crm.users');
    await t.su.query('DROP FUNCTION crm.planted()');
    await t.su.query(def);
    await t.su.query('ALTER TABLE crm.users ENABLE TRIGGER a_guard');
  }
  assert.deepEqual(await problems(), [], 'clean again once the code is put back');

  // T4: a login lifts its own timeouts.
  for (const [login, c] of [['crm_app', t.app], ['crm_jobs', t.jobs]]) {
    await c.query(`ALTER ROLE ${login} SET statement_timeout = 0`);
    try {
      const trip = await problems();
      assert.ok(trip.includes(`catalogue: changed role_setting ${login}`), trip.join('; '));
    } finally {
      await t.su.query(`ALTER ROLE ${login} SET statement_timeout = '${login === 'crm_app' ? '10s' : '120s'}'`);
    }
  }
  await t.app.query(`ALTER ROLE crm_app IN DATABASE ${t.db.dbName} SET idle_in_transaction_session_timeout = 0`);
  try {
    assert.ok((await problems()).includes('catalogue: added role_setting crm_app in this database'));
  } finally {
    await t.su.query(`ALTER ROLE crm_app IN DATABASE ${t.db.dbName} RESET ALL`);
  }
  assert.deepEqual(await problems(), [], 'clean at the end');
});
