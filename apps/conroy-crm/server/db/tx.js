// The data layer's three ways into the database (PHASE-1-BRIEF.md §2, ARCHITECTURE.md §2):
//   withRequest(cookie, mode, fn)        a signed-in request: one transaction that starts with
//                                        crm.begin_request(cookie, mode); fn(client, ctx) runs inside it
//   withSigned(purpose, payload, fn)     the public entry points: fn(client, [minute, mac], sign) where
//                                        sign(purpose, payload) signs more statements for the same connection
//   withJob(tenantId, job, fn)           a job, as crm_jobs, for one business: crm.begin_job first
// The sealed context lives only inside the transaction, so a pooled connection keeps nothing after COMMIT/ROLLBACK.
import { HttpError } from '../http/errors.js';
import { freezeCtx, preauthCtx } from '../auth/context.js';
import { audit } from '../audit/log.js';

const ENDED = { timed_out: 'authn.timeout', expired: 'authn.timeout', ended: 'authn.session_ended' };

async function inTransaction(pool, fn) {
  const c = await pool.connect();
  let done = false, broken = false;
  try {
    await c.query('BEGIN');
    const out = await fn(c, async () => { await c.query('COMMIT'); done = true; });
    if (!done) { await c.query('COMMIT'); done = true; }
    return out;
  } catch (e) {
    if (!done) await c.query('ROLLBACK').catch(() => { broken = true; });
    throw e;
  } finally {
    c.release(broken);
  }
}

export function createTx({ pools, assertion }) {
  if (!pools?.web || !pools?.jobs) throw new Error('createTx needs the web and jobs pools');
  if (typeof assertion !== 'function') throw new Error('createTx needs assertion()');

  // extra: { requestId, ip, userAgent } for the ctx and the log rows.
  async function withRequest(cookie, mode, fn, extra = {}) {
    if (mode !== 'active' && mode !== 'passive') throw new Error('mode must be active or passive');
    return inTransaction(pools.web, async (c, commit) => {
      const { rows: [s] } = await c.query('SELECT * FROM crm.begin_request($1, $2)', [cookie ?? null, mode]);
      if (s.status !== 'ok' && s.status !== 'restricted') {
        // The database already deleted the session (idle time, 12 hours, paused or closed). Log it under the
        // pre-sign-in context it sealed, and commit so the deletion and the log row stay.
        if (s.tenant_id && ENDED[s.status]) {
          await audit(c, preauthCtx(s, extra), ENDED[s.status], null, { detail: { reason: s.status } });
        }
        await commit();
        const e = new HttpError(s.status === 'ended' ? 'paused' : 'signed_out');
        e.sessionStatus = s.status;
        throw e;
      }
      return fn(c, freezeCtx(s, extra));
    });
  }

  async function withSigned(purpose, payload, fn) {
    return inTransaction(pools.web, async (c) => {
      const sign = (p, pl) => assertion(c, p, pl);
      return fn(c, purpose ? sign(purpose, payload) : null, sign);
    });
  }

  async function withJob(tenantId, job, fn) {
    return inTransaction(pools.jobs, async (c) => {
      const [minute, mac] = assertion(c, 'job', `${tenantId}|${job}`);
      await c.query('SELECT crm.begin_job($1, $2, $3, $4)', [tenantId, job, minute, mac]);
      return fn(c);
    });
  }

  return Object.freeze({ withRequest, withSigned, withJob, pools });
}
