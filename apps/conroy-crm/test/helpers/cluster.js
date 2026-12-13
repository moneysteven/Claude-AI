// A throwaway PostgreSQL cluster of the host's major version (16 or later) for tests (PHASE-1-BRIEF.md §3, §9).
// PostgreSQL refuses to run as root, so when the tests run as root the cluster runs as the postgres OS user with its
// data under /var/lib/postgresql/<unique name>; otherwise it runs as the current user in the temp directory. It
// listens on 127.0.0.1 on a free private port (trust authentication for local test roles only) and is deleted after.
//
// startCluster()   -> { host, port, major, dataDir, stop() }
// testDatabase()   -> a fresh database in the shared cluster (CRM_TEST_PG_PORT, started by tools/run-tests.mjs) or in
//                     a cluster of its own, migrated by the admin role with the server's migration runner, with a new
//                     assert key loaded by crm_migrator.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync, mkdtempSync, chmodSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { runMigrations } from '../../tools/migrate.mjs';

const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;

export function pgBinDir() {
  if (process.env.PG_BIN) return process.env.PG_BIN;
  const base = '/usr/lib/postgresql';
  if (existsSync(base)) {
    const majors = readdirSync(base).filter((d) => /^\d+$/.test(d) && existsSync(join(base, d, 'bin', 'postgres'))).map(Number).sort((a, b) => b - a);
    if (majors.length) return join(base, String(majors[0]), 'bin');
  }
  try { return execFileSync('pg_config', ['--bindir'], { encoding: 'utf8' }).trim(); } catch { /* fall through */ }
  throw new Error('PostgreSQL 16 or later is needed for the tests (set PG_BIN to its bin directory)');
}

function quote(s) { return `'${String(s).replace(/'/g, "'\\''")}'`; }

// Runs a PostgreSQL program as the postgres OS user when we are root, else as ourselves.
function runPg(bin, args, opts = {}) {
  if (isRoot) {
    const cmd = [bin, ...args].map(quote).join(' ');
    return execFileSync('su', ['postgres', '-s', '/bin/sh', '-c', cmd], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts });
  }
  return execFileSync(bin, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts });
}

async function portIsFree(port) {
  return new Promise((resolve) => {
    const srv = createServer();
    srv.once('error', () => resolve(false));
    srv.listen(port, '127.0.0.1', () => srv.close(() => resolve(true)));
  });
}

async function freePort() {
  for (let i = 0; i < 50; i++) {
    const port = 41000 + Math.floor(Math.random() * 18000);
    if (await portIsFree(port)) return port;
  }
  throw new Error('no free port for the test cluster');
}

export async function startCluster({ name = 'crm-test' } = {}) {
  const bin = pgBinDir();
  const version = runPg(join(bin, 'postgres'), ['--version']);
  const major = Number(/(\d+)(?:\.\d+)?/.exec(version.replace(/^[^\d]*/, ''))[1]);
  if (!(major >= 16)) throw new Error(`PostgreSQL 16 or later is needed; found ${version.trim()}`);
  const unique = `${name}-${process.pid}-${randomBytes(4).toString('hex')}`;
  let dataDir;
  if (isRoot) dataDir = `/var/lib/postgresql/${unique}`;
  else { const base = mkdtempSync(join(tmpdir(), 'crm-pg-')); chmodSync(base, 0o700); dataDir = join(base, 'data'); }
  runPg(join(bin, 'initdb'), ['-D', dataDir, '-U', 'postgres', '--auth=trust', '--encoding=UTF8', '--locale=C',
    '--no-sync', '--no-instructions']);
  let port, started = false;
  for (let attempt = 0; attempt < 5 && !started; attempt++) {
    port = await freePort();
    const opts = [`-p ${port}`, '-c listen_addresses=127.0.0.1', `-c unix_socket_directories=${dataDir}`,
      '-c fsync=off', '-c synchronous_commit=off', '-c full_page_writes=off', '-c max_connections=200',
      '-c shared_buffers=64MB', '-c log_min_messages=fatal', '-c timezone=UTC'].join(' ');
    try {
      runPg(join(bin, 'pg_ctl'), ['-D', dataDir, '-w', '-t', '60', '-l', join(dataDir, 'server.log'), '-o', opts, 'start']);
      started = true;
    } catch (e) {
      if (attempt === 4) { rmSync(isRoot ? dataDir : join(dataDir, '..'), { recursive: true, force: true }); throw e; }
    }
  }
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    try { runPg(join(bin, 'pg_ctl'), ['-D', dataDir, '-m', 'immediate', '-w', 'stop']); } catch { /* already down */ }
    rmSync(isRoot ? dataDir : join(dataDir, '..'), { recursive: true, force: true });
  };
  return { host: '127.0.0.1', port, major, dataDir, stop };
}

export function connectionString({ host, port }, user, database) {
  return `postgres://${encodeURIComponent(user)}@${host}:${port}/${encodeURIComponent(database)}?sslmode=disable`;
}

export async function connect(cluster, user, database) {
  const c = new pg.Client({ connectionString: connectionString(cluster, user, database), application_name: 'crm-test' });
  await c.connect();
  c.pid = c.processID;
  return c;
}

function sharedCluster() {
  const port = Number(process.env.CRM_TEST_PG_PORT);
  if (!port) return null;
  return { host: process.env.CRM_TEST_PG_HOST || '127.0.0.1', port, major: Number(process.env.CRM_TEST_PG_MAJOR || 0), stop: () => {} };
}

// ownCluster: true for tests that change cluster-wide things (role memberships, role flags), so they never disturb
// other test files running at the same time. migrate: false gives an empty database.
export async function testDatabase({ ownCluster = false, migrate: doMigrate = true, key = randomBytes(32) } = {}) {
  let cluster = ownCluster ? null : sharedCluster();
  let own = false;
  if (!cluster) { cluster = await startCluster({ name: 'crm-test-own' }); own = true; }
  const dbName = `crm_t_${randomBytes(6).toString('hex')}`;
  // Migrations change cluster-wide roles (CREATE ROLE, ALTER ROLE ... SET), which clash when two test files migrate
  // at the same moment, so they take turns: an advisory lock in the "postgres" database is cluster-wide for them.
  const admin = await connect(cluster, 'postgres', 'postgres');
  let failed = null;
  try {
    await admin.query('SELECT pg_advisory_lock(727274)');
    await admin.query(`CREATE DATABASE ${dbName}`);
    if (doMigrate) {
      // The real deploy tool: the admin role runs the migrations, crm_migrator loads the statement key.
      await runMigrations({
        adminUrl: connectionString(cluster, 'postgres', dbName),
        migratorUrl: connectionString(cluster, 'crm_migrator', dbName),
        assertKey: key.toString('base64'),
        log: () => {},
      });
    }
  } catch (e) {
    failed = e;
  } finally {
    await admin.query('SELECT pg_advisory_unlock(727274)').catch(() => {});
    await admin.end();
  }
  if (failed) {
    // A migration that fails must not leave this file's own cluster running behind it.
    if (own) cluster.stop();
    throw failed;
  }
  const clients = new Set();
  const db = {
    cluster, dbName, key, host: cluster.host, port: cluster.port,
    url: (user) => connectionString(cluster, user, dbName),
    async connect(user, database = dbName) {
      const c = await connect(cluster, user, database);
      clients.add(c);
      c.on('end', () => clients.delete(c));
      return c;
    },
    async close() {
      await Promise.allSettled([...clients].map((c) => c.end()));
      try {
        const a = await connect(cluster, 'postgres', 'postgres');
        try { await a.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`); } finally { await a.end(); }
      } catch { /* cluster already gone */ }
      if (own) cluster.stop();
    },
  };
  return db;
}
