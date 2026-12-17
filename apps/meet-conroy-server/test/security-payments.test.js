// Security regression suite: payments. Each test is an attacker's proof of concept (PAY-1 .. PAY-11),
// turned round to assert the SAFE behaviour. They failed before the fixes and must keep passing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHarness } from "./helpers/harness.js";
import { gates, isGet } from "./helpers/gates.js";
import { derivePaymentState, KNOWN_SUBSTATUSES, ACTIVE_SUBSTATUSES, REVOKE_SUBSTATUSES } from "../src/derive.js";

const SPEC = JSON.parse(readFileSync(new URL("./fixtures/whop-openapi-subset.json", import.meta.url), "utf8"));

async function sale(h, priceCents = 2000) {
  const seller = await h.seller("sel");
  const product = await h.product(seller, { priceCents });
  const buyer = h.user("buy");
  const co = await h.checkout(buyer, product.id);
  assert.equal(co.status, 201, co.text);
  const order = await h.store.getOrder(co.json.orderId);
  return { seller, product, buyer, order, orderId: order.id };
}

const mismatches = (h) => h.store._audit().filter((a) => a.action === "payment.mismatch");

// ---- PAY-1: discounts and $0 payments --------------------------------------------------------------
test("security.PAY-1: a 100%-off promo payment (total 0.00) never unlocks", async (t) => {
  const h = createHarness(t);
  const { buyer, order, orderId } = await sale(h);
  const p = h.fake.createPayment(order.whopCheckoutId, { overrides: { total: h.fake.money(0), promo_code_id: "promo_HundredPercentOff" } });
  h.fake.state.payments.get(p.id).__fee_override = null;
  const r = await h.webhook("payment.succeeded", { id: p.id });
  assert.equal(r.status, 200);
  assert.equal(await h.store.getEntitlement(buyer.id, orderId), null);
  assert.notEqual((await h.store.getOrder(orderId)).status, "paid");
  const problems = mismatches(h).at(-1).details.problems;
  assert.ok(problems.includes("promo_code") && problems.includes("total"), JSON.stringify(problems));
  const dl = await h.req("POST", `/v1/orders/${orderId}/download`, { user: buyer });
  assert.notEqual(dl.status, 200);
});

test("security.PAY-1b: 95% off (total 1.00 on a 20.00 order), or any total below the price, never unlocks", async (t) => {
  const h = createHarness(t);
  const { buyer, order, orderId } = await sale(h);
  const promo = h.fake.createPayment(order.whopCheckoutId, { overrides: { total: h.fake.money(100), promo_code_id: "promo_NinetyFive" } });
  await h.webhook("payment.succeeded", { id: promo.id });
  assert.equal(await h.store.getEntitlement(buyer.id, orderId), null);
  // No promo id, but the buyer paid less than the price: still refused.
  const low = h.fake.createPayment(order.whopCheckoutId, { overrides: { total: h.fake.money(1999) } });
  await h.webhook("payment.succeeded", { id: low.id });
  assert.equal(await h.store.getEntitlement(buyer.id, orderId), null);
  assert.ok(mismatches(h).at(-1).details.problems.includes("total"));
  // A missing total is a mismatch too.
  const none = h.fake.createPayment(order.whopCheckoutId, { overrides: { total: null } });
  await h.webhook("payment.succeeded", { id: none.id });
  assert.equal(await h.store.getEntitlement(buyer.id, orderId), null);
});

test("security.PAY-1c: tax added on top (total above the price) still unlocks", async (t) => {
  const h = createHarness(t);
  const { buyer, order, orderId } = await sale(h);
  const p = h.fake.createPayment(order.whopCheckoutId, { overrides: { total: h.fake.money(2150) } });
  await h.webhook("payment.succeeded", { id: p.id });
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "active");
});

test("security.PAY-1d: a fee below the 3% holds the file (paused) for the owner to review, instead of only logging", async (t) => {
  const h = createHarness(t);
  const { buyer, order, orderId } = await sale(h);
  const p = h.fake.createPayment(order.whopCheckoutId);
  h.fake.state.payments.get(p.id).__fee_override = { id: "apfee_low", amount: 0.5, amount_captured: 0.5, amount_refunded: 0, currency: "usd", created_at: p.created_at };
  await h.webhook("payment.succeeded", { id: p.id });
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "paused");
  assert.ok(h.store._audit().some((a) => a.action === "entitlement.paused" && a.details && a.details.reason === "fee_hold"));
  assert.ok(h.logs.some((l) => l.includes('"order.fee_mismatch"') && l.includes('"alert":true')));
  const dl = await h.req("POST", `/v1/orders/${orderId}/download`, { user: buyer });
  assert.notEqual(dl.status, 200);
});

// At 3% a few cents is a large share of the fee (27 cents on a US$9 sale), so the hold is checked at the last cent:
// one cent under the order's fee holds the file, exactly the fee unlocks it. 950 is the half-cent case (28.5 -> 29).
for (const [price, ok, low] of [[2000, 0.6, 0.59], [950, 0.29, 0.28], [900, 0.27, 0.26], [1_000_000, 300, 299.99]]) {
  test(`security.PAY-1e: at ${price} a fee one cent under 3% holds the file, exactly 3% does not`, async (t) => {
    for (const [amt, want] of [[low, "paused"], [ok, "active"]]) {
      const h = createHarness(t);
      const { buyer, order, orderId } = await sale(h, price);
      const p = h.fake.createPayment(order.whopCheckoutId);
      h.fake.state.payments.get(p.id).__fee_override = { id: "apfee_b", amount: amt, amount_captured: amt, amount_refunded: 0, currency: "usd", created_at: p.created_at };
      await h.webhook("payment.succeeded", { id: p.id });
      assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, want, `${amt} on ${price}`);
    }
  });
}

// ---- PAY-2: the webhook kill switch ----------------------------------------------------------------
test("security.PAY-2: 31 forged posts from Whop's own IP never block a correctly signed delivery from that IP", async (t) => {
  const h = createHarness(t);
  const { buyer, order, orderId } = await sale(h);
  const WHOP_EGRESS = "198.51.100.9";
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 31; i++) {
      await h.webhook("payment.succeeded", { id: "pay_forged0000" }, { ip: WHOP_EGRESS, secret: "ws_attacker_not_the_secret_000" });
    }
    h.clock.advance(14 * 60 * 1000);
  }
  const p = h.fake.createPayment(order.whopCheckoutId);
  const genuine = await h.webhook("payment.succeeded", { id: p.id }, { ip: WHOP_EGRESS });
  assert.equal(genuine.status, 200, genuine.text);
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "active");
});

// ---- PAY-3: an old re-read can never overwrite a newer one -----------------------------------------
test("security.PAY-3: a payment.succeeded re-read that commits after a full refund leaves the order refunded and locked", async (t) => {
  const g = gates();
  const h = createHarness(t, { fetchWrap: g.wrap });
  const { buyer, order, orderId } = await sale(h);
  const p = h.fake.createPayment(order.whopCheckoutId);
  const hold = g.gate((url, init) => url.endsWith(`/payments/${p.id}`) && isGet(init));
  const A = h.webhook("payment.succeeded", { id: p.id });
  await hold.reached;
  h.fake.updatePayment(p.id, { substatus: "refunded", refunded_amount: h.fake.money(2000), refundable: false });
  const B = await h.webhook("refund.created", { id: "rfnd_x1", status: "succeeded", payment: { id: p.id } });
  assert.equal(B.status, 200);
  hold.release();
  const a = await A;
  assert.ok(a.status === 200 || a.status === 503, a.text);
  const o = await h.store.getOrder(orderId);
  assert.equal(o.status, "refunded");
  assert.equal(o.refundedCents, 2000);
  const ent = await h.store.getEntitlement(buyer.id, orderId);
  assert.ok(ent === null || ent.state === "revoked", JSON.stringify(ent));
  const dl = await h.req("POST", `/v1/orders/${orderId}/download`, { user: buyer });
  assert.notEqual(dl.status, 200);
});

test("security.PAY-3b: revoked is final; a late event re-read never restores it", async (t) => {
  const g = gates();
  const h = createHarness(t, { fetchWrap: g.wrap });
  const { buyer, order, orderId } = await sale(h);
  const p = h.fake.createPayment(order.whopCheckoutId);
  await h.webhook("payment.succeeded", { id: p.id });
  const hold = g.gate((url, init) => url.endsWith(`/payments/${p.id}`) && isGet(init));
  const A = h.webhook("refund.updated", { id: "rfnd_old", status: "pending", payment: { id: p.id } });
  await hold.reached;
  h.fake.updatePayment(p.id, { substatus: "refunded", refunded_amount: h.fake.money(2000), refundable: false });
  await h.webhook("refund.created", { id: "rfnd_x2", status: "succeeded", payment: { id: p.id } });
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "revoked");
  hold.release();
  await A;
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "revoked");
  assert.equal((await h.store.getOrder(orderId)).status, "refunded");
  // Even a re-read that is newer and says "paid" again cannot bring a revoked file back.
  h.fake.updatePayment(p.id, { substatus: "succeeded", refunded_amount: h.fake.money(0), refundable: true });
  await h.webhook("dispute.updated", { id: "dspt_9", payment: { id: p.id } });
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "revoked");
});

// ---- PAY-5: allow-list of substatuses --------------------------------------------------------------
test("security.PAY-5: dispute_lost revokes for good; a later dispute_closed does not restore access", async (t) => {
  const h = createHarness(t);
  const { buyer, order, orderId } = await sale(h);
  const p = h.fake.createPayment(order.whopCheckoutId);
  await h.webhook("payment.succeeded", { id: p.id });
  h.fake.updatePayment(p.id, { substatus: "dispute_lost", refundable: false });
  await h.webhook("dispute.updated", { id: "dspt_1", payment: { id: p.id } });
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "revoked");
  h.fake.updatePayment(p.id, { substatus: "dispute_closed" });
  await h.webhook("dispute.updated", { id: "dspt_1", payment: { id: p.id } });
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "revoked");
});

test("security.PAY-5b: every one of Whop's 30 receipt substatuses maps by allow-list; unknown values pause", () => {
  const enumValues = SPEC.schemas.FriendlyReceiptStatus.enum;
  assert.equal(enumValues.length, 30);
  assert.deepEqual([...KNOWN_SUBSTATUSES].sort(), [...enumValues].sort(), "derive.js knows exactly the pinned enum");
  const money = (cents) => ({ amount: (cents / 100).toFixed(2), currency: "usd", decimals: 2, display_decimals: 2 });
  for (const substatus of [...enumValues, "a_value_whop_adds_later"]) {
    const d = derivePaymentState({ status: "paid", substatus, currency: "usd", total: money(2000), refunded_amount: money(0) });
    if (ACTIVE_SUBSTATUSES.includes(substatus)) assert.equal(d.entitlement, "active", substatus);
    else if (REVOKE_SUBSTATUSES.includes(substatus)) assert.equal(d.entitlement, "revoked", substatus);
    else assert.equal(d.entitlement, "paused", substatus);
  }
  for (const s of ["resolution_lost", "auto_refunded", "refunded", "dispute_lost"]) assert.ok(REVOKE_SUBSTATUSES.includes(s), s);
  for (const s of ["open_resolution", "dispute_closed", "resolution_needs_response", "dispute_warning", "blocked", "price_too_low", "requires_capture"]) {
    assert.ok(!ACTIVE_SUBSTATUSES.includes(s), s);
  }
  // Anything that is not status "paid" never gives access.
  for (const status of SPEC.schemas.ReceiptStatus.enum.filter((s) => s !== "paid")) {
    const d = derivePaymentState({ status, substatus: "succeeded", currency: "usd", total: money(2000), refunded_amount: money(0) });
    assert.equal(d.entitlement, "none", status);
  }
});

test("security.PAY-5c: an unknown substatus pauses access and alerts the owner", async (t) => {
  const h = createHarness(t);
  const { buyer, order, orderId } = await sale(h);
  const p = h.fake.createPayment(order.whopCheckoutId);
  await h.webhook("payment.succeeded", { id: p.id });
  h.fake.updatePayment(p.id, { substatus: "something_new" });
  await h.webhook("dispute.updated", { id: "dspt_2", payment: { id: p.id } });
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "paused");
  assert.ok(h.logs.some((l) => l.includes('"payment.unknown_substatus"') && l.includes('"alert":true')));
});

// ---- PAY-6: a paid buyer is never stuck -----------------------------------------------------------
test("security.PAY-6: payment.succeeded while Whop still says pending is not consumed; Whop's retry unlocks", async (t) => {
  const h = createHarness(t);
  const { buyer, order, orderId } = await sale(h);
  const p = h.fake.createPayment(order.whopCheckoutId, { status: "pending", substatus: "pending" });
  const first = await h.webhook("payment.succeeded", { id: p.id }, { id: "msg_paysucc000000001" });
  assert.equal(first.status, 503, "not recorded, so Whop delivers it again");
  assert.ok(first.headers.get("retry-after"));
  assert.equal(await h.store.getEntitlement(buyer.id, orderId), null);
  h.fake.updatePayment(p.id, { status: "paid", substatus: "succeeded", refundable: true, paid_at: new Date(h.clock.now()).toISOString() });
  const retry = await h.webhook("payment.succeeded", { id: p.id }, { id: "msg_paysucc000000001" });
  assert.equal(retry.status, 200, retry.text);
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "active");
});

// ---- PAY-7: one paid payment per order; retries after a decline work --------------------------------
test("security.PAY-7: a declined attempt does not pin the order; the buyer's paid retry on the same link unlocks", async (t) => {
  const h = createHarness(t);
  const { buyer, product, order, orderId } = await sale(h);
  const declined = h.fake.createPayment(order.whopCheckoutId, { status: "open", substatus: "failed" });
  await h.webhook("payment.failed", { id: declined.id });
  assert.equal((await h.store.getOrder(orderId)).whopPaymentId, null);
  const again = await h.checkout(buyer, product.id);
  assert.equal(again.json.orderId, orderId);
  const good = h.fake.createPayment(order.whopCheckoutId);
  await h.webhook("payment.succeeded", { id: good.id });
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "active");
  assert.equal((await h.store.getOrder(orderId)).whopPaymentId, good.id);
  assert.ok(!mismatches(h).some((m) => m.details.problems.includes("second_payment")));
});

test("security.PAY-7b: a real second PAID payment for a paid order is refunded automatically, once", async (t) => {
  const h = createHarness(t);
  const { buyer, order, orderId } = await sale(h);
  const first = h.fake.createPayment(order.whopCheckoutId);
  await h.webhook("payment.succeeded", { id: first.id });
  const second = h.fake.createPayment(order.whopCheckoutId);
  const r = await h.webhook("payment.succeeded", { id: second.id });
  assert.equal(r.status, 200, r.text);
  const refunds = h.fake.callsTo("refundPayment");
  assert.equal(refunds.length, 1);
  assert.equal(refunds[0].path, `/payments/${second.id}/refund`);
  assert.equal(refunds[0].headers["idempotency-key"], `mc:refund-dup:v1:${second.id}`);
  assert.equal(h.fake.state.payments.get(second.id).substatus, "refunded");
  const mm = mismatches(h).at(-1);
  assert.ok(mm.details.problems.includes("second_payment") && mm.details.autoRefunded === true);
  // Whop retries the same event: no second refund. The first payment's access is untouched.
  await h.webhook("payment.succeeded", { id: second.id }, { id: r.id });
  assert.equal(h.fake.callsTo("refundPayment").length, 1);
  assert.equal((await h.store.getEntitlement(buyer.id, orderId)).state, "active");
  assert.equal((await h.store.getOrder(orderId)).whopPaymentId, first.id);
});

// ---- PAY-8: the checkout answer is checked against what was asked -----------------------------------
test("security.PAY-8: a recurring variant with a trial at another price is refused and deleted; a fresh plan is always forced", async (t) => {
  const h = createHarness(t);
  const seller = await h.seller("sel");
  const product = await h.product(seller, { priceCents: 2000 });
  const buyer = h.user("buy");
  h.fake.hook("createCheckoutConfiguration", (req) => ({
    status: 200,
    json: {
      id: "ch_ReusedVariant01", account_id: req.body.account_id, mode: "payment", created_at: "x", updated_at: "x",
      purchase_url: "https://whop.com/checkout/ch_ReusedVariant01/", metadata: req.body.metadata, redirect_url: req.body.redirect_url,
      variant: { id: "plan_Reused000001", billing_type: "renewal", initial_price: 0, renewal_price: 20, trial_period_days: 7,
        billing_period: 30, visibility: "visible", release_method: "buy_now", currency: "usd", expiration_days: null, three_ds_level: null, adaptive_pricing_enabled: true },
    },
  }));
  const co = await h.checkout(buyer, product.id);
  assert.equal(co.status, 502, co.text);
  assert.equal(co.json.error.code, "upstream_rejected");
  assert.ok(!co.text.includes("whop.com/checkout"));
  const sent = h.fake.callsTo("createCheckoutConfiguration")[0].body;
  assert.equal(sent.variant.force_create_new_plan, true);
  const del = h.fake.callsTo("deleteCheckoutConfiguration");
  assert.equal(del.length, 1);
  assert.equal(del[0].path, "/checkout_configurations/ch_ReusedVariant01");
  assert.ok(h.store._audit().some((a) => a.action === "checkout.rejected"));
  assert.ok(h.logs.some((l) => l.includes('"whop.checkout_variant_mismatch"')));
});

// ---- PAY-9: one open refund per sale ----------------------------------------------------------------
test("security.PAY-9: two partial refunds at the same moment (two keys) reach Whop once; the other is refund_in_progress", async (t) => {
  const h = createHarness(t);
  const { seller, order, orderId } = await sale(h);
  const p = h.fake.createPayment(order.whopCheckoutId);
  await h.webhook("payment.succeeded", { id: p.id });
  const [a, b] = await Promise.all([
    h.req("POST", `/v1/sales/${orderId}/refund`, { user: seller, body: { amountCents: 500 }, idem: h.newIdem() }),
    h.req("POST", `/v1/sales/${orderId}/refund`, { user: seller, body: { amountCents: 500 }, idem: h.newIdem() }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [202, 409]);
  assert.equal([a, b].find((r) => r.status === 409).json.error.code, "refund_in_progress");
  assert.equal(h.fake.callsTo("refundPayment").length, 1);
  assert.equal(h.fake.state.payments.get(p.id).refunded_amount.amount, "5.00");
  // Once Whop confirms the first refund, the seller may refund again.
  const done = [a, b].find((r) => r.status === 202).json.refund;
  await h.webhook("refund.created", { id: "rfnd_first", status: "succeeded", payment: { id: p.id }, metadata: { mc_refund_id: done.id, mc_order_id: orderId } });
  const c = await h.req("POST", `/v1/sales/${orderId}/refund`, { user: seller, body: { amountCents: 500 }, idem: h.newIdem() });
  assert.equal(c.status, 202, c.text);
});

// ---- PAY-10: near-full partial refunds are flagged (owner decision on the threshold) ---------------
test("security.PAY-10: a partial refund that leaves almost nothing is flagged to the owner", async (t) => {
  const h = createHarness(t);
  const { seller, order, orderId } = await sale(h);
  const p = h.fake.createPayment(order.whopCheckoutId);
  await h.webhook("payment.succeeded", { id: p.id });
  const rf = await h.req("POST", `/v1/sales/${orderId}/refund`, { user: seller, body: { amountCents: 1999 }, idem: h.newIdem() });
  assert.equal(rf.status, 202, rf.text);
  assert.ok(h.logs.some((l) => l.includes('"refund.nearly_full_partial"') && l.includes('"alert":true')));
});

// ---- PAY-11: a reused client key never brings back an order for another product ----------------------
test("security.PAY-11: the same client key 25 h later for another seller's product makes a correct new order", async (t) => {
  const h = createHarness(t);
  const sA = await h.seller("sa");
  const pA = await h.product(sA, { priceCents: 5000 });
  const sB = await h.seller("sb");
  const pB = await h.product(sB, { priceCents: 900 });
  const buyer = h.user("buy");
  const key = h.newIdem();
  h.fake.failNext("createCheckoutConfiguration", { status: 500 }, 3);
  const first = await h.checkout(buyer, pA.id, key);
  assert.ok(first.status >= 500);
  h.clock.advance(25 * 3600 * 1000);
  buyer.token = h.token(buyer.id);
  const second = await h.checkout(buyer, pB.id, key);
  assert.equal(second.status, 201, second.text);
  const cfg = h.fake.callsTo("createCheckoutConfiguration").at(-1).body;
  const order = await h.store.getOrder(second.json.orderId);
  assert.equal(order.productId, pB.id);
  assert.equal(order.priceCents, 900);
  assert.equal(order.sellerUserId, sB.id);
  assert.equal(cfg.account_id, sB.bizId);
  assert.equal(cfg.variant.initial_price, 9);
  assert.equal(cfg.metadata.mc_product_id, pB.id);
  assert.equal(cfg.metadata.mc_order_id, order.id);
  // The same key and the same product after the old order expired: refused, never reused.
  const third = await h.checkout(buyer, pA.id, key);
  assert.equal(third.status, 422, third.text);
  assert.equal(third.json.error.code, "idempotency_key_reused");
});
