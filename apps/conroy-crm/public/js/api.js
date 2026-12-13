// The one way the page talks to the server (UI.md §20, API.md §0): same origin, JSON, the CSRF header on every state
// change, X-CRM-Passive on background calls. Failures become ApiError with the server's plain message; no connection
// becomes code "offline". Hooks (main.js): every answered active call counts as activity (the idle timer, idle.js);
// 401 on a signed-in page → the signed-out page; 423 → the paused page; 403 step_up_required → the code panel
// (codepanel.js), then the same call once more; a newer X-CRM-Brand-Version on any answer → the brand is drawn again.
let csrfToken = null;
const hooks = { activity: null, signedOut: null, paused: null, stepUp: null, brandVersion: null };

export function setCsrf(token) { csrfToken = token || null; }
export function getCsrf() { return csrfToken; }

// onApi({ activity(), signedOut(error), paused(error), stepUp() → Promise<boolean>, brandVersion(v) }): the page's
// reactions; any may be left out.
export function onApi(next) { Object.assign(hooks, next); }

export const OFFLINE_MESSAGE = "You're offline. We'll try again when you're back.";
export const PROBLEM_MESSAGE = 'Something went wrong on our side. Please try again.';

export class ApiError extends Error {
  constructor(status, code, message, requestId = null, fields = null, body = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.fields = fields;
    this.body = body;
  }
}

// The short code a person reads out for "Something went wrong" (UI.md §18), made from the request id.
export function supportCode(requestId) {
  const s = String(requestId || '').replace(/[^0-9a-f]/gi, '').slice(0, 8).toUpperCase();
  return s.length === 8 ? `${s.slice(0, 4)}-${s.slice(4)}` : '';
}

// One request. body: a JSON value, or { blob, headers } for a picture (the logo upload).
async function send(method, path, body, { passive = false, signal, quiet = false, stepUp = true } = {}) {
  if (!path.startsWith('/api/')) throw new Error('api() is for /api paths only');
  const headers = { Accept: 'application/json' };
  let payload;
  if (body && body.blob instanceof Blob) {
    Object.assign(headers, body.headers || {});
    headers['Content-Type'] = body.blob.type || 'application/octet-stream';
    payload = body.blob;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  if (method !== 'GET' && csrfToken) headers['X-CRM-CSRF'] = csrfToken;
  if (passive) headers['X-CRM-Passive'] = '1';
  let res;
  try {
    res = await fetch(path, { method, headers, signal, credentials: 'same-origin', cache: 'no-store', redirect: 'error', body: payload });
  } catch (e) {
    if (e && e.name === 'AbortError') throw e;
    throw new ApiError(0, 'offline', OFFLINE_MESSAGE);
  }
  const bv = Number(res.headers.get('x-crm-brand-version') || 0);
  if (bv > 0) hooks.brandVersion?.(bv);
  let data = null;
  if ((res.headers.get('content-type') || '').startsWith('application/json')) data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new ApiError(res.status, data?.error || 'server_error', data?.message || PROBLEM_MESSAGE, data?.requestId || null, data?.fields || null, data);
    // A settings change without a fresh code: the code panel, then this same call once more.
    if (res.status === 403 && err.code === 'step_up_required' && stepUp && hooks.stepUp) {
      if (await hooks.stepUp()) return send(method, path, body, { passive, signal, quiet, stepUp: false });
    }
    if (!quiet && res.status === 401) hooks.signedOut?.(err);
    if (!quiet && res.status === 423) hooks.paused?.(err);
    throw err;
  }
  if (!passive) hooks.activity?.();
  return data;
}

// quiet: no signed-out or paused reaction (sign-in, sign-up and the other public calls handle their own answers).
// stepUp: false → a 403 step_up_required is returned as an error instead of opening the code panel.
export function api(method, path, body, opts = {}) {
  return send(method, path, body, opts);
}

// POST /api/brand/logo: the PNG the browser drew, with what the owner chose (API.md §2.2).
//   meta: { originalType, originalBytes, kind: 'upload' | 'initials', initials?, initialsColor? }
export function uploadLogo(png, meta, opts = {}) {
  const headers = {
    'X-CRM-Original-Type': meta.originalType,
    'X-CRM-Original-Bytes': String(meta.originalBytes),
    'X-CRM-Logo-Kind': meta.kind || 'upload',
  };
  if (meta.kind === 'initials') {
    headers['X-CRM-Initials'] = encodeURIComponent(meta.initials);
    headers['X-CRM-Initials-Color'] = meta.initialsColor;
  }
  return send('POST', '/api/brand/logo', { blob: png, headers }, opts);
}
