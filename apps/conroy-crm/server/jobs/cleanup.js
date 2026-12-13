// Hourly clean-up (PHASE-1-BRIEF.md §3), one business per transaction as crm_jobs: sessions past their idle or
// 12-hour limit, used or expired emailed codes, expired step-up grants and device cookies, logo and icon files that
// stopped being current more than 24 hours ago; then old rate counters (no business). The 13-month log purge is not
// here: it runs monthly as crm_maint.
//
// Reset links and email-change links (crm.password_reset_tokens, crm.email_tokens) cannot be removed here: schema.sql
// grants those tables to crm_auth only, with no policy for anyone else. They are single use and expire after 30
// minutes, every new link and every end_access removes the older ones, and the redeem functions refuse expired
// links, so a left-over row opens nothing. (Brief §3 lists them for this job; the schema, which outranks the other
// documents after the brief, does not let crm_jobs reach them. Reported, not worked around.)
// The same holds today for emailed codes and step-up grants, found by jobs.cleanup_removes_what_expired: schema.sql
// gives a job context a DELETE policy on them (job_cleanup, own_session_use) but no SELECT policy, and PostgreSQL
// applies the SELECT policies to a DELETE whose WHERE reads the row, so the two DELETEs below match nothing. They
// stay, written as the schema intends, and start working once a SELECT policy for system contexts (or a crm_auth
// clean-up function granted to crm_jobs) is added to schema.sql. Expired codes and grants are refused at use, and a
// new code or end_access removes the old ones.
import { eachTenant } from './scheduler.js';

export function createCleanupJob({ tx, pools, store, logger }) {
  async function runTenant(tenantId) {
    const stale = await tx.withJob(tenantId, 'cleanup', async (c) => {
      await c.query(`DELETE FROM crm.sessions s WHERE s.tenant_id = $1 AND (s.absolute_expires_at <= now()
        OR s.last_activity_at < now() - make_interval(mins => coalesce((SELECT idle_minutes FROM crm.tenant_settings WHERE tenant_id = $1), 30)))`, [tenantId]);
      await c.query('DELETE FROM crm.email_codes WHERE tenant_id = $1 AND (expires_at <= now() OR used_at IS NOT NULL)', [tenantId]);
      await c.query('DELETE FROM crm.step_up_grants WHERE tenant_id = $1 AND expires_at <= now()', [tenantId]);
      await c.query('DELETE FROM crm.trusted_devices WHERE tenant_id = $1 AND expires_at <= now()', [tenantId]);
      // Logo and icon files whose hash is no longer the business's current one, made more than a day ago.
      const { rows } = await c.query(`SELECT f.id, f.key FROM crm.files f JOIN crm.tenants t ON t.id = f.tenant_id
        WHERE f.tenant_id = $1 AND f.purpose IN ('logo', 'icon') AND f.created_at < now() - interval '24 hours'
          AND (t.logo_hash IS NULL OR f.key NOT LIKE 't/' || f.tenant_id::text || '/' || f.purpose || '/' || t.logo_hash || '-%')`, [tenantId]);
      return rows;
    });
    // Files: the store first, then the rows (a row without its file is harmless; a file without a row is not found).
    for (const f of stale) {
      try { await store.remove({ tenantId }, f.key); } catch (e) { logger.warn('cleanup: file not removed', { tenant: tenantId, error: String(e?.message || e).slice(0, 200) }); }
    }
    if (stale.length) {
      try {
        await tx.withJob(tenantId, 'cleanup', (c) => c.query('DELETE FROM crm.files WHERE tenant_id = $1 AND id = ANY($2::uuid[])', [tenantId, stale.map((f) => f.id)]));
      } catch (e) {
        // Removing a logo file needs a fresh code for people; a job passes that check, but a guard change could stop it.
        logger.warn('cleanup: file rows not removed', { tenant: tenantId, error: String(e?.message || e).slice(0, 200) });
      }
    }
  }

  return Object.freeze({
    name: 'cleanup',
    async run(tenantId) {
      if (tenantId) return runTenant(tenantId);
      await eachTenant(pools, runTenant);
      // Rate windows and lockout rows a day past their time (lockout rows store "keep until" in window_start).
      await pools.jobs.query(`DELETE FROM crm.rate_counters WHERE window_start < now() - interval '1 day'
        AND (locked_until IS NULL OR locked_until < now())`);
      return true;
    },
  });
}
