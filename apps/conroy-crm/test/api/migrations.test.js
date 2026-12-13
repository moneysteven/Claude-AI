// migrations.phase1_matches_schema (PHASE-1-BRIEF.md §4, §9.2; rls-proof.js section 30), plus the runner's own rules.
// Runs on a cluster of its own: loading the whole schema.sql changes cluster-wide roles.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import { startCluster, connect, connectionString } from '../helpers/cluster.js';
import { signer, sha, minute, newToken, SESSION_SQL, sessionArgs } from '../helpers/sign.js';
import { catalogue, catalogueDiff } from '../helpers/catalogue.js';
import { readSchema, cutMigrations, renderPhase1, MIGRATIONS_DIR, PHASE1_FILE } from '../../tools/cut-migrations.mjs';
import { runMigrations } from '../../tools/migrate.mjs';
import { migrationFiles, splitChecks } from '../../server/db/migrate.js';

let cluster, su;
const KEY = randomBytes(32);
before(async () => {
  cluster = await startCluster({ name: 'crm-migrations' });
  su = await connect(cluster, 'postgres', 'postgres');
});
after(async () => { await su?.end().catch(() => {}); cluster?.stop(); });

async function freshDb(name) {
  await su.query(`CREATE DATABASE ${name}`);
  return name;
}
async function loadInOneTransaction(db, sql) {
  const c = await connect(cluster, 'postgres', db);
  try { await c.query('BEGIN'); await c.query(sql); await c.query('COMMIT'); return null; }
  catch (e) { await c.query('ROLLBACK').catch(() => {}); return e; }
  finally { await c.end(); }
}

test('migrations.phase1_matches_schema', async (t) => {
  const schemaText = readSchema();
  const cut = cutMigrations(schemaText);

  await t.test('the committed 0001 is exactly the cut of schema.sql', () => {
    const committed = readFileSync(`${MIGRATIONS_DIR}/${PHASE1_FILE}`, 'utf8');
    assert.equal(committed, renderPhase1(schemaText), 'run: node tools/cut-migrations.mjs');
    assert.deepEqual(migrationFiles(), ['0001_phase1.sql']);
    assert.ok(cut.p1Count > 0 && cut.laterCount > 0);
    const [, checks] = splitChecks(committed);
    assert.match(checks, /^DO \$checks\$/, 'the file ends with the PART 14 checks');
  });

  const DB1 = await freshDb('cut_0001');
  const DBF = await freshDb('cut_full');
  await t.test('it loads alone on an empty database, in one transaction, through the real runner', async () => {
    const ran = await runMigrations({ adminUrl: connectionString(cluster, 'postgres', DB1), migratorUrl: connectionString(cluster, 'crm_migrator', DB1), assertKey: KEY.toString('base64'), log: () => {} });
    assert.deepEqual(ran, ['0001_phase1']);
    const again = await runMigrations({ adminUrl: connectionString(cluster, 'postgres', DB1), migratorUrl: connectionString(cluster, 'crm_migrator', DB1), assertKey: KEY.toString('base64'), log: () => {} });
    assert.deepEqual(again, [], 'a second run applies nothing');
    const c = await connect(cluster, 'postgres', DB1);
    try {
      assert.deepEqual((await c.query('SELECT version FROM crm.schema_migrations')).rows.map((r) => r.version), ['0001_phase1']);
    } finally { await c.end(); }
    const fullErr = await loadInOneTransaction(DBF, schemaText.replace(/^\\[^\n]*$/gm, (m) => `-- ${m}`));
    assert.equal(fullErr, null, `the whole schema.sql loads: ${fullErr?.message}`);
  });

  const c1 = await connect(cluster, 'postgres', DB1);
  const cf = await connect(cluster, 'postgres', DBF);
  try {
    await t.test('37 tables (33 in crm, 4 in crm_log) and no function body naming a later table', async () => {
      const { rows: [tabs] } = await c1.query(`SELECT count(*) FILTER (WHERE n.nspname = 'crm')::int AS crm, count(*) FILTER (WHERE n.nspname = 'crm_log')::int AS log
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname IN ('crm', 'crm_log') AND c.relkind = 'r'`);
      assert.deepEqual(tabs, { crm: 33, log: 4 });
      const all = (await cf.query(`SELECT relname FROM pg_class WHERE relnamespace = 'crm'::regnamespace AND relkind = 'r'`)).rows.map((x) => x.relname);
      const have = new Set((await c1.query(`SELECT relname FROM pg_class WHERE relnamespace = 'crm'::regnamespace AND relkind = 'r'`)).rows.map((x) => x.relname));
      const later = all.filter((x) => !have.has(x));
      assert.ok(later.includes('customers') && later.length > 10, 'the later phases add tables');
      const named = (await c1.query(`SELECT p.oid::regprocedure::text AS f, (regexp_matches(p.prosrc, 'crm\\.(' || $1 || ')\\M', 'g'))[1] AS t
        FROM pg_proc p WHERE p.pronamespace IN ('crm'::regnamespace, 'crm_log'::regnamespace)`, [later.join('|')])).rows;
      assert.deepEqual(named, []);
    });

    await t.test("its catalogue equals schema.sql's phase-1 objects; only files.scope differs (its phase-1 form)", async () => {
      const cat1 = await catalogue(c1);
      const catF = await catalogue(cf);
      assert.deepEqual(catalogueDiff(cat1, catF, true), ['differs: policy crm.files.scope']);
      const fs1 = cat1.get('policy crm.files.scope');
      assert.match(fs1.value, /attached_id IS NULL/);
      assert.doesNotMatch(fs1.value, /customers|leads|deals|sales|activities/);
    });
  } finally {
    await Promise.all([c1.end(), cf.end()]);
  }

  await t.test('sign-up works on it alone, and a file pointing at a record is refused', async () => {
    const T = randomUUID();
    const TU = randomUUID();
    const S = signer(KEY);
    const app = await connect(cluster, 'crm_app', DB1);
    try {
      await app.query('BEGIN');
      await app.query('SELECT crm.begin_signup($1,$2,$3)', [T, minute(), S.mac(app, 'signup', T)]);
      await app.query(`INSERT INTO crm.tenants (id,name,slug,signin_link,country,currency,time_zone,accent_color)
                       VALUES ($1,'Cut Cafe','cut-cafe','cut-cafe-m4kq8xrt2w','JM','JMD','America/Jamaica','#334155')`, [T]);
      await app.query(`INSERT INTO crm.users (tenant_id,id,email_norm,email,password_enc) VALUES ($1,$2,'cut@cafe.test','cut@cafe.test','v1.k1.SEALED')`, [T, TU]);
      await app.query(`INSERT INTO crm.memberships (tenant_id,user_id,full_name,access_level,is_owner) VALUES ($1,$2,'Owner','full',true)`, [T, TU]);
      await app.query('UPDATE crm.tenants SET owner_user_id = $2 WHERE id = $1', [T, TU]);
      await app.query('INSERT INTO crm.tenant_settings (tenant_id) VALUES ($1)', [T]);
      await app.query('INSERT INTO crm.tenant_plans (tenant_id) VALUES ($1)', [T]);
      await app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome) VALUES ($1,'tenant.created','success')`, [T]);
      await app.query(`INSERT INTO crm.files (tenant_id,key,purpose,content_type,bytes,sha256,created_by) VALUES ($1,$2,'logo','image/png',10,$3,$4)`,
        [T, `t/${T}/logo/cut.png`, sha('cut-logo'), TU]);
      const tok = newToken();
      await app.query(SESSION_SQL, sessionArgs(KEY, app, tok, TU, { fresh: true }));
      await app.query('COMMIT');
      await app.query('BEGIN');
      const { rows: [rc] } = await app.query('SELECT * FROM crm.begin_request($1)', [tok]);
      assert.equal(rc.status, 'ok');
      assert.equal(rc.is_owner, true);
      assert.equal(Number((await app.query(`SELECT count(*) FROM crm.files WHERE purpose = 'logo'`)).rows[0].count), 1);
      await app.query('SAVEPOINT s');
      await assert.rejects(app.query(`INSERT INTO crm.files (tenant_id,key,purpose,content_type,bytes,sha256,created_by,attached_type,attached_id)
        VALUES ($1,$2,'photo','image/jpeg',10,$3,$4,'customer',$5)`, [T, `t/${T}/photo/p.jpg`, sha('cut-photo'), TU, randomUUID()]), (e) => e.code === '42501');
      await app.query('ROLLBACK');
    } finally { await app.end(); }
  });

  await t.test('with the later statements on top, the whole catalogue equals schema.sql', async () => {
    const err = await loadInOneTransaction(DB1, cut.later);
    assert.equal(err, null, `the later statements load on top of 0001: ${err?.message}`);
    const c2 = await connect(cluster, 'postgres', DB1);
    const cf2 = await connect(cluster, 'postgres', DBF);
    try {
      assert.deepEqual(catalogueDiff(await catalogue(c2), await catalogue(cf2), false), []);
    } finally { await Promise.all([c2.end(), cf2.end()]); }
  });
});

test('migrations.non_superuser_admin', async () => {
  // A managed host's admin (CREATEROLE, CREATEDB, not a superuser) runs the same file; check (g) passes because the
  // deploy tool gives up its SET and INHERIT options before the checks, and it keeps no option it took for the run.
  await su.query('CREATE ROLE host_admin LOGIN CREATEROLE CREATEDB');
  await su.query('CREATE DATABASE hosted OWNER host_admin');
  // Roles are cluster-wide: this cluster already has them from the test above, made by the superuser. Hand them over
  // as a managed host would have them (the admin created them, so it holds ADMIN on each).
  for (const r of ['crm_owner', 'crm_auth', 'crm_log_owner', 'crm_rw', 'crm_scoped', 'crm_ai_reader', 'crm_app', 'crm_jobs', 'crm_migrator', 'crm_maint', 'crm_backup']) {
    const { rows } = await su.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [r]);
    if (rows.length) await su.query(`GRANT ${r} TO host_admin WITH ADMIN TRUE, INHERIT FALSE, SET FALSE`);
  }
  const ran = await runMigrations({ adminUrl: connectionString(cluster, 'host_admin', 'hosted'), migratorUrl: connectionString(cluster, 'crm_migrator', 'hosted'), assertKey: KEY.toString('base64'), log: () => {} });
  assert.deepEqual(ran, ['0001_phase1']);
  const { rows } = await su.query(`SELECT g.rolname FROM pg_auth_members m JOIN pg_roles g ON g.oid = m.roleid JOIN pg_roles r ON r.oid = m.member
    WHERE r.rolname = 'host_admin' AND (m.set_option OR m.inherit_option)`);
  assert.deepEqual(rows, [], 'the admin keeps no SET or INHERIT option on any CRM role');
  const jobs = await connect(cluster, 'crm_jobs', 'hosted');
  try {
    assert.deepEqual((await jobs.query('SELECT * FROM crm_log.integrity_check()')).rows, [], 'the tripwire is clean');
  } finally { await jobs.end(); }
});
