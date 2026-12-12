// Security regression suite: authentication and authorisation. Each test is an attacker's proof of
// concept (AUTHZ-1 .. AUTHZ-8), turned round to assert the SAFE behaviour.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createHarness, APP_ORIGIN, PLATFORM_ID } from "./helpers/harness.js";
import { gates } from "./helpers/gates.js";
import * as bootstrap from "../adapters/bootstrap.js";
import { clientIpFromForwardedFor, ipRateKey } from "../src/ip.js";

const { clientIpFromHeaders } = bootstrap;
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const isCreateAccount = (url, init) => (init.method || "GET") === "POST" && new URL(url).pathname.endsWith("/accounts");

/** A subaccount as Whop returns it (the shape the fake Whop uses). */
function account(id, userId, { email = "someone@example.test", parent = PLATFORM_ID, mcUser = userId } = {}) {
  return {
    id, email, title: "Seller", external_id: userId, metadata: { mc_user_id: mcUser }, country: "JM", status: "active",
    parent_account: { id: parent, title: "Meet Conroy", route: "meet-conroy", logo_url: null },
    verification: { individual: null, business: null },
    capabilities: { accept_card_payments: "active", standard_payout: "inactive" },
    required_actions: [], created_at: "2026-12-12T18:00:00.000Z",
  };
}

const sellerCreate = (h, u, idem = h.newIdem()) => h.req("POST", "/v1/seller", { user: u, body: { consent: true, country: "JM" }, idem });

// ---- AUTHZ-1: the client IP ------------------------------------------------------------------------
test("security.AUTHZ-1: a forged left-most X-Forwarded-For entry never changes the client IP", () => {
  const xff = (v, o) => clientIpFromHeaders(new Request("https://x.supabase.co/functions/v1/api", { headers: { "x-forwarded-for": v } }), o);
  assert.equal(xff("6.6.6.6, 203.0.113.7"), "203.0.113.7");
  assert.equal(xff("1.2.3.4, 6.6.6.6, 203.0.113.7"), "203.0.113.7");
  assert.equal(xff("203.0.113.7"), "203.0.113.7");
  // The operator's own proxies are skipped by count, then private hops.
  assert.equal(xff("6.6.6.6, 203.0.113.7, 104.16.0.1", { trustedHops: 1 }), "203.0.113.7");
  assert.equal(xff("6.6.6.6, 203.0.113.7, 10.0.0.1"), "203.0.113.7");
  // Garbage anywhere in the walk is "unknown" (one shared bucket), never an attacker's choice.
  assert.equal(xff("6.6.6.6, <script>"), "unknown");
  assert.equal(xff("6.6.6.6, 203.0.113.007"), "unknown");
  for (const junk of ["aa", "ff:ff", "....", "::", "999.1.1.1", "1.2.3.4:80", " "]) assert.equal(xff(junk), "unknown", junk);
  // A platform header, when configured, wins over the forwarded list.
  const r = new Request("https://x", { headers: { "x-forwarded-for": "6.6.6.6", "cf-connecting-ip": "203.0.113.9" } });
  assert.equal(clientIpFromHeaders(r, { source: "cf-connecting-ip" }), "203.0.113.9");
  assert.equal(clientIpFromForwardedFor("::ffff:203.0.113.7"), "203.0.113.7");
  // IPv6 clients share one limit per /64, so rotating addresses inside one allocation does not help.
  assert.equal(ipRateKey("2001:db8:1:2:aaaa::1"), ipRateKey("2001:db8:1:2:bbbb::2"));
  assert.notEqual(ipRateKey("2001:db8:1:2::1"), ipRateKey("2001:db8:1:3::1"));
  assert.equal(bootstrap.firstForwardedFor, undefined, "the left-most helper is gone");
});

test("security.AUTHZ-1b: rotating the forged first entry does not escape the failed-sign-in block; a victim cannot be locked out", async (t) => {
  const h = createHarness(t);
  // Exactly what the Supabase entry points do: app.fetch(request, { clientIp: clientIp(request) }).
  const send = async (xff, auth = "Bearer aaaa.bbbb.cccc") => {
    const request = new Request("https://x.supabase.co/v1/seller", { headers: { authorization: auth, origin: APP_ORIGIN, "x-forwarded-for": xff } });
    const res = await h.app.fetch(request, { clientIp: clientIpFromHeaders(request) });
    return res.status;
  };
  const statuses = [];
  for (let i = 0; i < 60; i++) statuses.push(await send(`6.6.${i}.1, 198.51.100.66`));
  assert.ok(statuses.filter((s) => s === 429).length > 0, "the real IP (appended by the edge) is blocked");
  // The attacker claimed the victim's address as the first entry: the victim is unaffected.
  const victim = h.user("victim");
  for (let i = 0; i < 25; i++) await send("203.0.113.50, 198.51.100.67");
  assert.equal(await send("203.0.113.50", `Bearer ${victim.token}`), 200);
  // Every Supabase entry point uses the configured source, not the first entry.
  for (const f of ["api", "whop-webhooks", "internal-tick"]) {
    const src = read(`adapters/supabase/functions/${f}/index.ts`);
    assert.match(src, /clientIp: clientIp\(request\)/, f);
    assert.doesNotMatch(src, /firstForwardedFor|split\(","\)\[0\]/, f);
  }
  assert.doesNotMatch(read("adapters/bootstrap.js"), /split\(","\)\[0\]/);
});

// ---- AUTHZ-2: the onboarding race ------------------------------------------------------------------
test("security.AUTHZ-2: a double tap on 'Set up selling' reaches Whop once; the second tap waits, nothing is marked conflict", async (t) => {
  const g = gates();
  const h = createHarness(t, { fetchWrap: g.wrap });
  const u = h.user("racer");
  const hold = g.gate(isCreateAccount);
  const A = sellerCreate(h, u);
  await hold.reached;
  const B = await sellerCreate(h, u);
  assert.equal(B.status, 409, B.text);
  assert.equal(B.json.error.code, "request_in_progress");
  hold.release();
  const a = await A;
  assert.equal(a.status, 201, a.text);
  assert.equal(h.fake.callsTo("createAccount").length, 1);
  const seller = await h.store.getSeller(u.id);
  assert.equal(seller.state, "active");
  assert.ok(seller.whopAccountId);
  const again = await sellerCreate(h, u);
  assert.equal(again.status, 200);
});

test("security.AUTHZ-2b: if the first call fails, the lease is released and a later retry succeeds (never a dead end)", async (t) => {
  const g = gates();
  const h = createHarness(t, { fetchWrap: g.wrap });
  const u = h.user("racer2");
  h.fake.failNext("createAccount", { network: true }, 3);
  const hold = g.gate(isCreateAccount);
  const A = sellerCreate(h, u);
  await hold.reached;
  const B = await sellerCreate(h, u);
  assert.equal(B.json.error.code, "request_in_progress");
  hold.release();
  const a = await A;
  assert.equal(a.status, 503, a.text);
  assert.notEqual((await h.store.getSeller(u.id)).state, "conflict");
  const later = await sellerCreate(h, u);
  assert.equal(later.status, 201, later.text);
});

test("security.AUTHZ-2c: a Whop 409 that means 'same key still in progress' is request_in_progress, not an email conflict", async (t) => {
  const h = createHarness(t);
  const u = h.user("racer3");
  h.fake.failNext("createAccount", { status: 409, json: { error: { type: "idempotency_key_in_progress", message: "A request with this Idempotency-Key is in progress" } } });
  const r = await sellerCreate(h, u);
  assert.equal(r.status, 409);
  assert.equal(r.json.error.code, "request_in_progress");
  assert.notEqual((await h.store.getSeller(u.id)).state, "conflict");
  assert.equal((await sellerCreate(h, u)).status, 201);
});

test("security.AUTHZ-2d: a real email conflict has a recovery path: our own subaccount for this user is found by external_id", async (t) => {
  const h = createHarness(t);
  const u = h.user("mover");
  h.fake.failNext("createAccount", { status: 409, json: { error: { type: "conflict", message: "email taken" } } });
  const r1 = await sellerCreate(h, u);
  assert.equal(r1.json.error.code, "seller_conflict");
  assert.equal((await h.store.getSeller(u.id)).state, "conflict");
  // Whop holds this user's subaccount from before (an older email): the next try links it.
  h.fake.state.accounts.set("biz_MoverOld000001", account("biz_MoverOld000001", u.id, { email: "old@example.test" }));
  const r2 = await sellerCreate(h, u);
  assert.equal(r2.status, 200, r2.text);
  assert.equal((await h.store.getSeller(u.id)).whopAccountId, "biz_MoverOld000001");
  assert.ok(h.store._audit().some((a) => a.action === "seller.recovered"));
  const list = h.fake.callsTo("listAccounts").at(-1);
  assert.equal(list.query.external_id, u.id);
  assert.equal(list.query.parent_account_id, undefined);
});

test("security.AUTHZ-2e: our row is never re-pointed to a second subaccount", async (t) => {
  const h = createHarness(t);
  const s = await h.seller("first");
  assert.equal(await h.store.setSellerAccount(s.id, "biz_SecondOne0001"), null);
  assert.equal((await h.store.getSeller(s.id)).whopAccountId, s.bizId);
  // Through the API: Whop that does not dedupe returns a NEW subaccount to a call made after the lease ran out.
  const g = gates();
  const h2 = createHarness(t, { fetchWrap: g.wrap });
  const u = h2.user("racer4");
  let n = 0;
  h2.fake.hook("createAccount", (req) => {
    const a = account(`biz_Race${++n}xxxxxxxx`, req.body.external_id, { email: req.body.email });
    h2.fake.state.accounts.set(a.id, a);
    return { status: 201, json: a };
  });
  const hold = g.gate(isCreateAccount);
  const A = sellerCreate(h2, u);
  await hold.reached;
  h2.clock.advance(61_000);
  u.token = h2.token(u.id);
  const B = await sellerCreate(h2, u);
  assert.equal(B.status, 201, B.text);
  const linked = (await h2.store.getSeller(u.id)).whopAccountId;
  hold.release();
  const a = await A;
  assert.equal(a.status, 200, a.text);
  assert.equal((await h2.store.getSeller(u.id)).whopAccountId, linked, "the first link stays");
  assert.ok(h2.logs.some((l) => l.includes('"whop.duplicate_subaccount"') && l.includes('"alert":true')));
  assert.equal(h2.store._audit().filter((r) => r.action === "seller.created").length, 1);
});

// ---- AUTHZ-3: the subaccount must be this user's ---------------------------------------------------
test("security.AUTHZ-3: a createAccount answer for another user's subaccount is never linked", async (t) => {
  const h = createHarness(t);
  const other = randomUUID();
  h.fake.hook("createAccount", () => {
    const a = account("biz_SomeoneElse0001", other, { email: "someone.else@example.test" });
    h.fake.state.accounts.set(a.id, a);
    return { status: 201, json: a };
  });
  const u = h.user("me");
  const r = await sellerCreate(h, u);
  assert.equal(r.status, 502, r.text);
  assert.equal(r.json.error.code, "upstream_rejected");
  const seller = await h.store.getSeller(u.id);
  assert.ok(!seller || !seller.whopAccountId);
  assert.ok(h.store._audit().some((a) => a.action === "seller.owner_mismatch"));
  assert.ok(h.logs.some((l) => l.includes('"whop.subaccount_owner_mismatch"') && l.includes('"alert":true')));
  // Right external_id but metadata naming someone else: also refused.
  h.fake.hook("createAccount", (req) => ({ status: 201, json: account("biz_HalfMatch00001", req.body.external_id, { mcUser: other }) }));
  const u2 = h.user("me2");
  assert.equal((await sellerCreate(h, u2)).status, 502);
});

test("security.AUTHZ-3b: the status read checks ownership too (defence in depth)", async (t) => {
  const h = createHarness(t);
  const s = await h.seller("owner");
  h.fake.setAccount(s.bizId, { external_id: randomUUID() });
  const r = await h.req("GET", "/v1/seller", { user: s });
  assert.equal(r.status, 502);
  assert.equal(r.json.error.code, "upstream_rejected");
});

// ---- AUTHZ-4: anonymous sessions -------------------------------------------------------------------
test("security.AUTHZ-4: a Supabase anonymous-user token is refused", async (t) => {
  const h = createHarness(t);
  const u = h.user("anon");
  for (const v of [true, "true", 1]) {
    const tok = h.token(u.id, { is_anonymous: v, amr: [{ method: "anonymous", timestamp: Math.floor(h.clock.now() / 1000) }] });
    const r = await h.req("GET", "/v1/seller", { token: tok });
    assert.equal(r.status, 401, String(v));
  }
  const products = await h.req("GET", "/v1/products", { token: h.token(u.id, { is_anonymous: true }) });
  assert.equal(products.status, 401);
  assert.equal((await h.req("GET", "/v1/seller", { token: h.token(u.id, { is_anonymous: false }) })).status, 200);
});

// ---- AUTHZ-5: money routes need a recent sign-in, a live session and an unbanned user --------------
test("security.AUTHZ-5: payouts and onboarding links and refunds need MFA or a sign-in in the last 10 minutes", async (t) => {
  const h = createHarness(t);
  const s = await h.seller("money");
  const product = await h.product(s, { priceCents: 2000 });
  const buyer = h.user("buyer");
  const co = await h.checkout(buyer, product.id);
  await h.pay(co.json.orderId);
  const now = Math.floor(h.clock.now() / 1000);
  const stale = h.token(s.id, { aal: "aal1", amr: [{ method: "password", timestamp: now - 1200 }] });
  const refreshedOnly = h.token(s.id, { aal: "aal1", amr: [{ method: "token_refresh", timestamp: now }, { method: "password", timestamp: now - 3000 }] });
  for (const tok of [stale, refreshedOnly, h.token(s.id, { amr: undefined })]) {
    const link = await h.req("POST", "/v1/seller/payouts-link", { token: tok, origin: null });
    assert.equal(link.status, 403, link.text);
    assert.equal(link.json.error.code, "reauth_required");
    assert.equal((await h.req("POST", "/v1/seller/onboarding-link", { token: tok })).json.error.code, "reauth_required");
    const refund = await h.req("POST", `/v1/sales/${co.json.orderId}/refund`, { token: tok, origin: null, idem: h.newIdem(), body: {} });
    assert.equal(refund.status, 403, refund.text);
    assert.equal(refund.json.error.code, "reauth_required");
  }
  assert.equal(h.fake.callsTo("createAccountLink").length, 0);
  assert.equal(h.fake.callsTo("refundPayment").length, 0);
  // Reading is fine with an older sign-in; money needs a fresh one, or MFA.
  assert.equal((await h.req("GET", "/v1/seller", { token: stale })).status, 200);
  const mfa = h.token(s.id, { aal: "aal2", amr: [{ method: "totp", timestamp: now - 3000 }] });
  assert.equal((await h.req("POST", "/v1/seller/payouts-link", { token: mfa })).status, 200);
  assert.equal((await h.req("POST", "/v1/seller/payouts-link", { user: s })).status, 200);
});

test("security.AUTHZ-5b: a signed-out or revoked session, a banned or deleted user, or a token with no session is refused", async (t) => {
  const h = createHarness(t);
  const s = await h.seller("session");
  assert.equal((await h.req("GET", "/v1/seller", { user: s })).status, 200);
  h.store._revokeSession(h.sessionFor(s.id));
  assert.equal((await h.req("GET", "/v1/seller", { user: s })).status, 401);
  assert.equal((await h.req("POST", "/v1/seller/payouts-link", { user: s })).status, 401);
  const banned = h.user("banned");
  h.store._banUser(banned.id, h.clock.now() + 3600_000);
  assert.equal((await h.req("GET", "/v1/products", { user: banned })).status, 401);
  const gone = h.user("gone");
  h.store._deleteUser(gone.id);
  assert.equal((await h.req("GET", "/v1/products", { user: gone })).status, 401);
  const noSession = h.user("nosession");
  assert.equal((await h.req("GET", "/v1/products", { token: h.token(noSession.id, { session_id: undefined }) })).status, 401);
  assert.equal((await h.req("GET", "/v1/products", { token: h.token(noSession.id, { session_id: randomUUID() }) })).status, 401);
  assert.equal((await h.req("GET", "/v1/products", { token: h.token(noSession.id, { session_id: "not-a-uuid" }) })).status, 401);
  assert.ok(h.logs.some((l) => l.includes('"auth.rejected"') && l.includes("session_")));
});

test("security.AUTHZ-5c: tokens may live at most one hour", async (t) => {
  const h = createHarness(t);
  const u = h.user("life");
  const now = Math.floor(h.clock.now() / 1000);
  assert.equal((await h.req("GET", "/v1/seller", { token: h.token(u.id, { iat: now, exp: now + 3601 }) })).status, 401);
  assert.equal((await h.req("GET", "/v1/seller", { token: h.token(u.id, { iat: now, exp: now + 3600 }) })).status, 200);
});

// ---- AUTHZ-6: a price change closes open links -----------------------------------------------------
test("security.AUTHZ-6: raising the price deletes open checkout links at the old price", async (t) => {
  const h = createHarness(t);
  const s = await h.seller("pricer");
  const product = await h.product(s, { priceCents: 2000 });
  const buyer = h.user("bargain");
  const co = await h.checkout(buyer, product.id);
  const old = await h.store.getOrder(co.json.orderId);
  const up = await h.req("PATCH", `/v1/products/${product.id}`, { user: s, body: { priceCents: 20000 } });
  assert.equal(up.status, 200, up.text);
  const del = h.fake.callsTo("deleteCheckoutConfiguration");
  assert.equal(del.length, 1);
  assert.equal(del[0].path, `/checkout_configurations/${old.whopCheckoutId}`);
  assert.equal((await h.store.getOrder(old.id)).status, "expired");
  const audit = h.store._audit().find((a) => a.action === "product.price_changed");
  assert.equal(audit.details.openLinksClosed, 1);
  // The buyer's next tap makes a new link at the new price.
  const again = await h.checkout(buyer, product.id);
  assert.equal(again.status, 201, again.text);
  assert.notEqual(again.json.orderId, old.id);
  assert.equal(h.fake.callsTo("createCheckoutConfiguration").at(-1).body.variant.initial_price, 200);
});

// ---- AUTHZ-7: an old order row is never mixed with another product ---------------------------------
test("security.AUTHZ-7: a client key reused after 24 h for another product never mixes rows", async (t) => {
  const h = createHarness(t);
  const s1 = await h.seller("cheapSeller");
  const s2 = await h.seller("dearSeller");
  const cheap = await h.product(s1, { priceCents: 900, title: "Cheap thing" });
  const dear = await h.product(s2, { priceCents: 50000, title: "Expensive course" });
  const buyer = h.user("keyreuser");
  const KEY = "reused-key-000000000001";
  h.fake.failNext("createCheckoutConfiguration", { status: 503 }, 3);
  const first = await h.req("POST", "/v1/checkouts", { user: buyer, body: { productId: cheap.id }, idem: KEY });
  assert.ok(first.status >= 500);
  h.clock.advance(25 * 3600 * 1000);
  buyer.token = h.token(buyer.id);
  const second = await h.req("POST", "/v1/checkouts", { user: buyer, body: { productId: dear.id }, idem: KEY });
  assert.equal(second.status, 201, second.text);
  const sent = h.fake.callsTo("createCheckoutConfiguration").at(-1).body;
  const order = await h.store.getOrder(second.json.orderId);
  assert.equal(sent.account_id, s2.bizId);
  assert.equal(sent.variant.initial_price, 500);
  assert.equal(sent.variant.title, "Expensive course");
  assert.equal(order.productId, dear.id);
  assert.equal(order.sellerUserId, s2.id);
  assert.equal(order.priceCents, 50000);
  const { res } = await h.pay(second.json.orderId);
  assert.equal(res.status, 200);
  assert.equal((await h.store.getEntitlement(buyer.id, order.id)).state, "active");
  assert.equal(h.store._audit().filter((r) => r.action === "payment.mismatch").length, 0);
});

// ---- AUTHZ-8: a disconnected seller ----------------------------------------------------------------
test("security.AUTHZ-8: a seller whose Whop account was removed cannot add files or refund", async (t) => {
  const h = createHarness(t);
  const s = await h.seller("gone");
  const product = await h.product(s, { priceCents: 2000 });
  const buyer = h.user("buyer");
  const co = await h.checkout(buyer, product.id);
  await h.pay(co.json.orderId);
  const ev = await h.webhook("account.deleted", { id: s.bizId }, { accountId: s.bizId });
  assert.equal(ev.status, 200, ev.text);
  assert.equal((await h.store.getSeller(s.id)).state, "disconnected");
  const up = await h.req("POST", `/v1/products/${product.id}/file-upload-url`, { user: s, body: { contentType: "application/pdf", sizeBytes: 1000 } });
  assert.equal(up.status, 409, up.text);
  assert.equal(up.json.error.code, "seller_not_ready");
  const confirm = await h.req("POST", `/v1/products/${product.id}/file-confirm`, { user: s });
  assert.equal(confirm.json.error.code, "seller_not_ready");
  const refund = await h.req("POST", `/v1/sales/${co.json.orderId}/refund`, { user: s, body: {}, idem: h.newIdem() });
  assert.equal(refund.status, 409, refund.text);
  assert.equal(refund.json.error.code, "seller_not_ready");
  assert.equal(h.fake.callsTo("refundPayment").length, 0);
  // Deliberate: the seller may still download their own file, and the buyer keeps theirs.
  assert.equal((await h.req("POST", `/v1/products/${product.id}/file-download`, { user: s })).status, 200);
  assert.equal((await h.req("POST", `/v1/orders/${co.json.orderId}/download`, { user: buyer })).status, 200);
});
