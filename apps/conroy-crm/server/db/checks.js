// Boot checks (PHASE-1-BRIEF.md §3, ARCHITECTURE.md §15): the server refuses to start unless
//   - PostgreSQL is 16 or later
//   - DATABASE_URL is the crm_app login and JOBS_DATABASE_URL the crm_jobs login, neither superuser, BYPASSRLS,
//     CREATEROLE or CREATEDB, and neither able to act as crm_owner, crm_auth or crm_log_owner
//   - every table the migrations create exists (the web login cannot read schema_migrations, but it can see tables)
//   - CRM_DB_ASSERT_KEY is the key loaded in the database (a signed statement is accepted; nothing is kept)
//   - the tripwire, crm_log.integrity_check(), finds nothing
// Each failure is a BootError with a plain reason; nothing secret is in it.
import { randomUUID } from 'node:crypto';
import { expectedTables } from './migrate.js';

export class BootError extends Error {
  constructor(message) { super(message); this.name = 'BootError'; }
}

const ROLE_SQL = `SELECT current_user AS name, r.rolsuper, r.rolbypassrls, r.rolcreaterole, r.rolcreatedb,
    pg_has_role(current_user, 'crm_owner', 'USAGE') OR pg_has_role(current_user, 'crm_owner', 'SET') AS owner,
    pg_has_role(current_user, 'crm_auth', 'USAGE') OR pg_has_role(current_user, 'crm_auth', 'SET') AS auth,
    pg_has_role(current_user, 'crm_log_owner', 'USAGE') OR pg_has_role(current_user, 'crm_log_owner', 'SET') AS log_owner
  FROM pg_roles r WHERE r.rolname = current_user`;

export async function checkRole(pool, expected) {
  const { rows: [r] } = await pool.query(ROLE_SQL);
  if (!r || r.name !== expected) throw new BootError(`the ${expected === 'crm_app' ? 'DATABASE_URL' : 'JOBS_DATABASE_URL'} login must be ${expected}, not ${r ? r.name : 'unknown'}`);
  const flags = ['rolsuper', 'rolbypassrls', 'rolcreaterole', 'rolcreatedb'].filter((f) => r[f]);
  if (flags.length) throw new BootError(`${expected} must not have ${flags.join(', ')}`);
  for (const [k, role] of [['owner', 'crm_owner'], ['auth', 'crm_auth'], ['log_owner', 'crm_log_owner']]) {
    if (r[k]) throw new BootError(`${expected} must not be able to act as ${role}`);
  }
}

export async function checkVersion(pool) {
  const { rows: [{ v }] } = await pool.query("SELECT current_setting('server_version_num')::int AS v");
  if (v < 160000) throw new BootError('PostgreSQL 16 or later is needed');
  return v;
}

export async function checkTables(pool, tables = expectedTables()) {
  const { rows } = await pool.query('SELECT t FROM unnest($1::text[]) AS t WHERE to_regclass(t) IS NULL', [tables]);
  if (rows.length) throw new BootError(`the database is missing tables (run the migrations first): ${rows.slice(0, 5).map((r) => r.t).join(', ')}`);
}

// A sign-up statement for a made-up business id, checked and rolled back: crm.begin_signup calls
// crm_log.check_assertion, which only accepts it when the database holds the same key.
export async function checkAssertKey(pool, assertion) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const id = randomUUID();
    const [minute, mac] = assertion(c, 'signup', id);
    try {
      await c.query('SELECT crm.begin_signup($1, $2, $3)', [id, minute, mac]);
    } catch (e) {
      if (e.code === '42501') throw new BootError('CRM_DB_ASSERT_KEY does not match the key loaded in the database (run the migrate step with --set-assert-key)');
      throw e;
    }
  } finally {
    await c.query('ROLLBACK').catch(() => {});
    c.release();
  }
}

export async function checkTripwire(jobsPool) {
  const { rows } = await jobsPool.query('SELECT problem FROM crm_log.integrity_check()');
  if (rows.length) throw new BootError(`the database's protections are not all in place: ${rows.map((r) => r.problem).join('; ')}`);
}

export async function runBootChecks({ pools, assertion }) {
  await checkVersion(pools.web);
  await checkRole(pools.web, 'crm_app');
  await checkRole(pools.jobs, 'crm_jobs');
  await checkTables(pools.web);
  await checkAssertKey(pools.web, assertion);
  await checkTripwire(pools.jobs);
}
