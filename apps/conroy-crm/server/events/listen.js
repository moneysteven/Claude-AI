// The one LISTEN connection per server process (PHASE-1-BRIEF.md §3, ARCHITECTURE.md §6.1). The database announces
// branding changes, access changes, rule changes and ended sessions on the crm_events channel (schema.sql
// notify_brand, notify_access, notify_signed_out), and PUT /api/settings/business announces a country, currency or
// time-zone change ('settings', services/settings.js); the payload holds ids and a version only, never data. Each one goes
// to the event hub (events/sse.js), which passes it to that business's open pages and no one else's.
//
// The connection is its own (not from the pool) and comes back by itself if the database restarts: 1 s, 2 s, 4 s ...
// up to 30 s between tries. Anything missed meanwhile is caught by each stream's once-a-minute check.
const CHANNEL = 'crm_events';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const KINDS = new Set(['brand', 'access', 'rules', 'signed_out', 'settings']);

// The payload as the hub uses it, or null for anything unexpected.
export function parseEvent(text) {
  let p;
  try { p = JSON.parse(text); } catch { return null; }
  if (!p || typeof p !== 'object' || !UUID.test(String(p.t)) || !KINDS.has(p.e)) return null;
  const ev = { t: p.t, e: p.e };
  if (p.e === 'brand') { if (!Number.isInteger(p.v)) return null; ev.v = p.v; }
  if (p.e === 'access' || p.e === 'signed_out') { if (!UUID.test(String(p.u))) return null; ev.u = p.u; }
  if (p.e === 'signed_out') { if (!/^[0-9a-f]{16}$/.test(String(p.s))) return null; ev.s = p.s; }
  return ev;
}

export function createListener({ pools, logger, onEvent, onReconnect = () => {} }) {
  let client = null, stopped = true, delay = 1000, timer = null, everConnected = false;
  let readyResolve;
  const ready = new Promise((r) => { readyResolve = r; });

  function retry() {
    if (stopped || timer) return;
    timer = setTimeout(() => { timer = null; connect(); }, delay);
    timer.unref?.();
    delay = Math.min(delay * 2, 30_000);
  }

  async function connect() {
    if (stopped) return;
    const c = pools.listenClient();
    client = c;
    let dropped = false;
    const drop = () => {
      if (dropped) return;
      dropped = true;
      if (client === c) client = null;
      c.end().catch(() => {});
      if (!stopped) { logger?.warn('live events connection lost; trying again'); retry(); }
    };
    c.on('error', drop);
    c.on('end', drop);
    c.on('notification', (m) => {
      if (m.channel !== CHANNEL) return;
      const ev = parseEvent(m.payload);
      if (ev) onEvent(ev);
    });
    try {
      await c.connect();
      await c.query(`LISTEN ${CHANNEL}`);
      delay = 1000;
      if (everConnected) onReconnect();
      everConnected = true;
      readyResolve();
    } catch (e) {
      logger?.warn('live events could not connect', { error: String(e?.message || e).slice(0, 200) });
      drop();
    }
  }

  return Object.freeze({
    ready,
    start() { if (!stopped) return ready; stopped = false; connect(); return ready; },
    async stop() {
      stopped = true;
      if (timer) { clearTimeout(timer); timer = null; }
      const c = client;
      client = null;
      if (c) await c.end().catch(() => {});
    },
  });
}
