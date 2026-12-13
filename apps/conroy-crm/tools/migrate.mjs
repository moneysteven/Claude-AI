#!/usr/bin/env node
// Deploy migrations (PHASE-1-BRIEF.md §3). Runs every pending server/db/migrations/NNNN_*.sql as the admin role
// (ADMIN_DATABASE_URL), each in one transaction, then loads CRM_DB_ASSERT_KEY into the database as crm_migrator
// (MIGRATION_DATABASE_URL) when a migration ran or --set-assert-key is given.
//
// On a host whose admin is not a superuser (Supabase), the admin needs SET (to switch) and INHERIT (to grant on objects
// those roles own) on the roles the migration works through. For the run it creates roles with
// createrole_self_grant = 'set, inherit' and grants itself both on CRM roles that already exist; just before each file's
// PART 14 checks it gives them up on crm_auth and crm_log_owner (check (g)), inside the same transaction, and after the
// last file it gives them up on every CRM role. It keeps only the ADMIN option PostgreSQL gave it when it created them.
import pg from 'pg';
import { migrate } from '../server/db/migrate.js';

const LOCKED_ROLES = ['crm_auth', 'crm_log_owner'];
const SWITCHED_ROLES = ['crm_owner', 'crm_auth', 'crm_log_owner'];
const ALL_ROLES = [...SWITCHED_ROLES, 'crm_rw', 'crm_scoped', 'crm_ai_reader', 'crm_app', 'crm_jobs', 'crm_migrator', 'crm_maint', 'crm_backup'];

function fail(msg) {
  process.stderr.write(`migrate: ${msg}\n`);
  process.exit(1);
}

export async function runMigrations({ adminUrl, migratorUrl, assertKey, setKey = false, log = (m) => process.stdout.write(`${m}\n`) }) {
  if (!adminUrl) throw new Error('ADMIN_DATABASE_URL is missing');
  const probe = new pg.Client({ connectionString: adminUrl, application_name: 'conroy-crm-migrate' });
  await probe.connect();
  let superuser;
  try {
    ({ rows: [{ superuser }] } = await probe.query('SELECT rolsuper AS superuser FROM pg_roles WHERE rolname = current_user'));
  } finally { await probe.end(); }

  const connect = async () => {
    const c = new pg.Client({ connectionString: adminUrl, application_name: 'conroy-crm-migrate' });
    await c.connect();
    if (!superuser) {
      await c.query("SET createrole_self_grant = 'set, inherit'");
      // Every CRM role that exists already (a later migration): the checks at the end of each file also run the
      // tripwire, which only crm_jobs may execute.
      for (const r of ALL_ROLES) {
        const { rows: [x] } = await c.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [r]);
        if (x) await c.query(`GRANT ${r} TO CURRENT_USER WITH SET TRUE, INHERIT TRUE`);
      }
    }
    return c;
  };
  const giveUp = async (c, roles) => {
    for (const r of roles) {
      const { rows: [x] } = await c.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [r]);
      if (x) {
        await c.query(`REVOKE SET OPTION FOR ${r} FROM CURRENT_USER`);
        await c.query(`REVOKE INHERIT OPTION FOR ${r} FROM CURRENT_USER`);
      }
    }
  };
  const beforeChecks = superuser ? null : (c) => giveUp(c, LOCKED_ROLES);
  let ran;
  try {
    ran = await migrate({ connect, log, beforeChecks });
  } finally {
    if (!superuser) {
      const c = new pg.Client({ connectionString: adminUrl, application_name: 'conroy-crm-migrate' });
      await c.connect();
      try { await giveUp(c, ALL_ROLES); } finally { await c.end(); }
    }
  }
  if (!ran.length) log('nothing to do: the database is up to date');

  if (ran.length || setKey) {
    if (!migratorUrl) throw new Error('MIGRATION_DATABASE_URL is missing (needed to load the statement key)');
    const key = Buffer.from(assertKey || '', 'base64');
    if (key.length < 32) throw new Error('CRM_DB_ASSERT_KEY must be at least 32 bytes, base64');
    const m = new pg.Client({ connectionString: migratorUrl, application_name: 'conroy-crm-migrate' });
    await m.connect();
    try {
      const { rows: [{ u }] } = await m.query('SELECT current_user AS u');
      if (u !== 'crm_migrator') throw new Error(`MIGRATION_DATABASE_URL must be the crm_migrator login, not ${u}`);
      await m.query('SELECT crm_log.set_assert_key($1)', [key]);
      log('statement key loaded');
    } finally { await m.end(); }
  }
  return ran;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const env = process.env;
  runMigrations({
    adminUrl: env.ADMIN_DATABASE_URL,
    migratorUrl: env.MIGRATION_DATABASE_URL,
    assertKey: env.CRM_DB_ASSERT_KEY,
    setKey: process.argv.includes('--set-assert-key'),
  }).catch((e) => fail(e.message));
}
