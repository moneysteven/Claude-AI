// Strict input validation (docs/DESIGN.md section 9.3).
// - Unknown fields are refused, so a client sending feeCents, accountId, price or total gets 400.
// - __proto__ / constructor / prototype keys are refused at any depth (see readJson in http/body.js).
// - Strings: Unicode NFC, trimmed, no control characters (newline allowed only where stated),
//   well-formed UTF-16, length counted in code points.
// - Cents: Number.isSafeInteger.
// - Validated values are copied into new plain objects (no inherited keys).

import { ApiError } from "./http/errors.js";
import { MIN_PRICE_CENTS, MAX_PRICE_CENTS } from "./money.js";

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const WHOP_ID_RE = {
  biz: /^biz_[A-Za-z0-9]{4,64}$/,
  prod: /^prod_[A-Za-z0-9]{4,64}$/,
  plan: /^plan_[A-Za-z0-9]{4,64}$/,
  pay: /^pay_[A-Za-z0-9]{4,64}$/,
  ch: /^ch_[A-Za-z0-9]{4,64}$/,
  hook: /^hook_[A-Za-z0-9]{4,64}$/,
  msg: /^msg_[A-Za-z0-9]{4,64}$/,
};
export const IDEMPOTENCY_KEY_RE = /^[A-Za-z0-9_-]{16,128}$/;
export const COUNTRY_RE = /^[A-Z]{2}$/;


// Control characters, line/paragraph separators and bidi overrides. Tab is refused too.
const CONTROL_ALL = /[\u0000-\u001F\u007F-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069]/;
const CONTROL_EXCEPT_LF = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069]/;

export function isUuid(v) {
  return typeof v === "string" && UUID_RE.test(v);
}

export function isWhopId(type, v) {
  return typeof v === "string" && WHOP_ID_RE[type].test(v);
}

function wellFormed(s) {
  if (typeof s.isWellFormed === "function") return s.isWellFormed();
  return !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);
}

// ---- field rules ---------------------------------------------------------------------------------

/** Text: NFC, trimmed, code-point length in [min, max]. */
export function text({ min = 0, max, multiline = false, required = false } = {}) {
  return {
    required,
    check(value, name, fail) {
      if (typeof value !== "string") return fail(name, "string");
      if (!wellFormed(value)) return fail(name, "text");
      let s = value.normalize("NFC");
      if (multiline) s = s.replace(/\r\n?/g, "\n");
      if ((multiline ? CONTROL_EXCEPT_LF : CONTROL_ALL).test(s)) return fail(name, "no_control_characters");
      s = s.trim();
      const len = [...s].length;
      if (len < min || len > max) return fail(name, `length_${min}_to_${max}`);
      return s;
    },
  };
}

export function pattern(re, rule, { required = false } = {}) {
  return {
    required,
    check(value, name, fail) {
      if (typeof value !== "string" || !re.test(value)) return fail(name, rule);
      return value;
    },
  };
}

export function oneOf(values, { required = false } = {}) {
  return {
    required,
    check(value, name, fail) {
      if (typeof value !== "string" || !values.includes(value)) return fail(name, "one_of");
      return value;
    },
  };
}

export function literalTrue({ required = true } = {}) {
  return {
    required,
    check(value, name, fail) {
      if (value !== true) return fail(name, "must_be_true");
      return true;
    },
  };
}

export function integer({ min, max, required = false } = {}) {
  return {
    required,
    check(value, name, fail) {
      if (typeof value !== "number" || !Number.isSafeInteger(value)) return fail(name, "integer");
      if (value < min || value > max) return fail(name, `range_${min}_to_${max}`);
      return value;
    },
  };
}

/** Price in cents. Not an integer -> 400. Below US$9 -> 422 price_below_minimum. Above cap -> 422. */
export function priceCents({ required = false } = {}) {
  return {
    required,
    check(value, name, fail) {
      if (typeof value !== "number" || !Number.isSafeInteger(value)) return fail(name, "integer_cents");
      if (value < MIN_PRICE_CENTS) throw new ApiError("price_below_minimum");
      if (value > MAX_PRICE_CENTS) throw new ApiError("price_above_maximum");
      return value;
    },
  };
}

// ---- objects -------------------------------------------------------------------------------------

/**
 * Validates a plain JSON object against { field: rule }. Unknown fields are refused.
 * Returns a fresh object holding only the validated fields.
 * @param {Record<string, {required: boolean, check: Function}>} shape
 * @param {{ atLeastOne?: boolean }} [opts]
 */
export function object(shape, { atLeastOne = false } = {}) {
  return function validate(input) {
    const fields = [];
    const fail = (field, rule) => {
      fields.push({ field, rule });
      return undefined;
    };
    if (input === null || typeof input !== "object" || Array.isArray(input)) {
      throw new ApiError("invalid_request", { fields: [{ field: "(body)", rule: "object" }] });
    }
    for (const key of Object.keys(input)) {
      if (!Object.hasOwn(shape, key)) fail(key.slice(0, 64), "unknown_field");
    }
    const out = {};
    for (const [key, rule] of Object.entries(shape)) {
      if (!Object.hasOwn(input, key) || input[key] === undefined) {
        if (rule.required) fail(key, "required");
        continue;
      }
      const value = rule.check(input[key], key, fail);
      if (value !== undefined) out[key] = value;
    }
    if (atLeastOne && fields.length === 0 && Object.keys(out).length === 0) fail("(body)", "at_least_one_field");
    if (fields.length) throw new ApiError("invalid_request", { fields });
    return out;
  };
}

export const emptyBody = object({});

// ---- request schemas (docs/API.md) ---------------------------------------------------------------

export const schemas = {
  sellerCreate: object({
    consent: literalTrue({ required: true }),
    country: pattern(COUNTRY_RE, "country_code"),
    displayName: text({ min: 1, max: 80 }),
  }),
  productCreate: object({
    title: text({ min: 1, max: 80, required: true }),
    description: text({ min: 0, max: 1500, multiline: true }),
    priceCents: priceCents({ required: true }),
  }),
  productUpdate: object(
    {
      title: text({ min: 1, max: 80 }),
      description: text({ min: 0, max: 1500, multiline: true }),
      priceCents: priceCents(),
    },
    { atLeastOne: true },
  ),
  fileUpload: object({
    contentType: oneOf(
      ["application/pdf", "application/epub+zip", "application/zip", "audio/mpeg", "video/mp4", "image/png", "image/jpeg"],
      { required: true },
    ),
    sizeBytes: integer({ min: 1, max: 209_715_200, required: true }),
  }),
  checkoutCreate: object({
    productId: pattern(UUID_RE, "uuid", { required: true }),
  }),
  refundCreate: object({
    amountCents: integer({ min: 1, max: 100_000_000 }),
  }),
};

// ---- query strings -------------------------------------------------------------------------------

const CURSOR_RE = /^[A-Za-z0-9_-]{1,200}$/;

/** Validates a list query: status (from a list), limit 1..50 (default 20), opaque cursor. */
export function listQuery(params, statuses) {
  const fields = [];
  const out = { status: "all", limit: 20, cursor: null };
  if (params.has("status")) {
    const s = params.get("status");
    if (!statuses.includes(s)) fields.push({ field: "status", rule: "one_of" });
    else out.status = s;
  }
  if (params.has("limit")) {
    const raw = params.get("limit");
    if (!/^\d{1,2}$/.test(raw) || Number(raw) < 1 || Number(raw) > 50) fields.push({ field: "limit", rule: "range_1_to_50" });
    else out.limit = Number(raw);
  }
  if (params.has("cursor")) {
    const c = params.get("cursor");
    if (!CURSOR_RE.test(c)) fields.push({ field: "cursor", rule: "cursor" });
    else out.cursor = c;
  }
  if (fields.length) throw new ApiError("invalid_request", { fields });
  return out;
}
