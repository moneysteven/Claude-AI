// Route handlers by name (server/http/routes.js "handler"). A route whose handler is not listed here is not built
// yet and answers the same 404 as an unknown path. Each build step adds its handlers here, from its services:
//   session.get / auth.* / webhooks.mail (step 3), signup.* (step 4), brand.* and stepup.* (step 5),
//   events.stream (step 6), settings.* and me.* (step 7), help.* (step 8). Every phase-1 route is built.
import { reply } from './server.js';
import { keyedHash } from '../crypto/hmac.js';
import { sessionInfo } from '../auth/session-info.js';
import { signIn, signOut, forgot, reset, emailChangeConfirm } from '../auth/signin.js';
import { createSignup, verifyEmail, resendCode } from '../services/signup.js';
import { mailWebhook } from '../mail/webhook.js';
import { sendStepUpCode, verifyStepUp } from '../auth/stepup.js';
import * as brand from '../services/brand.js';
import * as settings from '../services/settings.js';
import * as me from '../services/me.js';
import * as help from '../services/help.js';

const YEAR = 31_536_000;

// The HTML shell for every in-app page. It carries no data: the page asks /api/session for everything.
function shell() {
  return reply.shell();
}

// /sign-up: the same shell, plus the product name for the page's small print (PHASE-1-BRIEF.md §1: APP_NAME appears
// only in small text on the sign-up page and in email footers).
function signupShell(rq) {
  return reply.shell(200, { productName: rq.deps.config.appName });
}

// /s/:link: the shell when the link is a business's current sign-in link; otherwise the one 404 page, so an unknown
// link and an old (rotated) link look exactly the same.
async function brandedSignin(rq) {
  const { rows } = await rq.deps.pools.web.query('SELECT 1 FROM crm.public_brand($1)', [rq.params.link]);
  return rows.length ? reply.shell() : reply.notFoundPage();
}

function staticFile(rq) {
  const f = rq.deps.staticFiles.file(rq.params.build, rq.params.rest);
  if (!f) return reply.notFound();
  return reply.bytes({ type: f.type, body: f.bytes, headers: { 'Cache-Control': `public, max-age=${YEAR}, immutable` } });
}

function health() {
  return reply.bytes({ type: 'text/plain; charset=utf-8', body: Buffer.from('ok') });
}

// CSP violation reports: a few fields into the platform log (never the full report: it can carry page text).
const pick = (v, n = 200) => (typeof v === 'string' ? v.slice(0, n) : undefined);
function originOnly(u) {
  if (typeof u !== 'string') return undefined;
  if (/^(inline|eval|data|blob|self|wasm-eval|trusted-types-sink)$/i.test(u)) return u.toLowerCase();
  try { return new URL(u).origin; } catch { return pick(u, 40); }
}
async function cspReport(rq) {
  const raw = rq.input && typeof rq.input === 'object' ? rq.input : {};
  const r = raw['csp-report'] || (Array.isArray(raw) ? raw[0]?.body : raw.body) || raw;
  let page;
  try { page = new URL(r['document-uri'] || r.documentURL).pathname.slice(0, 120); } catch { page = undefined; }
  const detail = {
    directive: pick(r['violated-directive'] || r['effective-directive'] || r.effectiveDirective, 60),
    blocked: originOnly(r['blocked-uri'] || r.blockedURL),
    page,
  };
  await rq.deps.pools.web.query('INSERT INTO crm.platform_log (event, ip_hmac, detail) VALUES ($1, $2, $3)',
    ['csp.violation', keyedHash(rq.deps.config.secrets.hmacKey, 'ip', rq.ip), detail]);
  return reply.empty(204);
}

export const HANDLERS = Object.freeze({
  'pages.shell': shell,
  'pages.signup': signupShell,
  'pages.brandedSignin': brandedSignin,
  'static.file': staticFile,
  'health.check': health,
  'csp.report': cspReport,
  // Step 3: auth core
  'session.get': sessionInfo,
  'auth.signIn': signIn,
  'auth.signOut': signOut,
  'auth.forgot': forgot,
  'auth.reset': reset,
  'auth.emailChangeConfirm': emailChangeConfirm,
  'webhooks.mail': mailWebhook,
  // Step 4: sign-up
  'signup.create': createSignup,
  'signup.verifyEmail': verifyEmail,
  'signup.resendCode': resendCode,
  // Step 5: branding (and the code panel the branding changes need)
  'brand.publicBrand': brand.publicBrand,
  'brand.publicLogo': brand.publicLogo,
  'brand.publicIcon': brand.publicLogo,
  'brand.get': brand.getBrand,
  'brand.logoFile': brand.logoFile,
  'brand.manifest': brand.manifest,
  'brand.uploadLogo': brand.uploadLogo,
  'brand.update': brand.updateBrand,
  'brand.removeLogo': brand.removeLogo,
  'brand.rotateLink': brand.rotateLink,
  'stepup.sendCode': sendStepUpCode,
  'stepup.verify': verifyStepUp,
  // Step 6: live changes
  'events.stream': (rq) => rq.deps.events.stream(rq),
  // Step 7: business settings and My account
  'settings.get': settings.getSettings,
  'settings.update': settings.updateSettings,
  'me.get': me.getMe,
  'me.update': me.updateMe,
  'me.changePassword': me.changePassword,
  'me.changeEmail': me.changeEmail,
  'me.sessions': me.listSessions,
  'me.endSession': me.endSession,
  'me.endOtherSessions': me.endOtherSessions,
  // Step 8: help
  'help.guide': help.guide,
  'help.search': help.searchGuide,
});
