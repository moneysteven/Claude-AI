// HttpError and the one error body every failure uses: {error, message, fields?, requestId} (API.md §0).
// Messages are plain words from a fixed table; nothing from the code, the database or the request ever goes in them.

export const MESSAGES = Object.freeze({
  invalid_input: 'Please check the highlighted boxes.',
  signed_out: 'You were signed out. Please sign in again.',
  csrf: 'This request was refused to keep your account safe. Please reload the page and try again.',
  not_allowed: "Your access level doesn't include this. Ask your business's owner.",
  step_up_required: 'To keep your business safe, please type the 6-digit code we email you.',
  email_confirm_required: 'Please confirm your email address first. Type the 6-digit code we sent you.',
  password_change_required: 'Please choose your own password first.',
  two_step_setup_required: 'Please set up two-step sign-in first.',
  not_found: "We couldn't find that. It may have been deleted.",
  changed_elsewhere: 'Someone else just changed this. Here is the latest version.',
  conflict: 'That clashes with something already saved. Please check and try again.',
  too_large: 'That is too big to send. Please choose something smaller.',
  unsupported_type: 'That kind of file or data is not accepted here.',
  paused: "Your account has been paused. Please contact your business's owner.",
  too_many: 'Too many tries. Please wait a little and try again.',
  unavailable: 'We are busy right now. Please try again in a minute.',
  server_error: 'Something went wrong on our side. Please try again.',
});

const STATUS = Object.freeze({
  invalid_input: 400, signed_out: 401, csrf: 403, not_allowed: 403, step_up_required: 403,
  email_confirm_required: 403, password_change_required: 403, two_step_setup_required: 403,
  not_found: 404, changed_elsewhere: 409, conflict: 409, too_large: 413, unsupported_type: 415, paused: 423,
  too_many: 429, unavailable: 503, server_error: 500,
});

export class HttpError extends Error {
  // new HttpError(404, 'not_found') or new HttpError('not_found'); opts: {message, fields, headers, extra}
  constructor(status, code, opts = {}) {
    if (typeof status === 'string') { opts = code || {}; code = status; status = STATUS[code]; }
    super(code);
    this.name = 'HttpError';
    this.status = status || 500;
    this.code = MESSAGES[code] ? code : 'server_error';
    this.publicMessage = typeof opts.message === 'string' ? opts.message : MESSAGES[this.code];
    this.fields = opts.fields || undefined;
    this.headers = opts.headers || undefined;
    this.extra = opts.extra || undefined;   // extra safe keys for the body (for example {current} on changed_elsewhere)
    this.expose = true;
  }
}

export function errorBody(err, requestId) {
  const body = { error: err.code, message: err.publicMessage };
  if (err.fields) body.fields = err.fields;
  if (err.extra) for (const [k, v] of Object.entries(err.extra)) if (!(k in body)) body[k] = v;
  body.requestId = requestId;
  return body;
}

// What the person sees for a 500: a short code made from the request id, nothing else (UI.md §18).
export function supportCode(requestId) {
  const s = String(requestId || '').replace(/[^0-9a-f]/gi, '').slice(0, 8).toUpperCase();
  return s.length === 8 ? `${s.slice(0, 4)}-${s.slice(4)}` : '';
}

// Turns any thrown value into an HttpError. Database refusals map to the same answers the routes give, so a guard
// that fires in the database looks exactly like a check in the server.
export function toHttpError(err) {
  if (err instanceof HttpError) return err;
  if (err && typeof err.code === 'string' && /^[0-9A-Z]{5}$/.test(err.code)) {
    if (err.code === '42501') {
      return new HttpError(err.hint === 'step_up' ? 'step_up_required' : 'not_allowed');
    }
    if (err.code === '23505') return new HttpError('conflict');
    if (err.code === '23503' || err.code === 'P0002') return new HttpError('not_found');
    // The database's own time-zone check (schema.sql PART 3, pg_timezone_names) names the box it refused.
    if (err.code === '23514' && /^unknown time zone\b/.test(String(err.message || ''))) return new HttpError('invalid_input', { fields: { timeZone: 'format' } });
    if (err.code === '23514' || err.code === '22001' || err.code === '22P02' || err.code === '23502') return new HttpError('invalid_input');
    if (err.code === '40001' || err.code === '40P01' || err.code === '55P03' || err.code === '57014') return new HttpError('unavailable');
  }
  return new HttpError('server_error');
}
