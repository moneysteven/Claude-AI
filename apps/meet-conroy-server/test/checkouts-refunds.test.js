import { test } from "node:test";
import assert from "node:assert/strict";
import { createHarness, APP_ORIGIN } from "./helpers/harness.js";

test("checkouts.idempotent: the same key gives the same order and one Whop checkout; a double click reuses the open order", async (t) => {
  const h = createHarness(t);
  const seller = await h.seller("sue");
  const product = await h.product(seller, { priceCents: 1999 });
  const buyer = h.user("ben");
  const key = h.newIdem();
  const a = await h.checkout(buyer, product.id, key);
  const b = await h.checkout(buyer, product.id, key);
  assert.equal(a.status, 201, a.text);
  assert.equal(b.status, 201);
  assert.equal(b.headers.get("idempotent-replayed"), "true");
  assert.equal(a.json.orderId, b.json.orderId);
  const c = await h.checkout(buyer, product.id); // new key within the hour: same open order
  assert.equal(c.status, 200);
  assert.equal(c.json.orderId, a.json.orderId);
  const calls = h.fake.callsTo("createCheckoutConfiguration");
  assert.equal(calls.length, 1);
  const body = calls[0].body;
  assert.equal(calls[0].headers["idempotency-key"], `mc:checkout:v1:${a.json.orderId}`);
  assert.equal(body.account_id, seller.bizId);
  assert.equal(body.mode, "payment");
  assert.deepEqual(
    { currency: body.variant.currency, billing_type: body.variant.billing_type, initial_price: body.variant.initial_price, application_fee_amount: body.variant.application_fee_amount, visibility: body.variant.visibility },
    { currency: "usd", billing_type: "one_time", initial_price: 19.99, application_fee_amount: 1.6, visibility: "hidden" },
  );
  assert.ok(!("trial_period_days" in body.variant), "no trials, ever");
  assert.equal(body.redirect_url, `${APP_ORIGIN}/whop/return?order=${a.json.orderId}`);
  assert.equal(body.metadata.mc_order_id, a.json.orderId);
  const order = await h.store.getOrder(a.json.orderId);
  assert.equal(order.feeCents, 160);
  assert.ok(h.store._audit().some((x) => x.action === "checkout.created" && x.details.feeCents === 160));
});

test("checkouts.refuses: own product, paused product, product without a file, seller not ready, already owned, unknown product", async (t) => {
  const h = createHarness(t, { limits: { checkouts: [1000, 600] } });
  const seller = await h.seller("sel");
  const product = await h.product(seller);
  const buyer = h.user("buy");

  let r = await h.checkout(seller, product.id);
  assert.equal(r.json.error.code, "cannot_buy_own_product");

  r = await h.req("POST", `/v1/products/${product.id}/pause`, { user: seller });
  assert.equal(r.status, 200);
  r = await h.checkout(buyer, product.id);
  assert.equal(r.json.error.code, "product_paused");
  await h.req("POST", `/v1/products/${product.id}/resume`, { user: seller });

  const noFile = await h.req("POST", "/v1/products", { user: seller, body: { title: "Draft", priceCents: 900 }, idem: h.newIdem() });
  r = await h.checkout(buyer, noFile.json.product.id);
  assert.equal(r.json.error.code, "product_not_ready");

  h.fake.setAccount(seller.bizId, { capabilities: { accept_card_payments: "inactive", standard_payout: "inactive" } });
  await h.req("GET", "/v1/seller", { user: seller });
  r = await h.checkout(buyer, product.id);
  assert.equal(r.json.error.code, "seller_not_ready");
  h.fake.setAccount(seller.bizId, { capabilities: { accept_card_payments: "active", standard_payout: "active" } });
  await h.req("GET", "/v1/seller", { user: seller });

  const co = await h.checkout(buyer, product.id);
  await h.pay(co.json.orderId);
  r = await h.checkout(buyer, product.id);
  assert.equal(r.json.error.code, "already_owned");

  r = await h.checkout(buyer, "00000000-0000-4000-8000-000000000000");
  assert.equal(r.status, 404);
  r = await h.req("POST", "/v1/checkouts", { user: buyer, body: { productId: product.id } });
  assert.equal(r.json.error.code, "idempotency_key_required");
  r = await h.req("POST", "/v1/checkouts", { user: buyer, body: { productId: product.id }, idem: "short" });
  assert.equal(r.json.error.code, "idempotency_key_required");
});

test("products.pause_deletes_open_checkout_links and price changes apply to new checkouts only", async (t) => {
  const h = createHarness(t);
  const seller = await h.seller("pau");
  const product = await h.product(seller, { priceCents: 2000 });
  const buyer = h.user("pb");
  const co = await h.checkout(buyer, product.id);
  const r = await h.req("POST", `/v1/products/${product.id}/pause`, { user: seller });
  assert.equal(r.status, 200);
  const del = h.fake.callsTo("deleteCheckoutConfiguration");
  assert.equal(del.length, 1);
  assert.equal(del[0].path, `/checkout_configurations/${co.json.checkoutConfigurationId}`);
  assert.equal((await h.store.getOrder(co.json.orderId)).status, "expired");

  await h.req("POST", `/v1/products/${product.id}/resume`, { user: seller });
  const upd = await h.req("PATCH", `/v1/products/${product.id}`, { user: seller, body: { priceCents: 4900 } });
  assert.equal(upd.status, 200, upd.text);
  assert.equal(upd.json.product.feeCents, 392);
  const co2 = await h.checkout(buyer, product.id);
  assert.equal(co2.json.priceCents, 4900);
  const last = h.fake.callsTo("createCheckoutConfiguration").at(-1);
  assert.equal(last.body.variant.initial_price, 49);
  assert.equal(last.body.variant.application_fee_amount, 3.92);
  assert.ok(h.store._audit().some((a) => a.action === "product.price_changed"));
  // The price never goes to Whop's product; only title/description do.
  for (const c of h.fake.callsTo("updateProduct")) assert.ok(!("price" in c.body) && !("initial_price" in c.body));
});

async function paidSale(t, opts) {
  const h = createHarness(t, opts);
  const seller = await h.seller("ref");
  const product = await h.product(seller, { priceCents: 2000 });
  const buyer = h.user("rb");
  const co = await h.checkout(buyer, product.id);
  const { payment } = await h.pay(co.json.orderId);
  return { h, seller, buyer, product, orderId: co.json.orderId, payment };
}

test("refunds.only_own_paid_sales and refunds.idempotent", async (t) => {
  const { h, seller, orderId, payment } = await paidSale(t);
  const key = h.newIdem();
  const r1 = await h.req("POST", `/v1/sales/${orderId}/refund`, { user: seller, body: {}, idem: key });
  assert.equal(r1.status, 202, r1.text);
  assert.equal(r1.json.refund.status, "requested");
  const r2 = await h.req("POST", `/v1/sales/${orderId}/refund`, { user: seller, body: {}, idem: key });
  assert.equal(r2.status, 202);
  assert.equal(r2.headers.get("idempotent-replayed"), "true");
  assert.equal(r2.json.refund.id, r1.json.refund.id);
  const calls = h.fake.callsTo("refundPayment");
  assert.equal(calls.length, 1, "one refund at Whop");
  assert.equal(calls[0].path, `/payments/${payment.id}/refund`);
  assert.equal(calls[0].headers["idempotency-key"], `mc:refund:v1:${r1.json.refund.id}`);
  assert.ok(!("partial_amount" in calls[0].body), "a full refund sends no amount");
  // The same key with a different body is refused.
  const r3 = await h.req("POST", `/v1/sales/${orderId}/refund`, { user: seller, body: { amountCents: 100 }, idem: key });
  assert.equal(r3.status, 422);
  assert.equal(r3.json.error.code, "idempotency_key_reused");
  // The order changes only when Whop's refund webhook arrives.
  assert.equal((await h.store.getOrder(orderId)).status, "paid");
  await h.webhook("refund.updated", { id: "rfnd_x1", amount: 20, status: "succeeded", payment: { id: payment.id }, metadata: { mc_refund_id: r1.json.refund.id, mc_order_id: orderId } });
  assert.equal((await h.store.getOrder(orderId)).status, "refunded");
  assert.equal((await h.store.getRefund(r1.json.refund.id)).state, "succeeded");
  // Nothing left: a new refund request is refused.
  const r4 = await h.req("POST", `/v1/sales/${orderId}/refund`, { user: seller, body: {}, idem: h.newIdem() });
  assert.equal(r4.status, 409);
  assert.equal(r4.json.error.code, "refund_not_possible");
  assert.ok(h.store._audit().some((a) => a.action === "refund.requested"));
});

test("refunds.partial: amounts are checked against what is left; the client never sets a fee", async (t) => {
  const { h, seller, orderId } = await paidSale(t);
  let r = await h.req("POST", `/v1/sales/${orderId}/refund`, { user: seller, body: { amountCents: 2001 }, idem: h.newIdem() });
  assert.equal(r.status, 422);
  assert.equal(r.json.error.code, "refund_amount_too_high");
  for (const bad of [0, -5, 1.5, "500", null]) {
    r = await h.req("POST", `/v1/sales/${orderId}/refund`, { user: seller, body: { amountCents: bad }, idem: h.newIdem() });
    assert.equal(r.status, 400, JSON.stringify(bad));
  }
  r = await h.req("POST", `/v1/sales/${orderId}/refund`, { user: seller, body: { amountCents: 500, feeCents: 0 }, idem: h.newIdem() });
  assert.equal(r.status, 400);
  r = await h.req("POST", `/v1/sales/${orderId}/refund`, { user: seller, body: { amountCents: 500 }, idem: h.newIdem() });
  assert.equal(r.status, 202, r.text);
  const call = h.fake.callsTo("refundPayment").at(-1);
  assert.equal(call.body.partial_amount, 5);
});

test("refunds.refused_when_not_paid_or_disputed_or_on_the_wrong_account", async (t) => {
  const h = createHarness(t, { limits: { refunds: [1000, 3600] } });
  const seller = await h.seller("rw");
  const product = await h.product(seller);
  const buyer = h.user("rwb");
  const co = await h.checkout(buyer, product.id);
  // Not paid yet
  let r = await h.req("POST", `/v1/sales/${co.json.orderId}/refund`, { user: seller, body: {}, idem: h.newIdem() });
  assert.equal(r.json.error.code, "refund_not_possible");
  const { payment } = await h.pay(co.json.orderId);
  // Disputed at Whop
  h.fake.updatePayment(payment.id, { substatus: "dispute_needs_response" });
  r = await h.req("POST", `/v1/sales/${co.json.orderId}/refund`, { user: seller, body: {}, idem: h.newIdem() });
  assert.equal(r.json.error.code, "refund_not_possible");
  // The payment now shows another account (should never happen): refused, audited, alerted.
  h.fake.updatePayment(payment.id, { substatus: "succeeded", account_id: "biz_SomebodyElse01" });
  r = await h.req("POST", `/v1/sales/${co.json.orderId}/refund`, { user: seller, body: {}, idem: h.newIdem() });
  assert.equal(r.json.error.code, "refund_not_possible");
  assert.ok(h.store._audit().some((a) => a.action === "payment.mismatch" && a.details.during === "refund"));
  assert.equal(h.fake.callsTo("refundPayment").length, 0);
});

test("refunds.whop_failure: an upstream error releases the key so the same request can be retried", async (t) => {
  const { h, seller, orderId } = await paidSale(t);
  const key = h.newIdem();
  h.fake.failNext("refundPayment", { status: 500 }, 3);
  const r1 = await h.req("POST", `/v1/sales/${orderId}/refund`, { user: seller, body: {}, idem: key });
  assert.equal(r1.status, 503);
  const r2 = await h.req("POST", `/v1/sales/${orderId}/refund`, { user: seller, body: {}, idem: key });
  assert.equal(r2.status, 202, r2.text);
  const keys = new Set(h.fake.callsTo("refundPayment").map((c) => c.headers["idempotency-key"]));
  assert.equal(keys.size, 1, "the retry reuses the same Whop Idempotency-Key");
});
