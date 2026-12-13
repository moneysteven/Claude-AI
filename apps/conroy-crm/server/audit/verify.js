// Checks every business's security-log chain against its latest anchor in the write-once store (PHASE-1-BRIEF.md
// §7.9; tools/verify-log.mjs runs it). crm_log.verify walks the chain inside the database (in a job context, which
// may read the business's log); the anchor comes from outside the database, so a rewrite by someone who can re-chain
// the rows (a superuser) still shows as anchor_mismatch.
//   → [{ tenantId, anchorSeq, status: 'intact' | 'broken' | 'anchor_mismatch' | 'anchor_missing', seq, head }]
export async function verifyAllChains({ tx, pools, anchors }) {
  const { rows: heads } = await pools.jobs.query('SELECT tenant_id FROM crm_log.heads_for_anchor()');
  const results = [];
  for (const { tenant_id: tenantId } of heads) {
    const a = await anchors.latest(tenantId);
    const seq = a ? String(a.seq) : null;
    const hash = a ? Buffer.from(String(a.hash), 'hex') : null;
    const v = await tx.withJob(tenantId, 'verify_log', async (c) => (await c.query('SELECT crm_log.verify($1, $2) AS v', [seq, hash])).rows[0].v);
    results.push({ tenantId, anchorSeq: seq === null ? null : Number(seq), status: v.status, seq: v.seq ?? null, head: Number(v.head) });
  }
  return results;
}
