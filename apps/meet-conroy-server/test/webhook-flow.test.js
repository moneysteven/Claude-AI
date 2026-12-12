import { test } from "node:test";
import assert from "node:assert/strict";
import { createHarness, signWebhook, TEST_WEBHOOK_SECRET } from "./helpers/harness.js";

async function setup(t, opts) {
  const h = createHarness(t, opts);
  const seller = await h.seller("sol");
  const product = await h.product(seller, { priceCents: 2000 });
  const buyer = h.user("bix");
  const co = await h.checkout(buyer, product.id);
  assert.equal(co.status, 201, co.text);
  const order = await h.store.getOrder(co.json.orderId);
  return { h, seller, product, buyer, orderId: co.json.orderId, order };
}

const granted = (h) => h.store._audit().filter((a) => a.action === "entitlement.granted");

test("webhook.valid_signature_passes and webhook.payment_succeeded_unlocks", async (t) => {
  const { h, buyer, orderId } = await setup(t);
  const { res } = await h.pay(orderId);
  assert.equal(res.status, 200);
  assert.deepEqual(res.json, { ok: true });
  const ent = await h.store.getEntitlement(buyer.id, orderId);
  assert.equal(ent.state, "active");
  assert.equal(granted(h).length, 1);
});

test("webhook.replay_does_not_double_unlock: the same signed event again, and the same payment under a new event id", async (t) => {
  const { h, orderId, order } = await setup(t);
  const payment = h.fake.createPayment(order.whopCheckoutId);
  const first = await h.webhook("payment.succeeded", { id: payment.id }, { id: "msg_replay0000000001" });
  assert.equal(first.status, 200);
  const reads = h.fake.callsTo("retrievePayment").length;

  // Exact replay (same id, body and signature): accepted with 200 so Whop stops, but nothing changes.
  const again = await h.webhook("payment.succeeded", { id: payment.id }, { id: "msg_replay0000000001" });
  assert.equal(again.status, 200);
  assert.equal(h.fake.callsTo("retrievePayment").length, reads, "a processed event is skipped before any Whop call");

  // The same payment arriving as a different event: re-read, but no second grant.
  const other = await h.webhook("payment.succeeded", { id: payment.id }, { id: "msg_replay0000000002" });
  assert.equal(other.status, 200);
  assert.equal(granted(h).length, 1);
  assert.equal(h.store._entitlements().length, 1);
  assert.equal(h.store._audit().filter((a) => a.action === "order.paid" && a.subjectId === orderId).length, 1);

  // A captured delivery replayed after the 5-minute window is refused outright.
  h.clock.advance(6 * 60 * 1000);
  const ts = Math.floor((h.clock.now() - 6 * 60 * 1000) / 1000);
  const late = await h.webhook("payment.succeeded", { id: payment.id }, { id: "msg_replay0000000003", timestamp: ts });
  assert.equal(late.status, 401);
});

test("webhook.rejections through the route: tampered body, wrong secret, missing headers, old/new timestamps", async (t) => {
  const { h, buyer, orderId, order } = await setup(t);
  const payment = h.fake.createPayment(order.whopCheckoutId);
  const data = { id: payment.id };
  const ts = Math.floor(h.clock.now() / 1000);
  const env = (id) => JSON.stringify({ id, api_version: "v1", api_version_date: "2026-12-09-3", timestamp: new Date(h.clock.now()).toISOString(), type: "payment.succeeded", account_id: null, data });

  const cases = [
    ["tampered", { id: "msg_t1aaaaaaaaaaaaaaaa", rawBody: env("msg_t1aaaaaaaaaaaaaaaa").replace("payment.succeeded", "payment.succeeded "), signedBody: env("msg_t1aaaaaaaaaaaaaaaa") }],
    ["wrong secret", { secret: "ws_wrong_secret_value_0123456789" }],
    ["no id", { omit: ["webhook-id"] }],
    ["no timestamp", { omit: ["webhook-timestamp"] }],
    ["no signature", { omit: ["webhook-signature"] }],
    ["too old", { timestamp: ts - 301 }],
    ["too new", { timestamp: ts + 301 }],
    ["garbage signature", { signature: "v1,not-base64!!" }],
  ];
  for (const [name, o] of cases) {
    const r = await h.webhook("payment.succeeded", data, o);
    assert.equal(r.status, 401, name);
    assert.equal(r.json.error.code, "unauthenticated");
  }
  assert.equal(h.fake.callsTo("retrievePayment").length, 0, "nothing is re-read before the signature passes");
  assert.equal(await h.store.getEntitlement(buyer.id, orderId), null);
  assert.equal(h.store._processed().size, 0, "rejected deliveries are not recorded as processed");
  // Rejections are logged with the reason; the audit log rate-limits them per IP.
  assert.ok(h.logs.some((l) => l.includes('"webhook.rejected"') && l.includes("signature_mismatch")));
  assert.ok(h.logs.some((l) => l.includes('"webhook.rejected"') && l.includes("timestamp_out_of_range")));
  assert.ok(h.logs.some((l) => l.includes('"webhook.rejected"') && l.includes("missing_headers")));
  assert.equal(h.store._audit().filter((a) => a.action === "webhook.rejected").length, 1);
});

test("webhook.unlocks_only_that_sale: other buyers, other orders and other products stay locked", async (t) => {
  const h = createHarness(t);
  const seller = await h.seller("sid");
  const p1 = await h.product(seller, { priceCents: 2000, title: "One" });
  const p2 = await h.product(seller, { priceCents: 3000, title: "Two" });
  const b1 = h.user("b1");
  const b2 = h.user("b2");
  const o11 = (await h.checkout(b1, p1.id)).json.orderId;
  const o12 = (await h.checkout(b1, p2.id)).json.orderId;
  const o21 = (await h.checkout(b2, p1.id)).json.orderId;
  await h.pay(o11);
  assert.equal((await h.store.getEntitlement(b1.id, o11)).state, "active");
  assert.equal(await h.store.getEntitlement(b1.id, o12), null);
  assert.equal(await h.store.getEntitlement(b2.id, o21), null);
  const dl12 = await h.req("POST", `/v1/orders/${o12}/download`, { user: b1 });
  assert.equal(dl12.json.error.code, "download_locked");
  const dl21 = await h.req("POST", `/v1/orders/${o21}/download`, { user: b2 });
  assert.equal(dl21.json.error.code, "download_locked");
  // b2 cannot use b1's paid order.
  const steal = await h.req("POST", `/v1/orders/${o11}/download`, { user: b2 });
  assert.equal(steal.status, 404);
  assert.equal(h.store._entitlements().length, 1);
});

test("webhook.payload_is_never_trusted: events that are not a verified payment.succeeded, or whose re-read disagrees, never unlock", async (t) => {
  const { h, buyer, orderId, order } = await setup(t);
  // The payload says paid; Whop says the payment is still open.
  const open = h.fake.createPayment(order.whopCheckoutId, { status: "open", substatus: "pending" });
  let r = await h.webhook("payment.succeeded", { id: open.id, status: "paid", substatus: "succeeded" });
  // Not recorded: 503 so Whop delivers it again once its own records say paid (Whop sends it only once).
  assert.equal(r.status, 503);
  assert.equal(await h.store.getEntitlement(buyer.id, orderId), null);
  assert.equal((await h.store.getOrder(orderId)).status, "waiting");

  // Whop now says paid, but the event is payment.pending / payment.created: no grant from these.
  h.fake.updatePayment(open.id, { status: "paid", substatus: "succeeded", refundable: true, paid_at: new Date(h.clock.now()).toISOString() });
  for (const type of ["payment.created", "payment.pending", "dispute.updated"]) {
    r = await h.webhook(type, type.startsWith("dispute") ? { id: "dspt_1", payment: { id: open.id } } : { id: open.id });
    assert.equal(r.status, 200, type);
  }
  assert.equal(await h.store.getEntitlement(buyer.id, orderId), null);
  // Only a verified payment.succeeded does it.
  r = await h.webhook("payment.succeeded", { id: open.id });
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "active");
});

test("webhook.mismatches: wrong account, amount, checkout, order, currency or a second payment never unlock", async (t) => {
  const h = createHarness(t);
  const seller = await h.seller("sel");
  const other = await h.seller("oth");
  const product = await h.product(seller, { priceCents: 2000 });
  const otherProduct = await h.product(other, { priceCents: 2000 });
  const buyer = h.user("buy");
  const orderId = (await h.checkout(buyer, product.id)).json.orderId;
  const otherOrderId = (await h.checkout(buyer, otherProduct.id)).json.orderId;
  const order = await h.store.getOrder(orderId);
  const otherOrder = await h.store.getOrder(otherOrderId);

  const variants = {
    account: { account_id: other.bizId },
    amount: { subtotal: h.fake.money(900), total: h.fake.money(900) },
    checkout_configuration: { checkout_configuration_id: otherOrder.whopCheckoutId },
    order: { metadata: { mc_order_id: otherOrderId } },
    currency: { currency: "eur", subtotal: { amount: "20.00", currency: "eur", decimals: 2, display_decimals: 2 } },
  };
  for (const [problem, overrides] of Object.entries(variants)) {
    const p = h.fake.createPayment(order.whopCheckoutId, { overrides });
    const r = await h.webhook("payment.succeeded", { id: p.id });
    assert.equal(r.status, 200, problem);
    assert.equal(await h.store.getEntitlement(buyer.id, orderId), null, problem);
    assert.equal(await h.store.getEntitlement(buyer.id, otherOrderId), null, problem);
    const audit = h.store._audit().filter((a) => a.action === "payment.mismatch").at(-1);
    // Metadata naming another order is checked against THAT order, so it fails on its account and checkout.
    const expected = problem === "order" ? "checkout_configuration" : problem;
    assert.ok(audit && audit.details.problems.includes(expected), `${problem}: ${JSON.stringify(audit && audit.details)}`);
  }
  assert.ok(h.logs.some((l) => l.includes('"payment.mismatch"') && l.includes('"alert":true')));

  // Unknown order id in metadata
  const ghost = h.fake.createPayment(order.whopCheckoutId, { overrides: { metadata: { mc_order_id: "00000000-0000-4000-8000-000000000000" } } });
  await h.webhook("payment.succeeded", { id: ghost.id });
  assert.equal(await h.store.getEntitlement(buyer.id, orderId), null);

  // The real payment unlocks; a second, different payment for the same order is a mismatch.
  const real = h.fake.createPayment(order.whopCheckoutId);
  await h.webhook("payment.succeeded", { id: real.id });
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "active");
  const second = h.fake.createPayment(order.whopCheckoutId);
  await h.webhook("payment.succeeded", { id: second.id });
  const last = h.store._audit().filter((a) => a.action === "payment.mismatch").at(-1);
  assert.ok(last.details.problems.includes("second_payment"));
  assert.equal(granted(h).length, 1);
});

test("webhook.refund_before_success: a refund event that arrives first leaves the order refunded and locked", async (t) => {
  const { h, buyer, orderId, order } = await setup(t);
  const p = h.fake.createPayment(order.whopCheckoutId);
  h.fake.updatePayment(p.id, { substatus: "refunded", refunded_amount: h.fake.money(2000), refundable: false });
  let r = await h.webhook("refund.created", { id: "rfnd_abc123", amount: 20, status: "succeeded", payment: { id: p.id } });
  assert.equal(r.status, 200);
  r = await h.webhook("payment.succeeded", { id: p.id });
  assert.equal(r.status, 200);
  assert.equal((await h.store.getOrder(orderId)).status, "refunded");
  assert.equal(await h.store.getEntitlement(buyer.id, orderId), null);
});

test("webhook.refund_and_dispute_after_success: access is revoked or paused, then restored when a dispute is won", async (t) => {
  const { h, buyer, orderId, order } = await setup(t);
  const { payment } = await h.pay(orderId);
  h.fake.updatePayment(payment.id, { substatus: "dispute_needs_response", refundable: false });
  await h.webhook("dispute.created", { id: "dspt_1", payment: { id: payment.id } });
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "paused");
  let dl = await h.req("POST", `/v1/orders/${orderId}/download`, { user: buyer });
  assert.equal(dl.json.error.code, "download_locked");
  h.fake.updatePayment(payment.id, { substatus: "dispute_won", refundable: true });
  await h.webhook("dispute.updated", { id: "dspt_1", payment: { id: payment.id } });
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "active");
  h.fake.updatePayment(payment.id, { substatus: "refunded", refunded_amount: h.fake.money(2000), refundable: false });
  await h.webhook("refund.updated", { id: "rfnd_1", amount: 20, status: "succeeded", payment: { id: payment.id } });
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "revoked");
  dl = await h.req("POST", `/v1/orders/${orderId}/download`, { user: buyer });
  assert.equal(dl.json.error.code, "download_unavailable");
  // A later replay of payment.succeeded cannot bring access back.
  await h.webhook("payment.succeeded", { id: payment.id });
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "revoked");
});

test("webhook.retry_after_failure: a failed Whop re-read returns 503 and the same event succeeds on Whop's retry", async (t) => {
  const { h, buyer, orderId, order } = await setup(t);
  const p = h.fake.createPayment(order.whopCheckoutId);
  h.fake.failNext("retrievePayment", { status: 500 });
  const first = await h.webhook("payment.succeeded", { id: p.id }, { id: "msg_retry00000000001" });
  assert.equal(first.status, 503);
  assert.equal(await h.store.getEntitlement(buyer.id, orderId), null);
  assert.equal(h.store._processed().size, 0, "a failed event is not marked processed");
  h.fake.failNext("retrievePayment", { timeout: true });
  assert.equal((await h.webhook("payment.succeeded", { id: p.id }, { id: "msg_retry00000000001" })).status, 503);
  const retry = await h.webhook("payment.succeeded", { id: p.id }, { id: "msg_retry00000000001" });
  assert.equal(retry.status, 200);
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "active");
  // Webhook re-reads use the short path: one attempt each, no retries inside one delivery.
  assert.equal(h.fake.callsTo("retrievePayment").length, 3);
});

test("webhook.fee_check: a failed fee read never blocks the unlock; a wrong fee is alerted and audited", async (t) => {
  const { h, buyer, orderId, order } = await setup(t);
  const p = h.fake.createPayment(order.whopCheckoutId);
  h.fake.failNext("listPayments", { status: 503 });
  await h.webhook("payment.succeeded", { id: p.id });
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "active");
  assert.equal((await h.store.getOrder(orderId)).feeSeenCents ?? null, null);
  // The scheduled job re-runs the fee check; this time Whop reports the wrong fee.
  h.fake.hook("listPayments", (req) => ({
    status: 200,
    json: {
      data: [{ id: p.id, status: "paid", substatus: "succeeded", total: 20, subtotal: 20, refunded_amount: 0, currency: "usd", created_at: p.created_at, paid_at: p.paid_at, application_fee: { id: "apfee_1", amount: 1.2, amount_captured: 1.2, amount_refunded: 0, currency: "usd", created_at: p.created_at } }],
      page_info: { end_cursor: null, start_cursor: null, has_next_page: false, has_previous_page: false },
    },
  }));
  const tick = await h.req("POST", "/v1/internal/tick", { origin: null, headers: { authorization: `Bearer ${h.config.cronSecret}` } });
  assert.equal(tick.status, 200, tick.text);
  assert.equal((await h.store.getOrder(orderId)).feeSeenCents, 120);
  assert.ok(h.store._audit().some((a) => a.action === "order.fee_mismatch" && a.details.expectedCents === 160 && a.details.seenCents === 120));
  assert.ok(h.logs.some((l) => l.includes('"order.fee_mismatch"') && l.includes('"alert":true')));
});

test("webhook.bad_signature_flood_blocks_ip: 30 bad signatures in 10 minutes block that IP's forged posts for 15 minutes; signed deliveries always pass", async (t) => {
  const { h, buyer, orderId, order } = await setup(t);
  const p = h.fake.createPayment(order.whopCheckoutId);
  for (let i = 0; i < 31; i++) {
    const r = await h.webhook("payment.succeeded", { id: p.id }, { secret: "ws_attacker_secret_0123456789", ip: "192.0.2.66" });
    assert.equal(r.status, 401, `forged post ${i + 1}`);
  }
  // Now blocked: the next forged post from that IP is refused before anything else.
  const forged = await h.webhook("payment.succeeded", { id: p.id }, { secret: "ws_attacker_secret_0123456789", ip: "192.0.2.66" });
  assert.equal(forged.status, 429);
  assert.equal(await h.store.getEntitlement(buyer.id, orderId), null);
  assert.ok(h.store._audit().some((a) => a.action === "webhook.rejected" && a.subjectType === "ip"));
  // Whop's IPs are shared, so the block never applies to a correctly signed delivery, even from that IP.
  const fromWhop = await h.webhook("payment.succeeded", { id: p.id }, { ip: "192.0.2.66" });
  assert.equal(fromWhop.status, 200, fromWhop.text);
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "active");
});

test("webhook.envelope: a signed body whose id differs from the header, a non-v1 envelope or an unknown type changes nothing", async (t) => {
  const { h, buyer, orderId, order } = await setup(t);
  const p = h.fake.createPayment(order.whopCheckoutId);
  const ts = Math.floor(h.clock.now() / 1000);
  const id = "msg_envelope00000001";
  const body = JSON.stringify({ id: "msg_somethingelse001", api_version: "v1", type: "payment.succeeded", data: { id: p.id } });
  let r = await h.webhook("payment.succeeded", null, { id, rawBody: body, signature: `v1,${signWebhook(TEST_WEBHOOK_SECRET, id, ts, body)}`, timestamp: ts });
  assert.equal(r.status, 200);
  const v2 = JSON.stringify({ id, api_version: "v2", type: "payment.succeeded", data: { id: p.id } });
  r = await h.webhook("payment.succeeded", null, { id, rawBody: v2, signature: `v1,${signWebhook(TEST_WEBHOOK_SECRET, id, ts, v2)}`, timestamp: ts });
  assert.equal(r.status, 200);
  r = await h.webhook("membership.activated", { id: "mem_1" });
  assert.equal(r.status, 200);
  // A signed body with a prototype-pollution key is not parsed into state.
  const evil = `{"id":"${id}","api_version":"v1","type":"payment.succeeded","data":{"id":"${p.id}"},"__proto__":{"admin":true}}`;
  r = await h.webhook("payment.succeeded", null, { id, rawBody: evil, signature: `v1,${signWebhook(TEST_WEBHOOK_SECRET, id, ts, evil)}`, timestamp: ts });
  assert.equal(r.status, 200);
  assert.equal({}.admin, undefined);
  assert.equal(await h.store.getEntitlement(buyer.id, orderId), null);
  assert.equal(h.fake.callsTo("retrievePayment").length, 0);
});

test("webhook.external_sales and account events: sales made in Whop are listed but unlock nothing; account events re-read Whop", async (t) => {
  const h = createHarness(t);
  const seller = await h.seller("ext");
  const ext = h.fake.createExternalPayment(seller.bizId, 4500);
  let r = await h.webhook("payment.succeeded", { id: ext.id });
  assert.equal(r.status, 200);
  const sales = await h.req("GET", "/v1/sales", { user: seller });
  assert.equal(sales.json.sales.length, 1);
  assert.deepEqual([sales.json.sales[0].source, sales.json.sales[0].saleId, sales.json.sales[0].priceCents, sales.json.sales[0].canRefund], ["whop", ext.id, 4500, false]);
  assert.equal(h.store._entitlements().length, 0);

  // account.updated: the payload is ignored; Whop is re-read.
  h.fake.setAccount(seller.bizId, { capabilities: { accept_card_payments: "inactive", standard_payout: "inactive" } });
  r = await h.webhook("account.updated", { id: seller.bizId, capabilities: { accept_card_payments: "active" } });
  assert.equal(r.status, 200);
  assert.equal((await h.store.getSeller(seller.id)).canAcceptPayments, false);
  assert.ok(h.fake.callsTo("retrieveAccount").length >= 2);

  // verification.succeeded carries only {id, status}; the envelope account_id names the seller.
  h.fake.setAccount(seller.bizId, { capabilities: { accept_card_payments: "active", standard_payout: "active" } });
  r = await h.webhook("verification.succeeded", { id: "idv_1", status: "approved" }, { accountId: seller.bizId });
  assert.equal(r.status, 200);
  assert.equal((await h.store.getSeller(seller.id)).canAcceptPayments, true);

  // account.deleted: seller disconnected, products paused, audited.
  const product = await h.product(seller);
  r = await h.webhook("account.deleted", { id: seller.bizId });
  assert.equal(r.status, 200);
  assert.equal((await h.store.getSeller(seller.id)).state, "disconnected");
  assert.equal((await h.store.getProduct(product.id)).status, "paused");
  assert.ok(h.store._audit().some((a) => a.action === "seller.disconnected"));
  const me = await h.req("GET", "/v1/seller", { user: seller });
  assert.equal(me.json.seller.state, "disconnected");

  // Events for accounts we do not know are ignored.
  r = await h.webhook("account.updated", { id: "biz_Unknown000001" });
  assert.equal(r.status, 200);
});

test("webhook.body_too_large: over 256 KB is 413 before any verification", async (t) => {
  const h = createHarness(t);
  const big = "x".repeat(256 * 1024 + 1);
  const r = await h.webhook("payment.succeeded", null, { rawBody: big, signedBody: big });
  assert.equal(r.status, 413);
  assert.equal(r.json.error.code, "payload_too_large");
});
