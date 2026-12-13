// Two pools: crm_app for web requests and crm_jobs for background jobs, plus dedicated LISTEN and job-leader connections
// (PHASE-1-BRIEF.md §3). TLS verify-full comes from the connection string (config refuses anything else in
// production). Timeouts are the roles' own (schema.sql PART 0): the pools do not override them.
// Each checkout keeps one backend for its whole transaction, which the sealed context and the pid-bound statements
// need: connect directly or through a session-mode pooler, never a transaction-mode one.
import pg from 'pg';

function poolConfig(connectionString, applicationName, max) {
  return {
    connectionString,
    application_name: applicationName,
    max,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    allowExitOnIdle: false,
  };
}

export function createPools({ databaseUrl, jobsDatabaseUrl }, { webMax = 10, jobsMax = 3 } = {}) {
  const web = new pg.Pool(poolConfig(databaseUrl, 'conroy-crm-web', webMax));
  const jobs = new pg.Pool(poolConfig(jobsDatabaseUrl, 'conroy-crm-jobs', jobsMax));
  // An idle client that errors (database restart) is dropped by the pool; this keeps the process alive.
  web.on('error', () => {});
  jobs.on('error', () => {});
  return {
    web,
    jobs,
    // A crm_jobs connection of its own for the scheduler's leader lock (jobs/scheduler.js); the caller ends it.
    jobsClient() {
      const c = new pg.Client({ connectionString: jobsDatabaseUrl, application_name: 'conroy-crm-jobs-leader' });
      c.on('error', () => {});
      return c;
    },
    // A connection of its own for LISTEN crm_events (events/listen.js); the caller ends it.
    listenClient() {
      const c = new pg.Client({ connectionString: databaseUrl, application_name: 'conroy-crm-listen' });
      c.on('error', () => {});
      return c;
    },
    async end() { await Promise.allSettled([web.end(), jobs.end()]); },
  };
}
