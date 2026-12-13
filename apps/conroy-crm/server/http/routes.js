// THE route table (PHASE-1-BRIEF.md §3 and §5; ARCHITECTURE.md §2). Every route the server answers is declared here
// with everything the request pipeline needs; nothing else answers (every other path, method or id gets the same 404).
// routes.inventory_complete checks this table against the brief and that every field is declared.
//
//   name     unique; also the route name in the log line (never the raw path)
//   kind     page | api | static | health | webhook
//   auth     public | session | restricted:<kind> | restricted:any | passive
//              session            a full session; a restricted one gets 403 <restriction>_required
//              restricted:<kind>  a full session, or a restricted session of that kind
//              restricted:any     a full session, or any restricted session
//              passive            a full session, opened with begin_request(cookie, 'passive'): never counts as activity
//   decoy    true when a cookie that matches no session must get the same answer as a real one (sign-up's decoy).
//            These are "the sign-up cookie" routes: a full session gets 409 (its email is already confirmed)
//   perm     the permission key the person must hold (PERMISSIONS.md §4), or null
//   stepUp   none | settings | download
//   body     { type: none | json | png | csp-report | raw, cap: bytes }
//   query    schema for the query string, or null (then any query key is refused on /api routes)
//   input    schema for the body, or null
//   output   schema for the response (the allowlist), or null for non-JSON responses
//   rate     rate buckets (server/http/ratelimit.js), applied in order
//   audit    security-log events the route writes (API.md §8); [] for none
//   handler  the handler name in server/http/handlers.js
import { s } from '../../shared/validate.js';

const KB = 1024;
const MB = 1024 * KB;
const JSON_BODY = { type: 'json', cap: 100 * KB };
const SMALL_JSON = { type: 'json', cap: 8 * KB };
const NONE = { type: 'none', cap: 0 };

const email = () => s.str(3, 254, { format: 'email' });
const password = () => s.str(1, 512, { multiline: false });
const code = () => s.str(6, 6, { pattern: '^[0-9]{6}$' });
const token = () => s.str(32, 128, { pattern: '^[A-Za-z0-9_-]+$' });
const color = () => ({ type: 'string', format: 'color' });
const moment = () => ({ type: 'string', format: 'date-time' });
const ok = s.obj({ ok: s.bool() }, ['ok']);

const brandOut = s.obj({
  name: s.str(1, 80), accentColor: color(), onAccent: color(), tint: color(), accentSource: s.str(1, 20),
  logoKind: s.str(1, 20), logoHash: s.nullable(s.str(16, 16)), initials: s.nullable(s.str(0, 2)),
  initialsColor: s.nullable(color()), brandVersion: s.int(0, 2 ** 31),
});
const settingsOut = s.obj({
  name: s.str(1, 80), country: s.str(2, 2), currency: s.str(3, 3), currencyLocked: s.bool(), timeZone: s.str(1, 64),
  locale: s.str(2, 35), reminderHour: s.nullable(s.int(0, 23)), remindersOn: s.bool(),
});
const meOut = s.obj({
  fullName: s.str(1, 80), email: s.str(3, 254), phone: s.nullable(s.str(0, 32)), jobTitle: s.nullable(s.str(0, 80)),
  level: s.str(1, 20), dailyReminder: s.bool(), twoStepOn: s.bool(), recoveryCodesLeft: s.nullable(s.int(0, 10)),
});

const page = (name, path, extra = {}) => ({
  name, kind: 'page', method: 'GET', path, auth: 'public', perm: null, stepUp: 'none', body: NONE, query: null,
  input: null, output: null, rate: ['ip_global'], audit: [], handler: 'pages.shell', ...extra,
});
const api = (r) => ({
  kind: 'api', perm: null, stepUp: 'none', body: NONE, query: null, input: null, output: null, rate: [], audit: [], ...r,
});

export const ROUTES = Object.freeze([
  // ---- 5.1 Pages and public files ----------------------------------------------------------------------------------
  page('page.home_root', '/'),
  page('page.home', '/home'),
  page('page.settings_business', '/settings/business'),
  page('page.account', '/account'),
  page('page.help', '/help'),
  page('page.sign_up', '/sign-up', { handler: 'pages.signup' }),
  page('page.sign_in', '/sign-in'),
  page('page.reset', '/reset'),
  page('page.email_change', '/email-change'),
  page('page.branded_sign_in', '/s/:link', { rate: ['signin_page_ip'], handler: 'pages.brandedSignin' }),
  page('public.signin_logo', '/s/:link/logo-:hash-:size.png', { kind: 'static', rate: ['signin_page_ip'], handler: 'brand.publicLogo' }),
  page('public.signin_icon', '/s/:link/icon-:hash-:size.png', { kind: 'static', rate: ['signin_page_ip'], handler: 'brand.publicIcon' }),
  page('static.files', '/v/:build/*', { kind: 'static', rate: [], handler: 'static.file' }),
  page('health', '/healthz', { kind: 'health', rate: [], handler: 'health.check' }),
  {
    name: 'webhook.mail', kind: 'webhook', method: 'POST', path: '/webhooks/mail', auth: 'public', perm: null,
    stepUp: 'none', body: { type: 'raw', cap: 64 * KB }, query: null, input: null, output: null, rate: ['webhook_ip'],
    audit: [], handler: 'webhooks.mail',
  },

  // ---- 5.2 API: sign-up and session --------------------------------------------------------------------------------
  api({
    name: 'signup.create', method: 'POST', path: '/api/signup', auth: 'public', body: SMALL_JSON,
    input: s.obj({
      businessName: s.name(), ownerName: s.name(), email: email(), password: password(),
      country: { type: 'string', format: 'country' }, currency: { type: 'string', format: 'currency' },
      timeZone: { type: 'string', format: 'time-zone' }, acceptTerms: { type: 'boolean', const: true },
    }, ['businessName', 'ownerName', 'email', 'password', 'country', 'currency', 'timeZone', 'acceptTerms']),
    // csrfToken: the code step's X-CRM-CSRF value, made from the cookie this reply sets (a session or the decoy), so the
    // page never needs GET /api/session (which would tell the two apart).
    output: s.obj({ next: s.oneOf('confirm_email'), sentTo: s.str(1, 254), csrfToken: s.str(64, 64) }, ['next', 'sentTo', 'csrfToken']),
    rate: ['ip_global', 'signup_ip', 'signup_email'], audit: ['tenant.created', 'authn.signup', 'authn.email_code_sent'],
    handler: 'signup.create',
  }),
  api({
    name: 'signup.verify_email', method: 'POST', path: '/api/signup/verify-email', auth: 'restricted:verify_email',
    decoy: true, body: SMALL_JSON, input: s.obj({ code: code() }, ['code']),
    output: s.obj({ next: s.oneOf('logo') }, ['next']), rate: ['verify_ip'],
    audit: ['authn.email_verified', 'authn.email_code_fail'], handler: 'signup.verifyEmail',
  }),
  api({
    name: 'signup.resend_code', method: 'POST', path: '/api/signup/resend-code', auth: 'restricted:verify_email',
    decoy: true, body: SMALL_JSON, input: s.obj({}), output: s.obj({ sentTo: s.str(1, 254) }),
    rate: ['resend_session'], audit: ['authn.email_code_sent'], handler: 'signup.resendCode',
  }),
  api({
    name: 'session.get', method: 'GET', path: '/api/session', auth: 'restricted:any', rate: ['session_global'],
    output: s.obj({
      person: s.obj({ id: s.str(36, 36), fullName: s.str(1, 80), email: s.str(3, 254), level: s.str(1, 20), isOwner: s.bool(), twoStepOn: s.bool() }),
      business: s.obj({
        name: s.str(1, 80), slug: s.str(1, 40), signinLink: s.nullable(s.str(1, 60)), accentColor: color(), onAccent: color(),
        logoHash: s.nullable(s.str(16, 16)), brandVersion: s.int(0, 2 ** 31), currency: s.str(3, 3), timeZone: s.str(1, 64),
        country: s.str(2, 2), locale: s.str(2, 35), emailVerified: s.bool(),
      }),
      permissions: s.arr(s.str(1, 40)), scope: s.oneOf('all', 'dept', 'own', 'none'),
      ui: s.obj({ limitedUsersPresent: s.bool(), sampleData: s.oneOf('none', 'live'), idleMinutes: s.int(5, 60), appName: s.str(1, 60) }),
      restriction: s.nullable(s.oneOf('verify_email', 'change_password', 'setup_two_step')),
      settingsFreshUntil: s.nullable(moment()), csrfToken: s.str(64, 64),
    }),
    handler: 'session.get',
  }),
  api({
    name: 'auth.sign_in', method: 'POST', path: '/api/auth/sign-in', auth: 'public', body: SMALL_JSON,
    input: s.obj({ email: email(), password: password(), link: s.str(1, 60) }, ['email', 'password']),
    output: s.obj({ next: s.oneOf('done', 'code', 'verify_email', 'change_password', 'setup_two_step') }, ['next']),
    // signin_ip and signin_ip_emails count failures and different emails, so server/auth/lockout.js applies them
    // after the password check rather than the pipeline on every request.
    rate: ['ip_global'], audit: ['authn.login_success', 'authn.login_fail', 'authn.login_locked', 'authn.new_device'],
    handler: 'auth.signIn',
  }),
  api({
    name: 'auth.sign_out', method: 'POST', path: '/api/auth/sign-out', auth: 'restricted:any', body: SMALL_JSON,
    input: s.obj({}), audit: ['authn.logout'], handler: 'auth.signOut',
  }),
  api({
    name: 'auth.step_up_send_code', method: 'POST', path: '/api/auth/step-up/send-code', auth: 'session', body: SMALL_JSON,
    input: s.obj({ purpose: s.oneOf('settings', 'download', 'two_step_setup') }, ['purpose']),
    output: s.obj({ sentTo: s.str(1, 254) }, ['sentTo']), rate: ['session_global', 'stepup_send'],
    audit: ['authn.email_code_sent'], handler: 'stepup.sendCode',
  }),
  api({
    name: 'auth.step_up', method: 'POST', path: '/api/auth/step-up', auth: 'session', body: SMALL_JSON,
    input: s.obj({
      purpose: s.oneOf('settings', 'download'), route: s.str(1, 200, { pattern: '^/api/[a-z0-9/._-]+$' }),
      filters: { type: 'object', additionalProperties: true }, code: code(),
    }, ['purpose', 'code']),
    output: s.obj({ freshUntil: moment(), grantId: s.str(1, 64), expiresAt: moment() }), rate: ['session_global'],
    audit: ['authn.step_up_success', 'authn.step_up_fail', 'authn.step_up_locked'], handler: 'stepup.verify',
  }),
  api({
    name: 'auth.forgot', method: 'POST', path: '/api/auth/forgot', auth: 'public', body: SMALL_JSON,
    input: s.obj({ email: email() }, ['email']), output: s.obj({ ok: s.bool() }),
    rate: ['ip_global', 'forgot_ip', 'forgot_account'], audit: ['authn.password_reset_requested'], handler: 'auth.forgot',
  }),
  api({
    name: 'auth.reset', method: 'POST', path: '/api/auth/reset', auth: 'public', body: SMALL_JSON,
    input: s.obj({ token: token(), newPassword: password() }, ['token', 'newPassword']), output: ok,
    rate: ['ip_global', 'reset_ip'], audit: ['authn.password_reset'], handler: 'auth.reset',
  }),
  api({
    name: 'auth.email_change_confirm', method: 'POST', path: '/api/auth/email-change/confirm', auth: 'public',
    body: SMALL_JSON, input: s.obj({ token: token() }, ['token']), output: ok, rate: ['ip_global', 'email_confirm_ip'],
    audit: ['authn.email_changed'], handler: 'auth.emailChangeConfirm',
  }),

  // ---- Branding ------------------------------------------------------------------------------------------------------
  api({
    name: 'brand.public', method: 'GET', path: '/api/public/brand/:link', auth: 'public', rate: ['ip_global', 'public_brand_ip'],
    output: s.obj({ name: s.str(1, 80), accentColor: color(), onAccent: color(), logoUrl: s.nullable(s.str(1, 200)), iconUrl: s.nullable(s.str(1, 200)) }),
    handler: 'brand.publicBrand',
  }),
  api({ name: 'brand.get', method: 'GET', path: '/api/brand', auth: 'restricted:any', rate: ['session_global'], output: brandOut, handler: 'brand.get' }),
  api({
    name: 'brand.logo_file', method: 'GET', path: '/api/brand/logo-:hash-:size.png', auth: 'restricted:any',
    rate: ['session_global'], handler: 'brand.logoFile',
  }),
  api({
    name: 'brand.manifest', method: 'GET', path: '/api/brand/manifest.webmanifest', auth: 'session', rate: ['session_global'],
    handler: 'brand.manifest',
  }),
  api({
    name: 'brand.logo_upload', method: 'POST', path: '/api/brand/logo', auth: 'session', perm: 'settings.business',
    stepUp: 'settings', body: { type: 'png', cap: 6 * MB },
    output: s.obj({ logoHash: s.str(16, 16), suggestedAccent: color(), onAccent: color() }),
    rate: ['session_global', 'logo_session'], audit: ['settings.brand_changed'], handler: 'brand.uploadLogo',
  }),
  api({
    name: 'brand.update', method: 'PUT', path: '/api/brand', auth: 'session', perm: 'settings.business', stepUp: 'settings',
    body: SMALL_JSON, input: s.obj({ name: s.name(), accentColor: color(), accentSource: s.oneOf('logo', 'initials', 'chosen') }),
    output: s.obj({ brand: brandOut }), rate: ['session_global'], audit: ['settings.brand_changed'], handler: 'brand.update',
  }),
  api({
    name: 'brand.logo_remove', method: 'DELETE', path: '/api/brand/logo', auth: 'session', perm: 'settings.business',
    stepUp: 'settings', body: SMALL_JSON, input: s.obj({}), output: s.obj({ brand: brandOut }), rate: ['session_global'],
    audit: ['settings.brand_changed'], handler: 'brand.removeLogo',
  }),
  api({
    name: 'brand.rotate_link', method: 'POST', path: '/api/brand/signin-link/rotate', auth: 'session', perm: 'security.manage',
    stepUp: 'settings', body: SMALL_JSON, input: s.obj({}), output: s.obj({ signinLink: s.str(1, 60) }, ['signinLink']),
    rate: ['session_global', 'rotate_session'], audit: ['settings.signin_link_rotated'], handler: 'brand.rotateLink',
  }),

  // ---- Business settings, live events, own account, help, CSP reports ------------------------------------------------
  api({
    name: 'settings.business_get', method: 'GET', path: '/api/settings/business', auth: 'session', perm: 'settings.business',
    rate: ['session_global'], output: settingsOut, handler: 'settings.get',
  }),
  api({
    name: 'settings.business_put', method: 'PUT', path: '/api/settings/business', auth: 'session', perm: 'settings.business',
    stepUp: 'settings', body: SMALL_JSON,
    input: s.obj({
      country: { type: 'string', format: 'country' }, currency: { type: 'string', format: 'currency' },
      timeZone: { type: 'string', format: 'time-zone' }, reminderHour: s.int(0, 23), remindersOn: s.bool(),
    }),
    output: s.obj({ settings: settingsOut }), rate: ['session_global'], audit: ['settings.business_changed'], handler: 'settings.update',
  }),
  api({ name: 'events.stream', method: 'GET', path: '/api/events', auth: 'passive', rate: ['session_global'], handler: 'events.stream' }),
  api({ name: 'me.get', method: 'GET', path: '/api/me', auth: 'session', rate: ['session_global'], output: meOut, handler: 'me.get' }),
  api({
    name: 'me.update', method: 'PATCH', path: '/api/me', auth: 'session', body: SMALL_JSON,
    input: s.obj({ fullName: s.name(), phone: s.str(0, 32), dailyReminder: s.bool() }), output: s.obj({ me: meOut }),
    rate: ['session_global'], handler: 'me.update',
  }),
  api({
    name: 'me.password', method: 'POST', path: '/api/me/password', auth: 'session', stepUp: 'settings', body: SMALL_JSON,
    input: s.obj({ currentPassword: password(), newPassword: password(), signOutOthers: s.bool() }, ['currentPassword', 'newPassword']),
    output: ok, rate: ['session_global', 'password_session'], audit: ['authn.password_changed'], handler: 'me.changePassword',
  }),
  api({
    name: 'me.email', method: 'POST', path: '/api/me/email', auth: 'session', stepUp: 'settings', body: SMALL_JSON,
    input: s.obj({ newEmail: email() }, ['newEmail']), output: s.obj({ sentTo: s.str(1, 254) }),
    rate: ['session_global', 'email_session'], audit: ['authn.email_change_requested'], handler: 'me.changeEmail',
  }),
  api({
    name: 'me.sessions', method: 'GET', path: '/api/me/sessions', auth: 'session', rate: ['session_global'],
    output: s.obj({ items: s.arr(s.obj({ id: s.str(16, 16), device: s.str(0, 120), approxPlace: s.nullable(s.str(0, 120)), lastActive: moment(), current: s.bool() })) }),
    handler: 'me.sessions',
  }),
  api({
    name: 'me.session_end', method: 'DELETE', path: '/api/me/sessions/:id', auth: 'session', body: SMALL_JSON,
    input: s.obj({}), rate: ['session_global'], audit: ['session.ended_by_self'], handler: 'me.endSession',
  }),
  api({
    name: 'me.sessions_end_others', method: 'DELETE', path: '/api/me/sessions', auth: 'session', body: SMALL_JSON,
    input: s.obj({}), rate: ['session_global'], audit: ['session.ended_by_self'], handler: 'me.endOtherSessions',
  }),
  api({
    name: 'help.guide', method: 'GET', path: '/api/help/guide', auth: 'session', rate: ['session_global'],
    output: s.obj({ sections: s.arr(s.obj({ id: s.str(1, 80), title: s.str(1, 120), blocks: s.arr({ type: 'object', additionalProperties: true }) })) }),
    handler: 'help.guide',
  }),
  api({
    name: 'help.search', method: 'GET', path: '/api/help/search', auth: 'session', rate: ['session_global'],
    query: s.obj({ q: s.str(0, 100) }, ['q']),
    output: s.obj({ items: s.arr(s.obj({ id: s.str(1, 80), title: s.str(1, 120), snippet: s.str(0, 400) })) }),
    handler: 'help.search',
  }),
  api({
    name: 'csp.report', method: 'POST', path: '/api/csp-report', auth: 'public', body: { type: 'csp-report', cap: 16 * KB },
    rate: ['csp_ip'], handler: 'csp.report',
  }),
]);

export const AUTH_VALUES = /^(public|session|passive|restricted:(any|verify_email|change_password|setup_two_step))$/;
export const STEP_UP_VALUES = ['none', 'settings', 'download'];
export const KINDS = ['page', 'api', 'static', 'health', 'webhook'];
