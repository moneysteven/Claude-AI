#!/usr/bin/env node
// A throwaway PostgreSQL for local runs (PHASE-1-BRIEF.md §3): starts a cluster of the host's major version as the
// postgres OS user on a private port, creates a database migrated by the admin role with a fresh statement key, and
// prints the connection strings for the server. Ctrl-C stops the cluster and deletes its data directory.
//   node tools/pg-test-cluster.js            start, print the variables, wait
import { randomBytes } from 'node:crypto';
import { testDatabase } from '../test/helpers/cluster.js';

const key = randomBytes(32);
const db = await testDatabase({ ownCluster: true, key });
const out = {
  DATABASE_URL: db.url('crm_app'),
  JOBS_DATABASE_URL: db.url('crm_jobs'),
  MIGRATION_DATABASE_URL: db.url('crm_migrator'),
  MAINT_DATABASE_URL: db.url('crm_maint'),
  ADMIN_DATABASE_URL: db.url('postgres'),
  CRM_DB_ASSERT_KEY: key.toString('base64'),
};
for (const [k, v] of Object.entries(out)) process.stdout.write(`${k}=${v}\n`);
process.stdout.write('# PostgreSQL is running. Press Ctrl-C to stop it and delete its data.\n');
let closing = false;
const stop = async () => {
  if (closing) return;
  closing = true;
  await db.close();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
setInterval(() => {}, 1 << 30);
