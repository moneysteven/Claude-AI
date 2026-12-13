// The security-log anchor (ARCHITECTURE.md §10): read every business's head (ids and hashes only), write the heads
// that moved since the last run to the write-once anchor store, then record what was shipped. Runs as crm_jobs.
export function createAnchorJob({ pool, anchors, clock }) {
  const shipped = new Map();   // tenant id → "seq:hash" last shipped by this process
  return {
    async run() {
      const c = await pool.connect();
      try {
        const { rows } = await c.query('SELECT tenant_id, seq, hash FROM crm_log.heads_for_anchor()');
        let count = 0;
        for (const h of rows) {
          const mark = `${h.seq}:${h.hash.toString('hex')}`;
          if (shipped.get(h.tenant_id) === mark) continue;
          const ref = await anchors.put({ tenantId: h.tenant_id, seq: String(h.seq), hash: h.hash, at: new Date(clock.now()).toISOString() });
          await c.query('SELECT crm_log.record_anchor($1, $2, $3, $4)', [h.tenant_id, h.seq, h.hash, ref]);
          shipped.set(h.tenant_id, mark);
          count++;
        }
        return { heads: rows.length, shipped: count };
      } finally {
        c.release();
      }
    },
  };
}
