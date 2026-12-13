// The anchor job (PHASE-1-BRIEF.md §3, §7.9): every minute, the heads of the security log that moved go to the
// write-once anchor store (audit/anchor.js); then crm_log.integrity_check() looks for a log trigger switched off,
// row-level security off or not forced on a business table, a changed log owner, or a login made a member of
// crm_log_owner or crm_auth. Any row raises a platform alert: a platform-log line and an error line in the server log,
// which is what the platform owner's alerting watches (critic #4).
import { createAnchorJob } from '../audit/anchor.js';
import { platformLog } from '../audit/platform.js';

export function createAnchorsJob({ pools, anchors, clock, logger, config }) {
  const ship = createAnchorJob({ pool: pools.jobs, anchors, clock });
  return Object.freeze({
    name: 'anchors',
    async run() {
      const shipped = await ship.run();
      const { rows } = await pools.jobs.query('SELECT problem FROM crm_log.integrity_check()');
      if (rows.length) {
        const problems = rows.map((r) => String(r.problem).slice(0, 200)).slice(0, 20);
        logger.error('platform alert: security log protections changed', { problems });
        await platformLog(pools.jobs, config.secrets.hmacKey, 'log.integrity_alert', { detail: { problems } });
      }
      return { ...shipped, problems: rows.length };
    },
  });
}
