// GET /api/session (API.md §2.1): who is signed in, their business's brand and settings, and the CSRF token for this
// session. Runs inside the request's transaction (begin_request passive: looking never counts as activity). A
// restricted session sees only its own person and business rows; one still waiting for its email code sees neither.
import { csrfToken } from '../http/csrf.js';
import { tokenHash } from './sessions.js';
import { onAccent } from '../mail/render.js';

const SCOPE = (s) => (s?.m === 'all' ? 'all' : s?.m === 'list' ? (s.n ? 'dept' : 'own') : 'none');

// A session still waiting for its email code (the sign-up cookie) gets only what the sign-up form already knows: no
// person, no business. Sign-up's decoy cookie gets exactly this too, so nothing here tells whether the email that
// signed up already had an account (findings T1 and WEB-04; API.md §2.1 "Nobody can learn which emails are
// registered"; server/auth/decoy.js).
export function waitingForCode(rq) {
  return {
    permissions: [], scope: 'none',
    ui: { limitedUsersPresent: false, sampleData: 'none', idleMinutes: 30, appName: rq.deps.config.appName },
    restriction: 'verify_email', settingsFreshUntil: null,
    csrfToken: csrfToken(rq.deps.config.secrets.hmacKey, rq.sessionToken),
  };
}

export async function sessionInfo(rq) {
  const { db: c, ctx, deps } = rq;
  if (ctx.restriction === 'verify_email') return waitingForCode(rq);
  const { rows: [p] } = await c.query(`SELECT u.email, u.email_verified_at, u.totp_enabled_at, m.full_name, m.access_level, m.is_owner
    FROM crm.users u JOIN crm.memberships m ON m.tenant_id = u.tenant_id AND m.user_id = u.id
    WHERE u.tenant_id = $1 AND u.id = $2`, [ctx.tenantId, ctx.userId]);
  const { rows: [t] } = await c.query(`SELECT name, slug, signin_link, accent_color, logo_hash, brand_version, currency, time_zone,
    country, locale FROM crm.tenants WHERE id = $1`, [ctx.tenantId]);
  const { rows: [s] } = await c.query('SELECT settings_fresh_until FROM crm.sessions WHERE token_hash = $1', [tokenHash(rq.sessionToken)]);
  let idleMinutes = 30;
  if (ctx.status === 'ok') {
    const { rows: [ts] } = await c.query('SELECT idle_minutes FROM crm.tenant_settings WHERE tenant_id = $1', [ctx.tenantId]);
    if (ts) idleMinutes = ts.idle_minutes;
  }
  const accent = String(t.accent_color).trim();
  const fresh = s?.settings_fresh_until && s.settings_fresh_until > new Date() ? s.settings_fresh_until.toISOString() : null;
  return {
    person: {
      id: ctx.userId, fullName: p.full_name, email: p.email, level: p.access_level, isOwner: p.is_owner === true,
      twoStepOn: !!p.totp_enabled_at,
    },
    business: {
      name: t.name, slug: t.slug, signinLink: ctx.status === 'ok' && ctx.level === 'full' ? t.signin_link : null,
      accentColor: accent, onAccent: onAccent(accent), logoHash: t.logo_hash || null, brandVersion: t.brand_version,
      currency: String(t.currency).trim(), timeZone: t.time_zone, country: String(t.country).trim(), locale: t.locale,
      emailVerified: !!p.email_verified_at,
    },
    permissions: [...ctx.permissions],
    scope: SCOPE(ctx.scope),
    ui: { limitedUsersPresent: ctx.limitedUsersPresent, sampleData: 'none', idleMinutes, appName: deps.config.appName },
    restriction: ctx.restriction,
    settingsFreshUntil: ctx.status === 'ok' ? fresh : null,
    csrfToken: csrfToken(deps.config.secrets.hmacKey, rq.sessionToken),
  };
}
