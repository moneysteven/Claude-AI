// The job scheduler (PHASE-1-BRIEF.md §3, ARCHITECTURE.md §6). One server instance at a time leads (a session-level
// advisory lock held on a connection of its own, as crm_jobs) and runs the timed jobs; any instance may "kick" a job
// to run at once (the mail sender after a request queued an email), which is safe because the jobs claim their work
// with FOR UPDATE SKIP LOCKED. Each job runs each business in its own transaction (tx.withJob), so a job never sees
// two businesses at once.
//   jobs: [{ name, everyMs, firstMs, run(arg) }]   run(arg): arg is the kicked business id, or undefined for all
//
// No leader (finding T5): advisory locks are shared by every login of the database, so another login (crm_app, say)
// can take the lock and hold it; then no instance leads, and the anchors, the tripwire and the mail sender stop
// without a sound. Each instance that cannot lead therefore looks at who holds the lock. Anything but a crm_jobs
// leader connection, for noLeaderAlertMs (5 minutes) or more, is a platform alert (an error line in the server log
// and, through onNoLeader, a platform-log line), repeated every noLeaderAlertMs while it lasts.
export const LEADER_LOCK = 727274_01;
export const LEADER_APP = 'conroy-crm-jobs-leader';
export const NO_LEADER_ALERT_MS = 5 * 60_000;

// Who holds the leader lock in this database (a bigint key below 2^32: classid 0, objid the key, objsubid 1).
const HOLDER_SQL = `SELECT a.usename AS role, a.application_name AS app
  FROM pg_catalog.pg_locks l LEFT JOIN pg_catalog.pg_stat_activity a ON a.pid = l.pid
  WHERE l.locktype = 'advisory' AND l.granted AND l.classid = 0 AND l.objid = $1::oid AND l.objsubid = 1
    AND l.database = (SELECT oid FROM pg_catalog.pg_database WHERE datname = current_database())
  LIMIT 1`;

export function createScheduler({ pools, logger, jobs, retryLeadMs = 15_000, noLeaderAlertMs = NO_LEADER_ALERT_MS, onNoLeader = null, now = () => Date.now() }) {
  const byName = new Map(jobs.map((j) => [j.name, j]));
  const state = new Map(jobs.map((j) => [j.name, { running: null, again: false, kicked: new Set(), all: false }]));
  const timers = new Set();
  let leaderClient = null;
  let leading = false;
  let stopped = false;
  let strangerSince = null;   // when another login was first seen holding the lock
  let lastAlert = null;

  function later(fn, ms) {
    const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
    t.unref?.();
    timers.add(t);
    return t;
  }

  // Runs a job; a kick while it runs makes it run once more afterwards (for the businesses kicked meanwhile).
  function runJob(name, arg) {
    const job = byName.get(name);
    const st = state.get(name);
    if (!job || stopped) return Promise.resolve();
    if (arg) st.kicked.add(arg); else st.all = true;
    if (st.running) { st.again = true; return st.running; }
    st.running = (async () => {
      do {
        st.again = false;
        const all = st.all;
        const kicked = [...st.kicked];
        st.all = false;
        st.kicked.clear();
        try {
          if (all) await job.run();
          else for (const t of kicked) await job.run(t);
        } catch (e) {
          logger.error('job failed', { job: name, error: String(e?.message || e).slice(0, 300) });
        }
      } while (st.again && !stopped);
      st.running = null;
    })();
    return st.running;
  }

  function schedule(job) {
    const tick = () => {
      if (stopped || !leading) return;
      runJob(job.name).finally(() => { if (!stopped && leading) later(tick, job.everyMs); });
    };
    later(tick, job.firstMs ?? job.everyMs);
  }

  // Called when this instance could not take the lock: is someone who can do the work holding it?
  async function watchLeader() {
    const { rows: [h] } = await leaderClient.query(HOLDER_SQL, [String(LEADER_LOCK)]);
    if (!h || (h.role === 'crm_jobs' && h.app === LEADER_APP)) { strangerSince = null; lastAlert = null; return; }
    const t = now();
    if (strangerSince === null) strangerSince = t;
    if (t - strangerSince < noLeaderAlertMs || (lastAlert !== null && t - lastAlert < noLeaderAlertMs)) return;
    lastAlert = t;
    const detail = { holder: String(h.role || 'unknown').slice(0, 63), minutes: Math.floor((t - strangerSince) / 60_000) };
    logger.error('platform alert: no job leader', detail);
    try { await onNoLeader?.(detail); } catch (e) { logger.warn('jobs: could not record the alert', { error: String(e?.message || e).slice(0, 200) }); }
  }

  async function tryLead() {
    if (stopped || leading) return;
    try {
      if (!leaderClient) {
        leaderClient = pools.jobsClient();
        leaderClient.on('error', () => { leading = false; leaderClient = null; if (!stopped) later(tryLead, retryLeadMs); });
        await leaderClient.connect();
      }
      const { rows: [r] } = await leaderClient.query('SELECT pg_try_advisory_lock($1) AS ok', [LEADER_LOCK]);
      if (r.ok && !stopped) {
        leading = true;
        strangerSince = null;
        logger.info('jobs: leading', {});
        for (const j of jobs) schedule(j);
        return;
      }
      if (!stopped) await watchLeader();
    } catch (e) {
      logger.warn('jobs: could not take the lead', { error: String(e?.message || e).slice(0, 200) });
      try { await leaderClient?.end(); } catch { /* gone */ }
      leaderClient = null;
    }
    if (!stopped) later(tryLead, retryLeadMs);
  }

  return Object.freeze({
    start() { stopped = false; return tryLead(); },
    kick(name, tenantId) { return runJob(name, tenantId); },
    // Runs a job to the end now (tests and tools).
    runNow(name, tenantId) { return runJob(name, tenantId); },
    get leading() { return leading; },
    async stop() {
      stopped = true;
      for (const t of timers) clearTimeout(t);
      timers.clear();
      await Promise.allSettled([...state.values()].map((s) => s.running).filter(Boolean));
      leading = false;
      if (leaderClient) { try { await leaderClient.end(); } catch { /* gone */ } leaderClient = null; }
    },
  });
}

// Every business, for jobs that visit each one (crm_jobs may read the registry: ids and status only).
export async function eachTenant(pools, fn) {
  const { rows } = await pools.jobs.query('SELECT tenant_id FROM crm.tenant_registry ORDER BY tenant_id');
  for (const r of rows) await fn(r.tenant_id);
  return rows.length;
}
