// Migration runner (PHASE-1-BRIEF.md §3): applies server/db/migrations/NNNN_*.sql in order, each in one transaction
// on its own connection, and records it in crm.schema_migrations in that same transaction. A file that fails leaves
// nothing behind. Run as the admin role (tools/migrate.mjs); the web and job logins cannot read the table.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

export const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), 'migrations');
const FILE = /^(\d{4})_[a-z0-9_]+\.sql$/;

export function migrationFiles(dir = MIGRATIONS_DIR) {
  const files = readdirSync(dir).filter((f) => FILE.test(f)).sort();
  files.forEach((f, i) => {
    if (Number(FILE.exec(f)[1]) !== i + 1) throw new Error(`migrations must be numbered 0001, 0002, ... without gaps (${f})`);
  });
  return files;
}

// The tables every migration file creates, for the server's boot check (the web login cannot read schema_migrations,
// but it can see whether each table exists).
export function expectedTables(dir = MIGRATIONS_DIR) {
  const names = new Set();
  for (const f of migrationFiles(dir)) {
    for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/^CREATE TABLE (crm(?:_log)?\.[a-z_]+)/gm)) names.add(m[1]);
  }
  return [...names].sort();
}

async function applied(client) {
  const { rows: [r] } = await client.query("SELECT to_regclass('crm.schema_migrations') IS NOT NULL AS ok");
  if (!r.ok) return new Set();
  return new Set((await client.query('SELECT version FROM crm.schema_migrations')).rows.map((x) => x.version));
}

// Each file ends with its PART 14 self-checks (a DO $checks$ block). beforeChecks(client), when given, runs inside the
// same transaction just before them: on a host whose admin is not a superuser, tools/migrate.mjs uses it to give up
// the SET option on crm_auth and crm_log_owner it took for the run, so check (g) sees the roles as they will stay.
const CHECKS = /\nDO \$checks\$/;

export function splitChecks(sql) {
  const m = CHECKS.exec(sql);
  return m ? [sql.slice(0, m.index + 1), sql.slice(m.index + 1)] : [sql, ''];
}

// connect: () => a new connected pg.Client (as the admin role). Returns the versions it applied.
export async function migrate({ connect, connectionString, dir = MIGRATIONS_DIR, log = () => {}, beforeChecks = null } = {}) {
  const open = connect || (async () => { const c = new pg.Client({ connectionString, application_name: 'conroy-crm-migrate' }); await c.connect(); return c; });
  const first = await open();
  let done;
  try { done = await applied(first); } finally { await first.end(); }
  const ran = [];
  for (const f of migrationFiles(dir)) {
    const version = f.replace(/\.sql$/, '');
    if (done.has(version)) continue;
    const sql = readFileSync(join(dir, f), 'utf8');
    const c = await open();
    try {
      const [body, checks] = splitChecks(sql);
      await c.query('BEGIN');
      await c.query(body);
      await c.query('RESET ROLE');
      if (beforeChecks) await beforeChecks(c);
      if (checks) await c.query(checks);
      await c.query('INSERT INTO crm.schema_migrations (version) VALUES ($1)', [version]);
      await c.query('COMMIT');
      ran.push(version);
      log(`applied ${version}`);
    } catch (e) {
      await c.query('ROLLBACK').catch(() => {});
      e.message = `migration ${version} failed: ${e.message}`;
      throw e;
    } finally {
      await c.end();
    }
  }
  return ran;
}
