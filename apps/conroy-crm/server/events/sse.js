// Live changes (PHASE-1-BRIEF.md §5.2 GET /api/events, build step 6; API.md §2.6; ARCHITECTURE.md §6.1).
// Each open page keeps one Server-Sent Events stream. The hub keeps them by business, and passes on what the
// database announced (events/listen.js) to that business's streams only:
//   brand {v}      the name, logo or colour changed: the page fetches /api/brand and repaints, with no reload
//   rules {}       the business's access rules changed: the page reloads its session
//   settings {}    the business's country, currency or time zone changed: the page reloads its session
//   access {}      this person's access level or status changed (sent to that person's streams only)
//   signed_out {}  this session ended (signed out in another tab, timed out, paused): the page shows "signed out"
//                  and the stream closes at once
// Events carry ids and versions only; the page asks the normal routes for anything else, so every rule still applies.
//
// A stream is opened like any passive request (crm.begin_request(cookie, 'passive'): it never counts as activity),
// then the transaction ends: the stream holds no database connection. Once a minute it checks the session again the
// same way, which also catches anything missed while the LISTEN connection was down.
//
// Limits: 3 streams per session, 1,000 per business, 200 per address, 10,000 in the whole process. When the process
// is full, a business asking for its first streams gets room by closing one stream of the business holding the most
// (whose page simply tries again later), so one business can never cut every other business off live changes
// (finding T2: before, one business could hold all 10,000 and everyone else got 429).
import { HttpError } from '../http/errors.js';
import { reply } from '../http/server.js';

export const MAX_STREAMS_PER_SESSION = 3;
export const MAX_STREAMS_PER_TENANT = 1_000;
export const MAX_STREAMS_PER_ADDRESS = 200;
const MAX_STREAMS = 10_000;

const frame = (event, data) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

export function createEventHub({
  tx, logger, recheckMs = 60_000, heartbeatMs = 25_000, maxPerSession = MAX_STREAMS_PER_SESSION,
  maxPerTenant = MAX_STREAMS_PER_TENANT, maxPerAddress = MAX_STREAMS_PER_ADDRESS, maxStreams = MAX_STREAMS,
}) {
  const byTenant = new Map();     // tenant id → Set of open streams
  const bySession = new Map();    // session ref → number of streams (reserved or open)
  const tenantCount = new Map();  // tenant id → number of streams (reserved or open)
  const addressCount = new Map(); // client address → number of streams (reserved or open)
  let total = 0;
  let closing = false;

  const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  const dec = (m, k) => { const n = (m.get(k) || 1) - 1; if (n <= 0) m.delete(k); else m.set(k, n); };

  // Room for one more stream of this business when the process is full: one open stream of the business holding the
  // most closes, if that business holds more than this one would after opening.
  function makeRoom(tenantId) {
    let top = null, topN = 0;
    for (const [id, n] of tenantCount) if (n > topN) { top = id; topN = n; }
    if (!top || top === tenantId || topN <= (tenantCount.get(tenantId) || 0) + 1) return false;
    const victim = byTenant.get(top)?.values().next().value;
    if (!victim) return false;
    victim.giveBack();
    end(victim);
    return total < maxStreams;
  }

  function reserve(ref, tenantId, address) {
    if (closing) return false;
    if ((bySession.get(ref) || 0) >= maxPerSession) return false;
    if ((tenantCount.get(tenantId) || 0) >= maxPerTenant) return false;
    if ((addressCount.get(address) || 0) >= maxPerAddress) return false;
    if (total >= maxStreams && !makeRoom(tenantId)) return false;
    inc(bySession, ref);
    inc(tenantCount, tenantId);
    inc(addressCount, address);
    total++;
    return true;
  }
  function release(ref, tenantId, address) {
    dec(bySession, ref);
    dec(tenantCount, tenantId);
    dec(addressCount, address);
    total = Math.max(0, total - 1);
  }

  function write(st, text) {
    if (st.ended) return;
    try { st.res.write(text); } catch { end(st); }
  }

  function end(st, event) {
    if (st.ended) return;
    if (event) { try { st.res.write(frame(event, {})); } catch { /* gone */ } }
    st.ended = true;
    clearInterval(st.heartbeat);
    clearTimeout(st.recheck);
    const set = byTenant.get(st.tenantId);
    if (set) { set.delete(st); if (!set.size) byTenant.delete(st.tenantId); }
    try { st.res.end(); } catch { /* gone */ }
  }

  // Checks the session again (passive: never counts as activity) and catches up on a missed brand change.
  async function recheck(st) {
    if (st.ended) return;
    try {
      const v = await tx.withRequest(st.cookie, 'passive', async (c, ctx) => {
        if (ctx.status !== 'ok' || ctx.tenantId !== st.tenantId || ctx.sessionRef !== st.sessionRef) {
          const e = new Error('session changed');
          e.sessionStatus = 'changed';
          throw e;
        }
        return ctx.brandVersion;
      });
      if (v > st.v) { st.v = v; write(st, frame('brand', { v })); }
    } catch (e) {
      if (e?.sessionStatus) { end(st, e.sessionStatus === 'ended' ? 'paused' : 'signed_out'); return; }
      logger?.warn('live events check failed', { error: String(e?.message || e).slice(0, 200) });
    }
    schedule(st);
  }
  function schedule(st, ms = recheckMs) {
    if (st.ended) return;
    clearTimeout(st.recheck);
    st.recheck = setTimeout(() => { recheck(st); }, ms);
    st.recheck.unref?.();
  }

  // What the database announced (listen.js parseEvent), to this business's streams only.
  function deliver(ev) {
    const set = byTenant.get(ev.t);
    if (!set) return;
    for (const st of [...set]) {
      if (st.tenantId !== ev.t) continue;   // never another business's stream, even if a set were mixed up
      if (ev.e === 'brand') {
        if (ev.v > st.v) { st.v = ev.v; write(st, frame('brand', { v: ev.v })); }
      } else if (ev.e === 'rules') {
        write(st, frame('rules', {}));
      } else if (ev.e === 'settings') {
        write(st, frame('settings', {}));
      } else if (ev.e === 'access') {
        if (ev.u === st.userId) { write(st, frame('access', {})); schedule(st, 50); }
      } else if (ev.e === 'signed_out') {
        if (ev.s === st.sessionRef) end(st, 'signed_out');
      }
    }
  }

  // After the LISTEN connection came back: check every stream now rather than within the minute.
  function resync() {
    for (const set of byTenant.values()) for (const st of set) schedule(st, Math.floor(Math.random() * 2000));
  }

  // The events.stream handler: runs inside the passive request's transaction; the stream starts after it commits.
  function stream(rq) {
    const { ctx, res, req } = rq;
    const address = rq.ip || 'unknown';
    if (!reserve(ctx.sessionRef, ctx.tenantId, address)) throw new HttpError('too_many');
    let released = false;
    const giveBack = () => { if (!released) { released = true; release(ctx.sessionRef, ctx.tenantId, address); } };
    const st = {
      res, tenantId: ctx.tenantId, userId: ctx.userId, sessionRef: ctx.sessionRef, cookie: rq.sessionToken,
      v: ctx.brandVersion, ended: false, heartbeat: null, recheck: null, giveBack,
    };
    res.once('close', () => { giveBack(); end(st); });
    rq.afterCommit(() => {
      if (res.destroyed || res.writableEnded || closing) { giveBack(); end(st); return; }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Accel-Buffering', 'no');
      res.removeHeader('Content-Length');
      req.socket?.setNoDelay?.(true);
      req.socket?.setKeepAlive?.(true, 30_000);
      res.flushHeaders();
      let set = byTenant.get(st.tenantId);
      if (!set) { set = new Set(); byTenant.set(st.tenantId, set); }
      set.add(st);
      write(st, `retry: 5000\n\n${frame('hello', { v: st.v })}`);
      st.heartbeat = setInterval(() => write(st, ': still here\n\n'), heartbeatMs);
      st.heartbeat.unref?.();
      schedule(st);
    });
    return reply.takenOver();
  }

  function closeAll() {
    closing = true;
    for (const set of [...byTenant.values()]) for (const st of [...set]) end(st);
  }

  return Object.freeze({
    stream, deliver, resync, closeAll,
    count: (tenantId) => (tenantId ? byTenant.get(tenantId)?.size || 0 : total),
  });
}
