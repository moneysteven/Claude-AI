// The request pipeline (ARCHITECTURE.md §2; PHASE-1-BRIEF.md §3, §5, §7). Every request takes the same steps:
//    1. request id; security headers (so every response, errors included, carries them)
//    2. route match on method + path (anything unknown, or a route whose handler is not built yet: the same 404)
//    3. /api: origin gate (Sec-Fetch-Site / Origin); query string against the route's schema
//    4. rate buckets keyed by address or session (before the body is read)
//    5. body: streaming read with the route's cap, JSON parse, schema check; then buckets keyed by email
//    6. public routes: the handler. Signed-in routes: one transaction opened with crm.begin_request(cookie, mode);
//       X-CRM-Brand-Version; the CSRF token on state changes; restriction, permission and fresh-code checks; the
//       handler runs inside the transaction and the reply is sent only after COMMIT
//    7. the reply: a plain object is JSON 200 cut down to the route's output schema (checked outside production)
//    8. errors: one body {error, message, fields?, requestId}; database refusals map to the same answers
//    9. one log line: route name (never the raw path), status, time, business and person ids
//
// Handlers: handler(rq) where rq = { req, res, route, params, query, input, ctx, db, ip, userAgent, requestId,
// cookies, sessionToken, deps, setCookie(cookieString), afterCommit(fn) }. ctx and db exist on signed-in routes only
// (db is the transaction's client; it must not be kept). On a route declared stepUp: 'download', rq.grantId is the
// grant this request used up. Return a plain object (JSON 200) or one of the reply.* values
// below. afterCommit(fn) runs fn once the request's transaction has committed (for example, kick the mail sender).
// reply.fail(err) answers with an error but lets the transaction commit (a wrong code's attempt count and log row).
// csrf.rejected and authz.denied (sampled) are written in a transaction of their own, after the refusal.
import http from 'node:http';
import { isIP } from 'node:net';
import { performance } from 'node:perf_hooks';
import { applyBaseHeaders, applyHtmlHeaders, newNonce, BASE_HEADERS, LOCKED_CSP } from './headers.js';
import { createRouter } from './router.js';
import { checkOrigin, checkCsrfToken, SAFE_METHODS } from './csrf.js';
import { checkQuery, checkInput, shapeOutput, checkOutput } from './schema.js';
import { readBody } from './body.js';
import { HttpError, errorBody, toHttpError, MESSAGES } from './errors.js';
import { parseCookies, serializeCookie, appendSetCookie, SESSION_COOKIE } from './cookies.js';
import { BUCKETS } from './ratelimit.js';
import { NOT_FOUND_CSP } from './static.js';
import { sha256Hex } from '../crypto/hmac.js';
import { audit } from '../audit/log.js';
import { useDownloadGrant } from '../auth/stepup.js';
import { readDecoy, decoyRef, decoyCtx } from '../auth/decoy.js';
import { WORDS } from '../../shared/plain-words.js';

const REPLY = Symbol('reply');
export const reply = Object.freeze({
  json: (status, body) => ({ [REPLY]: 'json', status, body }),
  empty: (status = 204) => ({ [REPLY]: 'empty', status }),
  // bytes: { status, type, body (Buffer), headers }
  bytes: (opts) => ({ [REPLY]: 'bytes', ...opts }),
  shell: (status = 200, opts = {}) => ({ [REPLY]: 'shell', status, productName: opts.productName || null }),
  notFoundPage: () => ({ [REPLY]: 'notFoundPage' }),
  // The same 404 as an unknown path (the page for a browser, the JSON body otherwise).
  notFound: () => ({ [REPLY]: 'notFound' }),
  // The handler wrote the response itself (Server-Sent Events).
  takenOver: () => ({ [REPLY]: 'takenOver' }),
  // An error answer whose transaction still commits.
  fail: (err) => ({ [REPLY]: 'fail', err }),
});

// Refusals written to the security log at most once a minute per address, route and kind (authz.denied is sampled, and
// a forged-request flood must not flood the log, nor open a transaction for each made-up cookie: finding WEB-07).
const DENIAL_EVENTS = Object.freeze({
  csrf: 'csrf.rejected', not_allowed: 'authz.denied', email_confirm_required: 'authz.denied',
  password_change_required: 'authz.denied', two_step_setup_required: 'authz.denied',
});
function createSampler(windowMs = 60_000, max = 5000) {
  const seen = new Map();
  return (key, now) => {
    const last = seen.get(key);
    if (last !== undefined && now - last < windowMs) return false;
    if (seen.size >= max) for (const [k, t] of seen) { if (now - t >= windowMs || seen.size >= max) seen.delete(k); if (seen.size < max / 2) break; }
    seen.set(key, now);
    return true;
  };
}

const RESTRICTION_ERROR = Object.freeze({
  verify_email: 'email_confirm_required',
  change_password: 'password_change_required',
  setup_two_step: 'two_step_setup_required',
});

export function clientIp(req, hops = 0) {
  let ip = req.socket?.remoteAddress || '';
  if (hops > 0) {
    const chain = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (chain.length >= hops) ip = chain[chain.length - hops];
  }
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  return isIP(ip) ? ip : '0.0.0.0';
}

// What each signed-in route demands of the session (routes.js header).
export function checkAccess(route, ctx) {
  // Sign-up's code step (the routes that take the decoy cookie) is for "the sign-up cookie" only (PHASE-1-BRIEF.md
  // §5.2): a session still waiting for its email code. A full session's email is already confirmed, and a sign-up
  // code must never open a settings window for it outside the step-up route and its per-session lock.
  if (route.decoy && ctx.status !== 'restricted') throw new HttpError('conflict', { message: WORDS.code.done });
  if (ctx.status === 'restricted') {
    const ok = route.auth === 'restricted:any' || route.auth === `restricted:${ctx.restriction}`;
    if (!ok) throw new HttpError(RESTRICTION_ERROR[ctx.restriction] || 'not_allowed');
  }
  if (route.perm && !ctx.can(route.perm)) throw new HttpError('not_allowed');
  if (route.stepUp === 'settings' && !ctx.settingsFresh) throw new HttpError('step_up_required');
}

// The answer to a request Node refuses before it reaches handle() (headers over 16 KB, a malformed request line, a
// request that took too long): written straight to the socket, with the same headers and error body as every other
// response.
export function rawErrorResponse(err, requestId) {
  const status = err?.code === 'HPE_HEADER_OVERFLOW' ? 431 : err?.code === 'ERR_HTTP_REQUEST_TIMEOUT' ? 408 : 400;
  const code = status === 431 ? 'too_large' : status === 408 ? 'unavailable' : 'invalid_input';
  const body = JSON.stringify({ error: code, message: MESSAGES[code], requestId });
  const head = [
    `HTTP/1.1 ${status} ${http.STATUS_CODES[status]}`,
    ...Object.entries(BASE_HEADERS).map(([k, v]) => `${k}: ${v}`),
    'Cache-Control: no-store',
    `Content-Security-Policy: ${LOCKED_CSP}`,
    'X-CRM-Brand-Version: 0',
    'Content-Type: application/json; charset=utf-8',
    `Content-Length: ${Buffer.byteLength(body)}`,
    'Connection: close',
  ];
  return `${head.join('\r\n')}\r\n\r\n${body}`;
}

const normEmail = (v) => (typeof v === 'string' ? v.trim().toLowerCase() : '');

export function createApp({ config, tx, limiter, logger, ids, staticFiles, handlers, routes, deps = {} }) {
  const router = createRouter(routes);
  const hmacKey = config.secrets.hmacKey;
  const strictOutput = !config.isProduction;
  const sample = createSampler();
  const clock = deps.clock || { now: () => Date.now() };

  // csrf.rejected / authz.denied: in a transaction of their own (the refused request's transaction rolled back), as
  // a passive request so the refusal never counts as activity. Only for a cookie that is a live session.
  async function logDenial(rq, err) {
    const event = DENIAL_EVENTS[err?.code];
    if (!event || !rq.route || rq.route.kind !== 'api') return;
    if (rq.sessionToken === undefined) rq.sessionToken = parseCookies(rq.req.headers.cookie).get(SESSION_COOKIE) || null;
    const cookie = rq.sessionToken;
    if (!cookie) return;
    if (!sample(`${rq.ip}|${rq.route.name}|${event}`, clock.now())) return;
    try {
      await tx.withRequest(cookie, 'passive', async (c, ctx) => {
        // Before full sign-in the log takes only authn.* rows (crm_log policy log_append): a session still waiting
        // for its email code is refused without a row.
        if (ctx.status === 'restricted') return;
        await audit(c, ctx, event, null, { outcome: 'denied', detail: { route: rq.route.name, reason: err.code === 'csrf' ? String(err.logReason || 'token').slice(0, 40) : err.code } });
      }, { requestId: rq.requestId, ip: rq.ip, userAgent: rq.userAgent });
    } catch { /* no live session, or the log is unreachable: the refusal stands either way */ }
  }

  function runAfterCommit(rq) {
    const fns = rq.after;
    rq.after = [];
    for (const fn of fns) {
      Promise.resolve().then(fn).catch((e) => logger.warn('after-commit step failed', { requestId: rq.requestId, error: String(e?.message || e).slice(0, 200) }));
    }
  }

  async function hitBuckets(rq, keyType, value) {
    for (const name of rq.route.rate) {
      if (BUCKETS[name].key === keyType) await limiter.hit(name, value);
    }
  }

  function sendJson(rq, status, body) {
    const { res } = rq;
    const text = JSON.stringify(body);
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Length', Buffer.byteLength(text));
    res.end(text);
  }

  // Unknown pages asked for by a browser get the one 404 page (the same bytes every time); everything else gets the
  // one JSON 404 (the same body every time but for its request id).
  function sendNotFound(rq, page = false) {
    const { req, res } = rq;
    const path = rq.pathname || '';
    const wantsPage = page || (req.method === 'GET' && !path.startsWith('/api/') && /text\/html/i.test(String(req.headers.accept || '')));
    if (!wantsPage) return sendError(rq, new HttpError('not_found'));
    rq.status = 404;
    res.statusCode = 404;
    res.setHeader('Content-Security-Policy', NOT_FOUND_CSP);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Length', staticFiles.notFoundPage.length);
    res.end(staticFiles.notFoundPage);
  }

  function sendError(rq, err) {
    const he = toHttpError(err);
    if (!(err instanceof HttpError)) {
      logger.error('request failed', { requestId: rq.requestId, route: rq.route?.name || 'unknown', error: String(err?.message || err).slice(0, 500), stack: config.isProduction ? undefined : err?.stack });
    } else if (err.logReason) {
      logger.warn('request refused', { requestId: rq.requestId, route: rq.route?.name || 'unknown', reason: err.logReason });
    }
    const { res } = rq;
    if (res.headersSent) { res.destroy(); return; }
    if (he.headers) for (const [k, v] of Object.entries(he.headers)) res.setHeader(k, v);
    sendJson(rq, he.status, errorBody(he, rq.requestId));
  }

  function send(rq, result) {
    const { res, route } = rq;
    const kind = result && typeof result === 'object' ? result[REPLY] : undefined;
    if (kind === 'takenOver') return;
    if (kind === 'fail') return sendError(rq, result.err);
    if (kind === 'notFoundPage') return sendNotFound(rq, true);
    if (kind === 'notFound') return sendNotFound(rq);
    if (kind === 'shell') {
      const nonce = newNonce();
      const body = staticFiles.shell(nonce, { productName: result.productName });
      applyHtmlHeaders(res, nonce);
      res.statusCode = result.status;
      res.setHeader('Content-Length', body.length);
      res.end(body);
      return;
    }
    if (kind === 'empty') { res.statusCode = result.status; res.end(); return; }
    if (kind === 'bytes') {
      res.statusCode = result.status || 200;
      if (result.headers) for (const [k, v] of Object.entries(result.headers)) res.setHeader(k, v);
      res.setHeader('Content-Type', result.type);
      res.setHeader('Content-Length', result.body.length);
      res.end(result.body);
      return;
    }
    let status = 200, body = result;
    if (kind === 'json') ({ status, body } = result);
    if (body === undefined || body === null) body = {};
    if (route.output && status < 300) {
      body = shapeOutput(route.output, body);
      if (strictOutput) {
        const chk = checkOutput(route.output, body);
        if (!chk.ok) throw new Error(`response of ${route.name} does not match its output schema: ${JSON.stringify(chk.fields)}`);
      }
    }
    sendJson(rq, status, body);
  }

  // The checks every signed-in request makes once its context is known (a session's, or sign-up's decoy's).
  function admit(rq, ctx) {
    const { req, route } = rq;
    // A session still waiting for its email code shows no brand version: sign-up's decoy has none to show.
    rq.res.setHeader('X-CRM-Brand-Version', ctx.restriction === 'verify_email' ? '0' : String(ctx.brandVersion ?? 0));
    rq.ctx = ctx;
    if (!SAFE_METHODS.has(req.method)) checkCsrfToken(req, hmacKey, rq.sessionToken);
    checkAccess(route, ctx);
  }

  async function signedIn(rq, handler) {
    const { req, route } = rq;
    const cookie = rq.sessionToken;
    if (!cookie) throw new HttpError('signed_out');
    const mode = route.auth === 'passive' || req.headers['x-crm-passive'] === '1' ? 'passive' : 'active';
    try {
      return await tx.withRequest(cookie, mode, async (db, ctx) => {
        admit(rq, ctx);
        // A download uses up its single-use grant in its own transaction (API.md §0 Downloads): no grant for this
        // session, path and filters → 403 step_up_required, and the page asks for a new code.
        if (route.stepUp === 'download') {
          rq.grantId = await useDownloadGrant(db, ctx, { grantId: rq.input?.grantId, route: rq.pathname, filters: rq.input?.filters });
        }
        rq.db = db;
        try { return await handler(rq); } finally { rq.db = null; }
      }, { requestId: rq.requestId, ip: rq.ip, userAgent: rq.userAgent });
    } catch (e) {
      // Sign-up's decoy cookie matches no session. While it lives it is answered on every route exactly as the real
      // sign-up cookie (a session restricted to "verify_email") is; afterwards, like a session that has ended.
      if (e.sessionStatus === 'none' && await liveDecoy(cookie)) {
        admit(rq, decoyCtx({ requestId: rq.requestId, ip: rq.ip, userAgent: rq.userAgent }));
        rq.db = null;
        return handler(rq);
      }
      if (e.sessionStatus && cookie) appendSetCookie(rq.res, serializeCookie(SESSION_COOKIE, '', { expire: true }));
      // A cookie that is no session counts against its address (finding WEB-07).
      if (e.sessionStatus === 'none' && cookie) await limiter.add('ip_unverified', rq.ip);
      throw e;
    }
  }

  async function liveDecoy(cookie) {
    const d = readDecoy(hmacKey, cookie);
    if (!d || d.endsAt <= clock.now()) return false;
    return !(await limiter.remembered('decoy_ended', decoyRef(cookie)));
  }

  async function handle(req, res) {
    const started = performance.now();
    const rq = {
      req, res, requestId: ids.requestId(), ip: clientIp(req, config.trustProxyHops), userAgent: String(req.headers['user-agent'] || '').slice(0, 300),
      route: null, params: {}, query: {}, input: undefined, ctx: null, db: null, deps, pathname: '',
      setCookie: (c) => appendSetCookie(res, c), after: [],
    };
    rq.afterCommit = (fn) => { rq.after.push(fn); };
    applyBaseHeaders(res);
    res.on('finish', () => {
      logger.info('request', {
        requestId: rq.requestId, route: rq.route?.name || 'unknown', method: req.method, status: res.statusCode,
        ms: Math.round(performance.now() - started), tenant: rq.ctx?.tenantId, person: rq.ctx?.userId,
      });
    });
    try {
      let url;
      try { url = new URL(req.url, 'http://localhost'); } catch { url = null; }
      if (!url || req.url.length > 2048) return sendNotFound(rq);
      rq.pathname = url.pathname;
      const m = router.match(req.method, url.pathname);
      const handler = m && handlers[m.route.handler];
      if (!m || typeof handler !== 'function') return sendNotFound(rq);
      const { route } = m;
      rq.route = route;
      rq.params = m.params;
      // The address's buckets first, so a refused request (a forged one, a bad query) counts too (finding WEB-07).
      await hitBuckets(rq, 'ip', rq.ip);
      if (route.kind === 'api') {
        checkOrigin(req, config.appOrigin);
        rq.query = checkQuery(route.query, url.searchParams);
      }
      rq.cookies = parseCookies(req.headers.cookie);
      rq.sessionToken = rq.cookies.get(SESSION_COOKIE) || null;
      // An address that keeps sending cookies that are no session is refused before any per-cookie counter or
      // transaction (finding WEB-07: each made-up cookie used to add a row and open a transaction).
      if (route.auth !== 'public' && rq.sessionToken) await limiter.check('ip_unverified', rq.ip);
      await hitBuckets(rq, 'session', rq.sessionToken ? sha256Hex(Buffer.from(rq.sessionToken)) : `ip:${rq.ip}`);
      const body = await readBody(req, route.body);
      rq.input = route.body.type === 'json' ? checkInput(route.input, body) : body;
      await hitBuckets(rq, 'email', normEmail(rq.input?.email ?? rq.input?.newEmail));
      const result = route.auth === 'public' ? await handler(rq) : await signedIn(rq, handler);
      runAfterCommit(rq);
      send(rq, result);
    } catch (e) {
      rq.after = [];
      const denial = e instanceof HttpError ? e : (e?.code === '42501' ? toHttpError(e) : null);
      if (denial && DENIAL_EVENTS[denial.code]) await logDenial(rq, denial);
      sendError(rq, e);
    }
  }

  function listen(port, host = '127.0.0.1') {
    const server = http.createServer({
      maxHeaderSize: 16 * 1024,
      headersTimeout: 15_000,
      requestTimeout: 30_000,
      keepAliveTimeout: 5_000,
    }, (req, res) => { handle(req, res).catch(() => { try { res.destroy(); } catch { /* gone */ } }); });
    server.keepAliveTimeout = 5_000;
    server.on('clientError', (err, socket) => {
      // A connection that broke, or one already answered, gets nothing more.
      if (err.code === 'ECONNRESET' || !socket.writable || socket.bytesWritten > 0) { socket.destroy(); return; }
      const requestId = ids.requestId();
      logger.warn('request refused', { requestId, route: 'unknown', reason: err.code || 'client error' });
      socket.end(rawErrorResponse(err, requestId));
    });
    return new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, host, () => { server.off('error', reject); resolve(server); });
    });
  }

  return Object.freeze({ handle, listen, router });
}
