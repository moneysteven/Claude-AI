// The mail sender (PHASE-1-BRIEF.md §3, §7.11; ARCHITECTURE.md §6.1). Every 30 seconds, and at once when a request
// queued an email: for each business, in a job context of its own,
//   1. claim up to 20 due emails (FOR UPDATE SKIP LOCKED, so two instances never send the same one) and render them
//      with the business's current name and colour and the person's current name and address;
//   2. after that transaction commits, hand each to the mailer port (outbox files in development and tests);
//   3. in a second transaction, mark each sent (the body and a stored address are wiped), suppressed, or due again
//      later (6 tries over about 6 hours, then failed).
// Bounced or complained addresses (crm.email_suppressions, from the signed webhook) are never sent to. On staging,
// MAIL_RECIPIENT_ALLOWLIST limits who receives anything.
import { keyedHash } from '../crypto/hmac.js';
import { openQueued } from '../mail/queue.js';
import { TEMPLATES, composeEmail } from '../mail/templates.js';
import { eachTenant } from './scheduler.js';
import { emailLogo } from '../services/brand.js';

// The brand of an email to someone whose address is not confirmed yet: no name, logo or colour (finding WEB-06).
const NEUTRAL_BRAND = Object.freeze({ name: '', accentColor: null, signinLink: null, logoCid: null });

export const BATCH = 20;
export const MAX_TRIES = 6;
const BACKOFF_SEC = [60, 300, 1800, 3600, 4 * 3600];   // after try 1..5; the 6th failure is final

export function emailHmac(hmacKey, address) {
  return keyedHash(hmacKey, 'email', String(address).trim().toLowerCase());
}

function allowedOnStaging(list, address) {
  if (!list.length) return true;
  const a = address.toLowerCase();
  return list.some((x) => (x.startsWith('@') ? a.endsWith(x) : a === x));
}

export function createMailSender({ tx, pools, keyring, mailer, config, logger, store = null }) {
  const hmacKey = config.secrets.hmacKey;

  async function claim(tenantId) {
    return tx.withJob(tenantId, 'mail_sender', async (c) => {
      // Rows left "sending" by an instance that stopped half way go back in the queue.
      await c.query(`UPDATE crm.email_outbox SET status = 'queued'
        WHERE tenant_id = $1 AND status = 'sending' AND next_attempt_at < now() - interval '10 minutes'`, [tenantId]);
      const { rows } = await c.query(`UPDATE crm.email_outbox o SET status = 'sending', attempts = o.attempts + 1, next_attempt_at = now()
        WHERE o.tenant_id = $1 AND o.id IN (
          SELECT id FROM crm.email_outbox WHERE tenant_id = $1 AND status = 'queued' AND next_attempt_at <= now()
          ORDER BY created_at LIMIT ${BATCH} FOR UPDATE SKIP LOCKED)
        RETURNING o.id, o.tenant_id, o.to_user_id, o.to_email_enc, o.kind, o.body_enc, o.attempts, o.created_at`, [tenantId]);
      if (!rows.length) return [];
      rows.sort((a, b) => a.created_at - b.created_at);
      const { rows: [t] } = await c.query('SELECT name, accent_color, signin_link, time_zone, logo_hash FROM crm.tenants WHERE id = $1', [tenantId]);
      const ids = [...new Set(rows.map((r) => r.to_user_id).filter(Boolean))];
      const people = new Map();
      if (ids.length) {
        const { rows: ps } = await c.query(`SELECT u.id, u.email, u.email_verified_at, m.full_name FROM crm.users u
          JOIN crm.memberships m ON m.tenant_id = u.tenant_id AND m.user_id = u.id
          WHERE u.tenant_id = $1 AND u.id = ANY($2::uuid[])`, [tenantId, ids]);
        for (const p of ps) people.set(p.id, p);
      }
      // The logo goes inside the email as an attachment (cid:), never as a link to an outside picture.
      let logo = null;
      if (store && t?.logo_hash) {
        try { logo = await emailLogo(store, tenantId, t.logo_hash, config.mailFromDomain); } catch (e) {
          logger.warn('email logo not read', { tenant: tenantId, error: String(e?.message || e).slice(0, 200) });
        }
      }
      const brand = { name: t?.name || '', accentColor: t?.accent_color || null, signinLink: t?.signin_link || null, logoCid: logo?.cid || null };
      const out = [];
      for (const r of rows) {
        const item = { id: r.id, attempts: r.attempts, keepAddress: !r.to_user_id };
        try {
          const q = openQueued(keyring, r);
          const tpl = TEMPLATES[q.template];
          if (!tpl) throw new Error('unknown template');
          const person = r.to_user_id ? people.get(r.to_user_id) : null;
          const to = q.to || person?.email;
          if (!to) throw new Error('no address');
          // Before a person has confirmed their email, the business and person names are only what someone typed
          // into the sign-up form, maybe about somebody else's address: mail to them names neither (finding WEB-06),
          // so nobody can send their own words in our emails to any address.
          const unconfirmed = person && !person.email_verified_at;
          const ctx = unconfirmed
            ? { brand: NEUTRAL_BRAND, person: null, params: q.params, timeZone: t?.time_zone, unconfirmed: true }
            : { brand, person: person ? { fullName: person.full_name } : null, params: q.params, timeZone: t?.time_zone };
          const m = composeEmail(q.template, ctx, { appName: config.appName, origin: config.appOrigin, mailFromDomain: config.mailFromDomain });
          item.to = to;
          item.msg = { from: m.from, to, subject: m.subject, wire: m.wire, text: m.text, html: m.html, tag: r.kind, inline: logo && !unconfirmed ? [logo] : [] };
        } catch (e) {
          item.error = String(e?.message || e).slice(0, 200);
        }
        out.push(item);
      }
      const hashes = out.filter((i) => i.to).map((i) => emailHmac(hmacKey, i.to));
      if (hashes.length) {
        const { rows: sup } = await c.query('SELECT email_hmac FROM crm.email_suppressions WHERE email_hmac = ANY($1::bytea[])', [hashes]);
        const set = new Set(sup.map((s) => s.email_hmac.toString('hex')));
        for (const i of out) if (i.to && set.has(emailHmac(hmacKey, i.to).toString('hex'))) i.suppressed = 'suppressed';
      }
      for (const i of out) if (i.to && !i.suppressed && !allowedOnStaging(config.mailRecipientAllowlist, i.to)) i.suppressed = 'not on the staging recipient list';
      return out;
    });
  }

  async function finish(tenantId, results) {
    await tx.withJob(tenantId, 'mail_sender', async (c) => {
      for (const r of results) {
        if (r.sent) {
          await c.query(`UPDATE crm.email_outbox SET status = 'sent', sent_at = now(), provider_msg_id = $2, body_enc = NULL,
              to_email_enc = CASE WHEN to_user_id IS NULL THEN to_email_enc END, error_plain = NULL WHERE id = $1`,
          [r.id, String(r.providerMsgId || '').slice(0, 120) || null]);
        } else if (r.suppressed) {
          await c.query(`UPDATE crm.email_outbox SET status = 'suppressed', body_enc = NULL,
              to_email_enc = CASE WHEN to_user_id IS NULL THEN to_email_enc END, error_plain = $2 WHERE id = $1`, [r.id, r.suppressed]);
        } else {
          const final = r.attempts >= MAX_TRIES || r.permanent;
          await c.query(`UPDATE crm.email_outbox SET status = $2, next_attempt_at = now() + make_interval(secs => $3),
              error_plain = $4, body_enc = CASE WHEN $2 = 'failed' THEN NULL ELSE body_enc END WHERE id = $1`,
          [r.id, final ? 'failed' : 'queued', BACKOFF_SEC[Math.min(r.attempts, BACKOFF_SEC.length) - 1] || 0, String(r.error || 'not sent').slice(0, 300)]);
        }
      }
    });
  }

  async function runTenant(tenantId) {
    let sent = 0;
    for (;;) {
      const items = await claim(tenantId);
      if (!items.length) return sent;
      const results = [];
      for (const i of items) {
        if (i.error) { results.push({ id: i.id, attempts: i.attempts, error: i.error, permanent: true }); continue; }
        if (i.suppressed) { results.push({ id: i.id, suppressed: i.suppressed }); continue; }
        try {
          const r = await mailer.deliver(i.msg);
          results.push({ id: i.id, sent: true, providerMsgId: r?.providerMsgId });
          sent++;
        } catch (e) {
          logger.warn('mail not sent', { tenant: tenantId, error: String(e?.message || e).slice(0, 200) });
          results.push({ id: i.id, attempts: i.attempts, error: String(e?.message || e).slice(0, 200) });
        }
      }
      await finish(tenantId, results);
      if (items.length < BATCH) return sent;
    }
  }

  return Object.freeze({
    name: 'mail',
    // run(): every business; run(tenantId): one business (a kick after a request queued an email).
    async run(tenantId) {
      if (tenantId) return runTenant(tenantId);
      let total = 0;
      await eachTenant(pools, async (t) => { total += await runTenant(t); });
      return total;
    },
  });
}
