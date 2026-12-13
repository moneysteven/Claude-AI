#!/usr/bin/env node
// Verifies every business's security-log chain against the latest outside anchor (PHASE-1-BRIEF.md §7.9).
//   node tools/verify-log.mjs        (reads the same environment as the server: JOBS_DATABASE_URL, ASSERT_KEY,
//                                     ANCHOR_STORE and its settings)
// Prints one line per business (its id, the status, the first bad row if any) and exits 1 if any chain is not intact.
// Prints no log content: ids, sequence numbers and statuses only.
import { loadConfig, ConfigError } from '../server/config.js';
import { createPools } from '../server/db/pool.js';
import { createAssert } from '../server/db/assert.js';
import { createTx } from '../server/db/tx.js';
import { createAnchorStore } from '../server/ports/anchors/index.js';
import { systemClock } from '../server/ports/clock.js';
import { verifyAllChains } from '../server/audit/verify.js';

async function main() {
  let config;
  try {
    config = loadConfig(process.env, { deleteSecrets: true });
  } catch (e) {
    if (e instanceof ConfigError) { console.error(e.message); return 2; }
    throw e;
  }
  const s = config.secrets;
  const pools = createPools({ databaseUrl: s.databaseUrl, jobsDatabaseUrl: s.jobsDatabaseUrl }, { webMax: 1, jobsMax: 2 });
  try {
    const tx = createTx({ pools, assertion: createAssert(s.assertKey, systemClock) });
    const results = await verifyAllChains({ tx, pools, anchors: createAnchorStore(config) });
    let bad = 0;
    for (const r of results) {
      if (r.status !== 'intact') bad++;
      console.log(`${r.tenantId}  ${r.status}  head ${r.head}  anchor ${r.anchorSeq ?? 'none'}${r.seq !== null ? `  first problem at ${r.seq}` : ''}`);
    }
    console.log(`${results.length} business${results.length === 1 ? '' : 'es'} checked, ${bad} not intact`);
    return bad ? 1 : 0;
  } finally {
    await pools.end();
  }
}

main().then((code) => { process.exitCode = code; }, (e) => { console.error(`verify-log: ${e.message}`); process.exitCode = 2; });
