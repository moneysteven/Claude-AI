// The fixed list of error codes clients can see (docs/API.md section 1.1).
// Messages are short and calm. Nothing here ever carries input values, upstream text,
// stack traces, SQL or configuration.

export const ERRORS = Object.freeze({
  invalid_request: [400, "Some details are missing or not quite right."],
  idempotency_key_required: [400, "Please try again."],
  unauthenticated: [401, "Please sign in again."],
  email_not_confirmed: [403, "Please confirm your email first."],
  forbidden: [403, "You can't do that from here."],
  reauth_required: [403, "For your safety, please sign in again to continue."],
  not_found: [404, "We couldn't find that."],
  method_not_allowed: [405, "That isn't supported."],
  seller_not_ready: [409, "Set up selling with Whop first."],
  seller_conflict: [409, "This email is already linked to another seller. Please contact support."],
  product_paused: [409, "This product is paused right now."],
  product_not_ready: [409, "This product needs its file before it can be sold."],
  cannot_buy_own_product: [409, "You can't buy your own product."],
  already_owned: [409, "You already have this. You'll find it in Purchases."],
  download_locked: [409, "This unlocks after Whop confirms your payment."],
  download_unavailable: [409, "This download is no longer available."],
  refund_not_possible: [409, "Whop can't refund this sale."],
  refund_in_progress: [409, "A refund for this sale is already on its way."],
  request_in_progress: [409, "That's still being processed. Please wait a moment."],
  payload_too_large: [413, "That's too large to send."],
  unsupported_media_type: [415, "Please send JSON."],
  price_below_minimum: [422, "The lowest price is US$9.00."],
  price_above_maximum: [422, "The highest price is US$10,000.00."],
  refund_amount_too_high: [422, "That's more than is left to refund."],
  idempotency_key_reused: [422, "Please try again."],
  rate_limited: [429, "Too many tries. Please wait a moment."],
  internal_error: [500, "Something went wrong on our side. Please try again."],
  upstream_rejected: [502, "We couldn't set this up with Whop. Please try again later."],
  upstream_unavailable: [503, "Whop isn't answering right now. Please try again in a minute."],
  service_unavailable: [503, "Please try again in a minute."],
});

export class ApiError extends Error {
  /**
   * @param {keyof typeof ERRORS} code
   * @param {{ fields?: {field: string, rule: string}[], retryAfter?: number, allow?: string, cause?: unknown }} [extra]
   */
  constructor(code, extra = {}) {
    if (!Object.hasOwn(ERRORS, code)) code = "internal_error";
    super(code);
    this.name = "ApiError";
    this.code = code;
    this.status = ERRORS[code][0];
    this.fields = extra.fields;
    this.retryAfter = extra.retryAfter;
    this.allow = extra.allow;
    if (extra.cause !== undefined) this.cause = extra.cause;
  }
}

export function errorBody(code, requestId, fields) {
  const [, message] = ERRORS[code] || ERRORS.internal_error;
  const error = { code: Object.hasOwn(ERRORS, code) ? code : "internal_error", message };
  if (Array.isArray(fields) && fields.length) {
    error.fields = fields.slice(0, 20).map((f) => ({ field: String(f.field).slice(0, 64), rule: String(f.rule).slice(0, 64) }));
  }
  error.requestId = requestId;
  return { error };
}
