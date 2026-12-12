// Test harness: the real app wired to the memory store, memory files, a fake clock, a captured
// logger and the fake Whop. No network. Fake keys only.

import { createHmac, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { createApp } from "../../src/app.js";
import { loadConfig, secretValues } from "../../src/config.js";
import { createLogger } from "../../src/log.js";
import { createJwtVerifier } from "../../src/auth/jwt.js";
import { createWhopClient, createWhopTransport } from "../../src/whop/client.js";
import { createMemoryStore } from "../../adapters/store-memory.js";
import { createMemoryFiles } from "../../adapters/files-memory.js";
import { createFakeWhop } from "./fake-whop.js";

// Fake values. Built at runtime so no key-shaped string sits in the source.
export const TEST_API_KEY = "test_key_not_real";
export const TEST_WEBHOOK_SECRET = ["ws", "testsecretnotreal", "0123456789abcdef"].join("_");
export const TEST_WEBHOOK_SECRET_NEXT = ["ws", "nextsecretnotreal", "fedcba9876543210"].join("_");
export const TEST_JWT_SECRET = "test_jwt_secret_not_real_padding_to_32_bytes";
export const TEST_CRON_SECRET = "test_cron_secret_not_real_0123456789abcdef";
export const PLATFORM_ID = "biz_PlatformOwner01";
export const APP_ORIGIN = "https://app.meetconroy.test";
export const ISSUER = "https://auth.meetconroy.test/auth/v1";
export const AUDIENCE = "authenticated";

export function testEnv(overrides = {}) {
  return {
    APP_ORIGIN,
    WHOP_ENV: "sandbox",
    WHOP_API_KEY: TEST_API_KEY,
    WHOP_PLATFORM_ACCOUNT_ID: PLATFORM_ID,
    WHOP_WEBHOOK_SECRET: TEST_WEBHOOK_SECRET,
    AUTH_MODE: "hs256",
    AUTH_ISSUER: ISSUER,
    AUTH_AUDIENCE: AUDIENCE,
    AUTH_JWT_SECRET: TEST_JWT_SECRET,
    STORE: "memory",
    CRON_SECRET: TEST_CRON_SECRET,
    IP_HASH_KEY: "test_ip_hash_key_not_real_0123456789abcdef",
    LOG_LEVEL: "debug",
    ...overrides,
  };
}

export function fakeClock(start = Date.parse("2026-12-12T18:00:00.000Z")) {
  let t = start;
  return { now: () => t, advance: (ms) => (t += ms), set: (ms) => (t = ms) };
}

const b64url = (buf) => Buffer.from(buf).toString("base64url");

export function signHs256(claims, secret = TEST_JWT_SECRET, header = { alg: "HS256", typ: "JWT" }) {
  const h = b64url(JSON.stringify(header));
  const p = b64url(JSON.stringify(claims));
  const s = createHmac("sha256", secret).update(`${h}.${p}`).digest("base64url");
  return `${h}.${p}.${s}`;
}

/** Signs a Whop-style webhook with node:crypto (an independent implementation from src/webhooks/verify.js). */
export function signWebhook(secret, id, timestamp, body) {
  return createHmac("sha256", Buffer.from(secret, "utf8")).update(`${id}.${timestamp}.`).update(body).digest("base64");
}

/**
 * @param {import("node:test").TestContext} [t]
 * @param {{ env?: object, limits?: object, mode?: string, tickRoute?: boolean, clock?: object, store?: object,
 *           fetchWrap?: (fakeFetch: typeof fetch) => typeof fetch }} [opts]
 *   fetchWrap lets a test hold or change what the fake Whop answers (races, odd responses).
 */
export function createHarness(t, opts = {}) {
  const clock = opts.clock || fakeClock();
  const config = loadConfig(testEnv(opts.env));
  const logs = [];
  const logger = createLogger({ level: "debug", secrets: secretValues(config), sink: (line) => logs.push(line), clock });
  const store = opts.store || createMemoryStore({ clock });
  const files = createMemoryFiles({ clock });
  const fake = createFakeWhop({ apiKey: config.whopApiKey, platformId: config.platformAccountId, appOrigin: config.appOrigin, env: config.whopEnv, clock });
  const fetchFn = opts.fetchWrap ? opts.fetchWrap(fake.fetch) : fake.fetch;
  const transport = createWhopTransport({ env: config.whopEnv, apiKey: config.whopApiKey, fetchFn, sleep: async () => {}, random: () => 0.5, now: clock.now });
  const whop = createWhopClient(transport);
  const auth = createJwtVerifier({ mode: "hs256", issuer: config.auth.issuer, audience: config.auth.audience, jwtSecret: config.auth.jwtSecret, clock });
  const app = createApp({ config, store, files, auth, whop, clock, ids: { uuid: () => randomUUID() }, logger, limits: opts.limits, mode: opts.mode, tickRoute: opts.tickRoute });
  const responses = [];

  if (t && typeof t.after === "function") {
    t.after(() => {
      assert.deepEqual(fake.violations, [], "fake Whop saw requests that break the pinned spec or the design");
    });
  }

  // One live sign-in session per user, as Supabase keeps in auth.sessions. Tokens carry its id and a
  // fresh password sign-in time (amr), like a token right after signing in.
  const sessionIds = new Map();
  function sessionFor(userId) {
    if (!sessionIds.has(userId)) {
      const sid = randomUUID();
      sessionIds.set(userId, sid);
      store.seedSession(userId, sid);
    }
    return sessionIds.get(userId);
  }
  function token(userId, claims = {}) {
    const now = Math.floor(clock.now() / 1000);
    return signHs256({
      iss: ISSUER, aud: AUDIENCE, sub: userId, role: "authenticated", iat: now, exp: now + 3600, aal: "aal1",
      session_id: sessionFor(userId), amr: [{ method: "password", timestamp: now }], ...claims,
    });
  }

  let userCount = 0;
  function user(name = `user${++userCount}`, { emailConfirmed = true } = {}) {
    const id = randomUUID();
    store.seedUser(id, { email: `${name}@example.test`, emailConfirmed });
    return { id, name, token: token(id) };
  }

  async function req(method, path, o = {}) {
    const headers = new Headers(o.headers || {});
    if (o.user) headers.set("authorization", `Bearer ${o.user.token}`);
    if (o.token) headers.set("authorization", `Bearer ${o.token}`);
    if (o.origin !== undefined) {
      if (o.origin !== null) headers.set("origin", o.origin);
    } else {
      headers.set("origin", APP_ORIGIN);
    }
    let body;
    if (o.rawBody !== undefined) body = o.rawBody;
    else if (o.body !== undefined) {
      body = JSON.stringify(o.body);
      if (!headers.has("content-type")) headers.set("content-type", "application/json");
    }
    if (o.idem !== undefined) headers.set("idempotency-key", o.idem);
    const init = { method, headers, body };
    if (body && typeof body !== "string" && !(body instanceof Uint8Array)) init.duplex = "half";
    const res = await app.fetch(new Request(`https://api.meetconroy.test${path}`, init), { clientIp: o.ip || "203.0.113.7" });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    const out = { status: res.status, headers: res.headers, text, json };
    responses.push(out);
    return out;
  }

  const newIdem = () => randomUUID();

  async function webhook(type, data, o = {}) {
    const id = o.id || `msg_${randomUUID().replace(/-/g, "").slice(0, 20)}`;
    const ts = o.timestamp ?? Math.floor(clock.now() / 1000);
    const envelope = o.envelope || { id, api_version: "v1", api_version_date: "2026-12-09-3", timestamp: new Date(clock.now()).toISOString(), type, account_id: o.accountId ?? null, data };
    const body = o.rawBody ?? JSON.stringify(envelope);
    const signature = o.signature ?? `v1,${signWebhook(o.secret || TEST_WEBHOOK_SECRET, id, ts, o.signedBody ?? body)}`;
    const headers = new Headers({ "content-type": "application/json" });
    if (!o.omit || !o.omit.includes("webhook-id")) headers.set("webhook-id", id);
    if (!o.omit || !o.omit.includes("webhook-timestamp")) headers.set("webhook-timestamp", String(ts));
    if (!o.omit || !o.omit.includes("webhook-signature")) headers.set("webhook-signature", signature);
    const res = await app.fetch(new Request("https://api.meetconroy.test/v1/webhooks/whop", { method: "POST", headers, body }), { clientIp: o.ip || "198.51.100.9" });
    const text = await res.text();
    const out = { status: res.status, headers: res.headers, text, json: text ? JSON.parse(text) : null, id };
    responses.push(out);
    return out;
  }

  /** A seller with a Whop subaccount that can take payments. */
  async function seller(name) {
    const u = user(name);
    const r = await req("POST", "/v1/seller", { user: u, body: { consent: true, country: "JM" }, idem: newIdem() });
    assert.equal(r.status, 201, r.text);
    const s = await store.getSeller(u.id);
    u.bizId = s.whopAccountId;
    return u;
  }

  /** A sellable product (file attached). */
  async function product(owner, { priceCents = 2000, title = "Braid care basics" } = {}) {
    const r = await req("POST", "/v1/products", { user: owner, body: { title, description: "A 12-page guide.", priceCents }, idem: newIdem() });
    assert.equal(r.status, 201, r.text);
    const pid = r.json.product.id;
    const up = await req("POST", `/v1/products/${pid}/file-upload-url`, { user: owner, body: { contentType: "application/pdf", sizeBytes: 1000 } });
    assert.equal(up.status, 200, up.text);
    files.putFromUploadUrl(up.json.uploadUrl, 1000);
    const c = await req("POST", `/v1/products/${pid}/file-confirm`, { user: owner });
    assert.equal(c.status, 200, c.text);
    return c.json.product;
  }

  async function checkout(buyer, productId, idem = newIdem()) {
    return req("POST", "/v1/checkouts", { user: buyer, body: { productId }, idem });
  }

  /** Buyer pays on Whop and Whop sends a signed payment.succeeded. */
  async function pay(orderId, o = {}) {
    const order = await store.getOrder(orderId);
    const payment = fake.createPayment(order.whopCheckoutId, o);
    const res = await webhook(o.eventType || "payment.succeeded", { id: payment.id, status: payment.status }, { accountId: order.sellerUserId ? undefined : null });
    return { payment, res };
  }

  return {
    app, store, files, fake, clock, config, logs, responses, logger,
    token, user, req, webhook, seller, product, checkout, pay, newIdem, sessionFor,
  };
}
