// A fake Whop API behind a fetch stub. No network.
// Every request is checked against the pinned OpenAPI subset (test/fixtures/whop-openapi-subset.json,
// extracted from the spec by scripts/dev/extract-openapi-subset.mjs) AND against what our design says
// we send: path, method, headers (Authorization, Api-Version-Date, Idempotency-Key format), query and
// body (allowed fields, types, enums, max lengths, money with at most two decimals, the 3% fee).
// Problems are collected in `violations`; the harness fails the test when there are any.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createHash, randomBytes } from "node:crypto";

const here = dirname(fileURLToPath(import.meta.url));
export const SPEC = JSON.parse(readFileSync(join(here, "..", "fixtures", "whop-openapi-subset.json"), "utf8"));

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const IDEM_FORMATS = {
  createAccount: new RegExp(`^mc:seller:v1:${UUID}$`),
  createAccountLink: new RegExp(`^mc:link:v1:${UUID}$`),
  createProduct: new RegExp(`^mc:product:v1:${UUID}$`),
  updateProduct: new RegExp(`^mc:product-update:v1:${UUID}$`),
  createCheckoutConfiguration: new RegExp(`^mc:checkout:v1:${UUID}$`),
  deleteCheckoutConfiguration: new RegExp(`^mc:checkout-delete:v1:${UUID}$`),
  refundPayment: new RegExp(`^(mc:refund:v1:${UUID}|mc:refund-dup:v1:pay_[A-Za-z0-9]{4,64})$`),
};
// What the design says each body may contain (a strict subset of the spec's properties).
const OUR_BODY_FIELDS = {
  createAccount: ["email", "title", "external_id", "metadata", "country", "send_customer_emails"],
  createAccountLink: ["account_id", "use_case", "return_url", "refresh_url"],
  createProduct: ["account_id", "title", "description"],
  updateProduct: ["title", "description"],
  createCheckoutConfiguration: ["account_id", "mode", "variant", "redirect_url", "metadata"],
  refundPayment: ["partial_amount", "metadata"],
};
const OUR_VARIANT_FIELDS = ["force_create_new_plan", "currency", "billing_type", "initial_price", "application_fee_amount", "product_id", "title", "visibility", "unlimited_stock"];

const ops = Object.values(SPEC.operations).map((op) => ({
  ...op,
  re: new RegExp(`^${op.path.replace(/\{[^}]+\}/g, "([^/]+)")}$`),
  literal: !op.path.includes("{"),
}));
// literal paths (/accounts/me) before templated ones (/accounts/{id})
ops.sort((a, b) => Number(b.literal) - Number(a.literal));

function typeOf(v) {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  if (typeof v === "number") return Number.isInteger(v) ? "integer" : "number";
  return typeof v;
}

/** Checks a value against a "lite" schema from the subset. Returns a list of problems. */
export function checkSchema(schema, value, path = "body") {
  const problems = [];
  if (!schema || Object.keys(schema).length === 0) return problems;
  if (value === null) {
    if (!schema.nullable) problems.push(`${path}: null not allowed`);
    return problems;
  }
  if (schema.anyOf) {
    const okAny = schema.anyOf.some((s) => checkSchema(s, value, path).length === 0);
    if (!okAny) problems.push(`${path}: matches no alternative`);
    return problems;
  }
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const t = typeOf(value);
    const okType = types.some((x) => x === t || (x === "number" && t === "integer"));
    if (!okType) {
      problems.push(`${path}: expected ${types.join("|")}, got ${t}`);
      return problems;
    }
  }
  if (schema.enum && !schema.enum.includes(value)) problems.push(`${path}: ${JSON.stringify(value)} not in enum`);
  if (typeof value === "string" && schema.maxLength !== undefined && value.length > schema.maxLength) problems.push(`${path}: longer than ${schema.maxLength}`);
  if (typeof value === "number" && schema.maximum !== undefined && value > schema.maximum) problems.push(`${path}: above ${schema.maximum}`);
  if (typeOf(value) === "object") {
    if (schema.properties) {
      for (const k of Object.keys(value)) {
        if (!Object.hasOwn(schema.properties, k)) {
          if (schema.additionalProperties !== true) problems.push(`${path}.${k}: not in the spec`);
        } else {
          problems.push(...checkSchema(schema.properties[k], value[k], `${path}.${k}`));
        }
      }
      for (const r of schema.required || []) if (!Object.hasOwn(value, r)) problems.push(`${path}.${r}: required by the spec`);
    } else if (schema.propertyNames) {
      for (const k of Object.keys(value)) if (!schema.propertyNames.includes(k)) problems.push(`${path}.${k}: not in the spec`);
    }
  }
  if (Array.isArray(value) && schema.items) value.forEach((v, i) => problems.push(...checkSchema(schema.items, v, `${path}[${i}]`)));
  return problems;
}

function maxTwoDecimals(n) {
  return typeof n === "number" && Number.isFinite(n) && /^-?\d+(\.\d{1,2})?$/.test(JSON.stringify(n));
}

function money(cents) {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return { amount: `${sign}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, "0")}`, currency: "usd", decimals: 2, display_decimals: 2 };
}

const id = (prefix) => `${prefix}_${randomBytes(9).toString("base64").replace(/[^A-Za-z0-9]/g, "").slice(0, 12).padEnd(12, "x")}`;

function errorJson(status, type, message) {
  return { status, json: { error: { type, message } } };
}

/**
 * @param {{ apiKey: string, platformId: string, appOrigin: string, env?: "production"|"sandbox", clock: { now(): number } }} opts
 */
export function createFakeWhop(opts) {
  const base = opts.env === "sandbox" ? "https://sandbox-api.whop.com/api/v1" : "https://api.whop.com/api/v1";
  const nowIso = () => new Date(opts.clock.now()).toISOString();
  // Whop's payment.updated_at moves forward on every change, even when the test clock stands still.
  let lastUpdate = 0;
  const bumpIso = () => {
    lastUpdate = Math.max(opts.clock.now(), lastUpdate + 1);
    return new Date(lastUpdate).toISOString();
  };
  const state = {
    accounts: new Map(),
    products: new Map(),
    checkouts: new Map(),
    payments: new Map(),
    idem: new Map(),
  };
  const calls = [];
  const violations = [];
  const faults = new Map(); // operationId -> [fault, ...]
  const hooks = new Map(); // operationId -> fn(req) -> response override

  const violate = (opId, msg) => violations.push(`${opId}: ${msg}`);

  function accountJson(a) {
    return structuredClone(a);
  }

  function paymentListItem(p) {
    const cents = (m) => (m === null ? null : Math.round(Number(m.amount) * 100));
    const co = state.checkouts.get(p.checkout_configuration_id);
    const feeDollars = co ? co.variant.application_fee_amount : null;
    return {
      id: p.id,
      status: p.status,
      substatus: p.substatus,
      currency: p.currency,
      total: cents(p.total) / 100,
      subtotal: cents(p.subtotal) / 100,
      refunded_amount: cents(p.refunded_amount) / 100,
      refundable: p.refundable,
      checkout_configuration_id: p.checkout_configuration_id,
      metadata: p.metadata,
      created_at: p.created_at,
      paid_at: p.paid_at,
      application_fee: p.__fee_override !== undefined
        ? p.__fee_override
        : feeDollars === null
          ? null
          : { id: id("apfee"), amount: feeDollars, amount_captured: feeDollars, amount_refunded: 0, currency: "usd", created_at: p.created_at },
    };
  }

  // ---- operation handlers -----------------------------------------------------------------------
  const handlers = {
    createAccount(req) {
      const b = req.body;
      if (b.reassign_external_id !== undefined) violate("createAccount", "must never send reassign_external_id");
      if (typeof b.email !== "string" || !b.email.includes("@")) violate("createAccount", "email required for a subaccount");
      if (!new RegExp(`^${UUID}$`).test(b.external_id)) violate("createAccount", "external_id must be our user UUID");
      if (req.idempotencyKey !== `mc:seller:v1:${b.external_id}`) violate("createAccount", "Idempotency-Key must be mc:seller:v1:<userId>");
      if (b.send_customer_emails !== true) violate("createAccount", "send_customer_emails must be true");
      if (!b.metadata || b.metadata.mc_user_id !== b.external_id) violate("createAccount", "metadata.mc_user_id must equal external_id");
      for (const a of state.accounts.values()) {
        if (a.external_id === b.external_id) {
          if (a.email !== b.email) return errorJson(409, "conflict", "external_id is already used by another subaccount");
          return { status: 201, json: accountJson(a) };
        }
      }
      const a = {
        id: id("biz"),
        email: b.email,
        title: b.title,
        external_id: b.external_id,
        metadata: b.metadata,
        country: b.country || "US",
        status: "active",
        parent_account: { id: opts.platformId, title: "Meet Conroy", route: "meet-conroy", logo_url: null },
        verification: { individual: null, business: null },
        capabilities: {
          accept_bank_payments: "inactive", accept_bnpl_payments: "inactive", accept_card_payments: "active",
          accept_card_present_payments: "inactive", bank_deposit: "inactive", card_deposit: "inactive", card_issuing: "inactive",
          crypto_deposit: "inactive", crypto_payout: "inactive", instant_payout: "inactive", run_ads: "inactive",
          standard_payout: "inactive", transfer: "inactive",
        },
        required_actions: [
          { action: "verify_identity", status: "required", title: "Complete your identity verification", description: "Complete verification to withdraw your earnings.", cta: "https://whop.com/verify/xyz", cta_label: "Verify", icon_url: null, blocked_capabilities: ["standard_payout"] },
        ],
        created_at: nowIso(),
      };
      state.accounts.set(a.id, a);
      return { status: 201, json: accountJson(a) };
    },

    retrieveAccount(req) {
      const a = state.accounts.get(req.pathParams[0]);
      if (!a) return errorJson(404, "not_found", "account not found");
      return { status: 200, json: accountJson(a) };
    },

    listAccounts(req) {
      const q = req.query;
      if (q.parent_account_id !== undefined) violate("listAccounts", "parent_account_id needs payout:account:read: never sent");
      if (!new RegExp(`^${UUID}$`).test(q.external_id || "")) violate("listAccounts", "external_id must be our user UUID (exact match)");
      const items = [...state.accounts.values()].filter((a) => a.external_id === q.external_id);
      return { status: 200, json: { data: items.slice(0, Number(q.first || 10)).map(accountJson), page_info: { end_cursor: null, start_cursor: null, has_next_page: false, has_previous_page: false } } };
    },

    retrieveRequestingAccount() {
      return { status: 200, json: { id: opts.platformId, title: "Meet Conroy", parent_account: null } };
    },

    listPermissions(req) {
      const actions = (req.query.actions || "").split(",").filter(Boolean);
      return { status: 200, json: { data: actions.map((action) => ({ action, granted: action !== "payout:withdraw_funds" })) } };
    },

    retrieveAccountFees(req) {
      return {
        status: 200,
        json: {
          account_id: req.pathParams[0],
          parent_account_id: null,
          subaccount_fee_mode: "platform_pays",
          child_markups: { payments: { adjustable: true, percentage: 3, source: "custom", maximum: { percentage: 25, fixed: null }, default: { percentage: 0, fixed: null }, fixed: money(0), unadjustable_reason: null } },
        },
      };
    },

    createAccountLink(req) {
      const b = req.body;
      if (!state.accounts.has(b.account_id)) return errorJson(404, "not_found", "no such sub-merchant");
      if (b.use_case !== "account_onboarding" && b.use_case !== "payouts_portal") violate("createAccountLink", "use_case");
      for (const k of ["return_url", "refresh_url"]) {
        if (typeof b[k] !== "string" || !b[k].startsWith(`${opts.appOrigin}/whop/`)) violate("createAccountLink", `${k} must be built from APP_ORIGIN`);
      }
      const n = (state.linkCount = (state.linkCount || 0) + 1);
      return { status: 200, json: { url: `https://whop.com/hosted/${b.use_case}/${n}-${randomBytes(4).toString("hex")}`, expires_at: new Date(opts.clock.now() + 300_000).toISOString() } };
    },

    createProduct(req) {
      const b = req.body;
      const a = state.accounts.get(b.account_id);
      if (!a || a.parent_account.id !== opts.platformId) return errorJson(403, "forbidden", "not a subaccount of this platform");
      const p = { id: id("prod"), account_id: b.account_id, title: b.title, description: b.description ?? null, visibility: "visible", created_at: nowIso(), updated_at: nowIso() };
      state.products.set(p.id, p);
      return { status: 200, json: structuredClone(p) };
    },

    updateProduct(req) {
      const p = state.products.get(req.pathParams[0]);
      if (!p) return errorJson(404, "not_found", "product not found");
      Object.assign(p, req.body, { updated_at: nowIso() });
      return { status: 200, json: structuredClone(p) };
    },

    createCheckoutConfiguration(req) {
      const b = req.body;
      const v = b.variant || {};
      const extraTop = Object.keys(b).filter((k) => !OUR_BODY_FIELDS.createCheckoutConfiguration.includes(k));
      if (extraTop.length) violate("createCheckoutConfiguration", `unexpected fields ${extraTop}`);
      const missingTop = OUR_BODY_FIELDS.createCheckoutConfiguration.filter((k) => !Object.hasOwn(b, k));
      if (missingTop.length) violate("createCheckoutConfiguration", `missing fields ${missingTop}`);
      const extraV = Object.keys(v).filter((k) => !OUR_VARIANT_FIELDS.includes(k));
      if (extraV.length) violate("createCheckoutConfiguration", `unexpected variant fields ${extraV}`);
      const missingV = OUR_VARIANT_FIELDS.filter((k) => !Object.hasOwn(v, k));
      if (missingV.length) violate("createCheckoutConfiguration", `missing variant fields ${missingV}`);
      if (b.mode !== "payment") violate("createCheckoutConfiguration", "mode must be payment");
      if (v.currency !== "usd" || v.billing_type !== "one_time" || v.visibility !== "hidden" || v.unlimited_stock !== true) {
        violate("createCheckoutConfiguration", "variant must be usd, one_time, hidden, unlimited_stock");
      }
      if (v.force_create_new_plan !== true) violate("createCheckoutConfiguration", "variant.force_create_new_plan must be true (never reuse a plan)");
      if (!maxTwoDecimals(v.initial_price) || !maxTwoDecimals(v.application_fee_amount)) violate("createCheckoutConfiguration", "money must have at most two decimals");
      const priceCents = Math.round(v.initial_price * 100);
      const feeCents = Math.round(v.application_fee_amount * 100);
      if (priceCents < 900) violate("createCheckoutConfiguration", "price below US$9");
      if (feeCents !== Math.floor((priceCents * 3 + 50) / 100)) violate("createCheckoutConfiguration", `fee ${feeCents} is not 3% of ${priceCents}`);
      if (!(feeCents > 0 && feeCents < priceCents)) violate("createCheckoutConfiguration", "fee must be positive and below the price");
      const prod = state.products.get(v.product_id);
      if (!prod || prod.account_id !== b.account_id) violate("createCheckoutConfiguration", "product must belong to account_id");
      const orderId = b.metadata && b.metadata.mc_order_id;
      if (!new RegExp(`^${UUID}$`).test(orderId || "")) violate("createCheckoutConfiguration", "metadata.mc_order_id must be our order UUID");
      if (b.redirect_url !== `${opts.appOrigin}/whop/return?order=${orderId}`) violate("createCheckoutConfiguration", "redirect_url must be APP_ORIGIN/whop/return?order=<orderId>");
      if (req.idempotencyKey !== `mc:checkout:v1:${orderId}`) violate("createCheckoutConfiguration", "Idempotency-Key must be mc:checkout:v1:<orderId>");
      const a = state.accounts.get(b.account_id);
      if (!a) return errorJson(404, "not_found", "account not found");
      const ch = {
        id: id("ch"),
        account_id: b.account_id,
        mode: "payment",
        metadata: b.metadata,
        redirect_url: b.redirect_url,
        purchase_url: null,
        currency: null,
        created_at: nowIso(),
        updated_at: nowIso(),
        variant: { id: id("plan"), visibility: "hidden", billing_type: "one_time", release_method: "buy_now", currency: "usd", billing_period: null, expiration_days: null, initial_price: v.initial_price, renewal_price: 0, trial_period_days: null, three_ds_level: null, adaptive_pricing_enabled: false, application_fee_amount: v.application_fee_amount, product_id: v.product_id },
        deleted: false,
      };
      ch.purchase_url = `https://whop.com/checkout/${ch.variant.id}?session=${ch.id}`;
      state.checkouts.set(ch.id, ch);
      const out = structuredClone(ch);
      delete out.deleted;
      delete out.variant.application_fee_amount;
      delete out.variant.product_id;
      return { status: 200, json: out };
    },

    deleteCheckoutConfiguration(req) {
      const ch = state.checkouts.get(req.pathParams[0]);
      if (!ch || ch.deleted) return errorJson(404, "not_found", "checkout configuration not found");
      ch.deleted = true;
      return { status: 200, json: { id: ch.id, deleted: true } };
    },

    retrievePayment(req) {
      const p = state.payments.get(req.pathParams[0]);
      if (!p) return errorJson(404, "not_found", "payment not found");
      const out = structuredClone(p);
      for (const k of Object.keys(out)) if (k.startsWith("__")) delete out[k];
      return { status: 200, json: out };
    },

    listPayments(req) {
      const q = req.query;
      if (!q.account_id) violate("listPayments", "account_id is always sent");
      let items = [...state.payments.values()].filter((p) => p.account_id === q.account_id);
      if (q.query) items = items.filter((p) => p.id === q.query);
      if (q.product_id) items = items.filter((p) => p.product_id === q.product_id);
      if (q.created_after) items = items.filter((p) => p.created_at > q.created_after);
      const first = q.first ? Number(q.first) : 20;
      return {
        status: 200,
        json: {
          data: items.slice(0, first).map(paymentListItem),
          page_info: { end_cursor: null, start_cursor: null, has_next_page: false, has_previous_page: false, total_count: null, total_count_capped: false },
        },
      };
    },

    refundPayment(req) {
      const p = state.payments.get(req.pathParams[0]);
      if (!p) return errorJson(404, "not_found", "payment not found");
      const b = req.body;
      const duplicate = /^mc:refund-dup:v1:/.test(req.idempotencyKey || "");
      if (duplicate) {
        // The automatic refund of a second payment for an already-paid order.
        if (req.idempotencyKey !== `mc:refund-dup:v1:${p.id}`) violate("refundPayment", "Idempotency-Key must be mc:refund-dup:v1:<payId>");
        if (!b.metadata || !new RegExp(`^${UUID}$`).test(b.metadata.mc_order_id || "") || b.metadata.mc_reason !== "duplicate_payment") {
          violate("refundPayment", "a duplicate-payment refund carries mc_order_id and mc_reason");
        }
        if (b.partial_amount !== undefined) violate("refundPayment", "a duplicate payment is refunded in full");
      } else {
        if (!b.metadata || !new RegExp(`^${UUID}$`).test(b.metadata.mc_refund_id || "") || !new RegExp(`^${UUID}$`).test(b.metadata.mc_order_id || "")) {
          violate("refundPayment", "metadata must carry mc_refund_id and mc_order_id");
        }
        if (req.idempotencyKey !== `mc:refund:v1:${b.metadata && b.metadata.mc_refund_id}`) violate("refundPayment", "Idempotency-Key must be mc:refund:v1:<refundId>");
      }
      for (const v of Object.values(b.metadata || {})) if (typeof v !== "string") violate("refundPayment", "metadata values must be strings");
      if (b.partial_amount !== undefined && !maxTwoDecimals(b.partial_amount)) violate("refundPayment", "partial_amount must have at most two decimals");
      if (!p.refundable) return errorJson(400, "invalid_request", "payment is not refundable");
      const total = Math.round(Number(p.total.amount) * 100);
      const refunded = Math.round(Number(p.refunded_amount.amount) * 100);
      const amount = b.partial_amount !== undefined ? Math.round(b.partial_amount * 100) : total - refunded;
      if (amount <= 0 || refunded + amount > total) return errorJson(400, "invalid_request", "refund amount too high");
      p.refunded_amount = money(refunded + amount);
      p.updated_at = bumpIso();
      p.substatus = refunded + amount >= total ? "refunded" : "partially_refunded";
      p.refundable = refunded + amount < total;
      p.__refunds = [...(p.__refunds || []), { id: id("rfnd"), amount, metadata: b.metadata, status: "pending" }];
      const out = structuredClone(p);
      for (const k of Object.keys(out)) if (k.startsWith("__")) delete out[k];
      return { status: 200, json: out };
    },
  };

  // ---- the fetch stub ---------------------------------------------------------------------------
  async function fetchStub(input, init = {}) {
    const url = new URL(typeof input === "string" ? input : input.url);
    const method = (init.method || "GET").toUpperCase();
    const headers = new Headers(init.headers || {});
    const rec = { method, url: url.href, path: null, operationId: null, headers: Object.fromEntries(headers), query: Object.fromEntries(url.searchParams), body: null };
    calls.push(rec);

    if (!url.href.startsWith(base + "/")) {
      violate("transport", `request to a non-Whop host or path: ${url.origin}${url.pathname}`);
      throw new TypeError("fake network: unknown host");
    }
    if (init.redirect !== "manual") violate("transport", "redirects must not be followed (redirect: manual)");
    const path = url.pathname.slice(new URL(base).pathname.length);
    rec.path = path;
    const op = ops.find((o) => o.method === method && o.re.test(path));
    if (!op) {
      violate("transport", `no operation in the pinned spec for ${method} ${path}`);
      return new Response(JSON.stringify({ error: { type: "not_found", message: "route" } }), { status: 404 });
    }
    rec.operationId = op.operationId;
    const pathParams = op.re.exec(path).slice(1).map(decodeURIComponent);

    // Headers
    if (headers.get("authorization") !== `Bearer ${opts.apiKey}`) violate(op.operationId, "Authorization must be Bearer <WHOP_API_KEY>");
    if (headers.get("api-version-date") !== SPEC.apiVersionDate) violate(op.operationId, `Api-Version-Date must be ${SPEC.apiVersionDate}`);
    if (headers.get("accept") !== "application/json") violate(op.operationId, "Accept must be application/json");
    if (headers.get("user-agent") !== "meet-conroy-server/1") violate(op.operationId, "User-Agent");
    const idemKey = headers.get("idempotency-key");
    if (method !== "GET") {
      if (!idemKey) violate(op.operationId, "Idempotency-Key is required on every write");
      else {
        if (idemKey.length > 255) violate(op.operationId, "Idempotency-Key longer than the spec's 255");
        if (IDEM_FORMATS[op.operationId] && !IDEM_FORMATS[op.operationId].test(idemKey)) violate(op.operationId, `Idempotency-Key format ${idemKey}`);
      }
    } else if (idemKey) {
      violate(op.operationId, "GET must not carry an Idempotency-Key");
    }

    // Query against the spec
    for (const [k, v] of url.searchParams) {
      const qs = op.query[k];
      if (!qs) violate(op.operationId, `query ${k} is not in the spec`);
      else if (qs.type === "integer" && !/^\d+$/.test(v)) violate(op.operationId, `query ${k} must be an integer`);
      else if (qs.type === "integer" && qs.maximum !== undefined && Number(v) > qs.maximum) violate(op.operationId, `query ${k} above ${qs.maximum}`);
    }
    for (const [k, qs] of Object.entries(op.query)) if (qs.required && !url.searchParams.has(k)) violate(op.operationId, `query ${k} is required`);

    // Body against the spec and our design
    let body = null;
    if (init.body !== undefined && init.body !== null) {
      if (headers.get("content-type") !== "application/json") violate(op.operationId, "Content-Type must be application/json");
      try {
        body = JSON.parse(init.body);
      } catch {
        violate(op.operationId, "body is not JSON");
      }
      rec.body = body;
      if (!op.body) violate(op.operationId, "the spec defines no request body");
      else for (const p of checkSchema(op.body, body)) violate(op.operationId, p);
      const allowed = OUR_BODY_FIELDS[op.operationId];
      if (allowed && body && typeof body === "object") {
        for (const k of Object.keys(body)) if (!allowed.includes(k)) violate(op.operationId, `field ${k} is outside our allow-list`);
      }
    } else if (method === "POST" && op.body && (op.body.required || []).length) {
      violate(op.operationId, "missing request body");
    }
    if (method === "GET" && init.body) violate(op.operationId, "GET with a body");

    const req = { operationId: op.operationId, method, path, pathParams, query: rec.query, body: body || {}, idempotencyKey: idemKey, headers };

    // Fault injection
    const queue = faults.get(op.operationId);
    if (queue && queue.length) {
      const fault = queue.shift();
      if (fault.network) throw new TypeError("fake network failure");
      if (fault.timeout) {
        const err = new DOMException("The operation timed out.", "TimeoutError");
        throw err;
      }
      return new Response(JSON.stringify(fault.json ?? { error: { type: fault.type || "error", message: fault.message || "injected" } }), {
        status: fault.status,
        headers: { "content-type": "application/json", ...(fault.headers || {}), "x-request-id": "req_fake" },
      });
    }
    if (hooks.has(op.operationId)) {
      const out = hooks.get(op.operationId)(req);
      if (out) return new Response(JSON.stringify(out.json), { status: out.status, headers: { "content-type": "application/json" } });
    }

    // Whop-style idempotency: same key + same body -> same response; different body -> 400.
    if (method !== "GET" && idemKey) {
      const hash = createHash("sha256").update(`${method} ${path} ${init.body || ""}`).digest("hex");
      const prior = state.idem.get(idemKey);
      if (prior) {
        if (prior.hash !== hash) {
          violate(op.operationId, "same Idempotency-Key reused with a different request");
          return new Response(JSON.stringify({ error: { type: "idempotency_key_mismatch", message: "mismatch" } }), { status: 400 });
        }
        return new Response(JSON.stringify(prior.json), { status: prior.status, headers: { "content-type": "application/json" } });
      }
      const out = handlers[op.operationId](req);
      if (out.status < 500) state.idem.set(idemKey, { hash, status: out.status, json: out.json });
      return new Response(JSON.stringify(out.json), { status: out.status, headers: { "content-type": "application/json", "x-request-id": "req_fake" } });
    }
    const out = handlers[op.operationId](req);
    return new Response(JSON.stringify(out.json), { status: out.status, headers: { "content-type": "application/json", "x-request-id": "req_fake" } });
  }

  return {
    fetch: fetchStub,
    calls,
    violations,
    state,
    callsTo: (operationId) => calls.filter((c) => c.operationId === operationId),
    /** Queue a fault for the next call to an operation: { status, json?, headers? } | { network: true } | { timeout: true } */
    failNext(operationId, fault, times = 1) {
      const q = faults.get(operationId) || [];
      for (let i = 0; i < times; i++) q.push(fault);
      faults.set(operationId, q);
    },
    hook(operationId, fn) {
      hooks.set(operationId, fn);
    },
    setAccount(bizId, patch) {
      Object.assign(state.accounts.get(bizId), patch);
    },
    /** Creates a payment through a checkout configuration, as if a buyer paid on Whop. */
    createPayment(chId, { status = "paid", substatus = "succeeded", overrides = {} } = {}) {
      const ch = state.checkouts.get(chId);
      if (!ch) throw new Error("no such checkout");
      const cents = Math.round(ch.variant.initial_price * 100);
      const p = {
        id: id("pay"),
        status,
        substatus,
        refundable: status === "paid",
        account_id: ch.account_id,
        checkout_configuration_id: ch.id,
        product_id: ch.variant.product_id,
        variant_id: ch.variant.id,
        currency: "usd",
        subtotal: money(cents),
        total: money(cents),
        refunded_amount: money(0),
        metadata: structuredClone(ch.metadata),
        promo_code_id: null,
        created_at: nowIso(),
        updated_at: bumpIso(),
        paid_at: status === "paid" ? nowIso() : null,
        ...overrides,
      };
      state.payments.set(p.id, p);
      return p;
    },
    /** A payment made directly in Whop (no app checkout, no metadata). */
    createExternalPayment(bizId, cents) {
      const p = {
        id: id("pay"), status: "paid", substatus: "succeeded", refundable: true, account_id: bizId,
        checkout_configuration_id: null, product_id: null, variant_id: null, currency: "usd",
        subtotal: money(cents), total: money(cents), refunded_amount: money(0), metadata: null, promo_code_id: null,
        created_at: nowIso(), updated_at: bumpIso(), paid_at: nowIso(),
      };
      state.payments.set(p.id, p);
      return p;
    },
    updatePayment(payId, patch) {
      Object.assign(state.payments.get(payId), { updated_at: bumpIso() }, patch);
    },
    money,
  };
}
