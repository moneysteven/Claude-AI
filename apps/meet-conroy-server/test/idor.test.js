import { test } from "node:test";
import assert from "node:assert/strict";
import { createHarness } from "./helpers/harness.js";

async function twoSellers(t) {
  const h = createHarness(t, { limits: { productsWrite: [1000, 3600], refunds: [1000, 3600], links: [1000, 3600], uploads: [1000, 3600], downloads: [1000, 600] } });
  const A = await h.seller("alice");
  const B = await h.seller("bob");
  const pA = await h.product(A, { title: "Alice guide" });
  const pB = await h.product(B, { title: "Bob guide" });
  const buyerOfB = h.user("carol");
  const coB = await h.checkout(buyerOfB, pB.id);
  const { payment: payB } = await h.pay(coB.json.orderId);
  const extB = h.fake.createExternalPayment(B.bizId, 5000);
  await h.webhook("payment.succeeded", { id: extB.id });
  const buyerOfA = h.user("dave");
  const coA = await h.checkout(buyerOfA, pA.id);
  await h.pay(coA.json.orderId);
  return { h, A, B, pA, pB, buyerOfB, buyerOfA, orderB: coB.json.orderId, orderA: coA.json.orderId, payB, extB };
}

test("idor.seller_cannot_touch_another_sellers_records: B's ids in the path get 404 and reach nothing", async (t) => {
  const { h, A, B, pB, orderB, payB, extB } = await twoSellers(t);
  const before = h.fake.calls.length;
  const auditBefore = h.store._audit().length;
  const attempts = [
    ["PATCH", `/v1/products/${pB.id}`, { title: "Mine now" }],
    ["PATCH", `/v1/products/${pB.id}`, { priceCents: 900 }],
    ["POST", `/v1/products/${pB.id}/pause`],
    ["POST", `/v1/products/${pB.id}/resume`],
    ["POST", `/v1/products/${pB.id}/file-upload-url`, { contentType: "application/pdf", sizeBytes: 10 }],
    ["POST", `/v1/products/${pB.id}/file-confirm`],
    ["POST", `/v1/products/${pB.id}/file-download`],
    ["GET", `/v1/orders/${orderB}`],
    ["POST", `/v1/orders/${orderB}/download`],
    ["POST", `/v1/sales/${orderB}/refund`, {}],
    ["POST", `/v1/sales/${orderB}/refund`, { amountCents: 100 }],
    ["POST", `/v1/sales/${payB.id}/refund`, {}],
    ["POST", `/v1/sales/${extB.id}/refund`, {}],
  ];
  for (const [method, path, body] of attempts) {
    const r = await h.req(method, path, { user: A, body, idem: h.newIdem() });
    assert.equal(r.status, 404, `${method} ${path} -> ${r.status} ${r.text}`);
    assert.equal(r.json.error.code, "not_found");
  }
  assert.equal(h.fake.calls.length, before, "no Whop call was made for any of them");
  assert.equal(h.store._audit().length, auditBefore, "no money or permission action happened");
  // B's records are unchanged.
  const prodB = await h.store.getProduct(pB.id);
  assert.equal(prodB.title, "Bob guide");
  assert.equal(prodB.status, "active");
  assert.equal(prodB.priceCents, 2000);
  assert.equal((await h.store.getOrder(orderB)).status, "paid");
  assert.equal(h.fake.callsTo("refundPayment").length, 0);
  void B;
});

test("idor.ids_in_body_and_query_are_refused: no endpoint takes a seller, account, buyer or order id from the client", async (t) => {
  const { h, A, B, pA, pB, orderB, orderA } = await twoSellers(t);
  const before = h.fake.calls.length;
  const bodyAttempts = [
    ["POST", "/v1/seller/onboarding-link", { accountId: B.bizId }],
    ["POST", "/v1/seller/payouts-link", { account_id: B.bizId }],
    ["POST", "/v1/seller", { consent: true, whopAccountId: B.bizId }],
    ["POST", "/v1/products", { title: "x", priceCents: 900, sellerUserId: B.id }],
    ["PATCH", `/v1/products/${pA.id}`, { title: "x", sellerUserId: B.id }],
    ["PATCH", `/v1/products/${pA.id}`, { id: pB.id, title: "x" }],
    ["POST", `/v1/sales/${orderA}/refund`, { saleId: orderB }],
    ["POST", `/v1/sales/${orderA}/refund`, { orderId: orderB }],
    ["POST", "/v1/checkouts", { productId: pB.id, buyerUserId: B.id }],
    ["POST", "/v1/checkouts", { productId: pB.id, sellerAccountId: A.bizId }],
  ];
  for (const [method, path, body] of bodyAttempts) {
    const r = await h.req(method, path, { user: A, body, idem: h.newIdem() });
    assert.equal(r.status, 400, `${method} ${path} ${JSON.stringify(body)} -> ${r.status}`);
    assert.equal(r.json.error.code, "invalid_request");
  }
  const queryAttempts = [
    `/v1/products?sellerId=${B.id}`,
    `/v1/products?seller_user_id=${B.id}`,
    `/v1/sales?accountId=${B.bizId}`,
    `/v1/sales?status=paid&status=all`,
    `/v1/seller?userId=${B.id}`,
    `/v1/orders/${orderA}?buyer=${B.id}`,
  ];
  for (const path of queryAttempts) {
    const r = await h.req("GET", path, { user: A });
    assert.equal(r.status, 400, `${path} -> ${r.status}`);
  }
  assert.equal(h.fake.calls.length, before);

  // The lists only ever show the caller's own records.
  const products = await h.req("GET", "/v1/products", { user: A });
  assert.deepEqual(products.json.products.map((p) => p.id), [pA.id]);
  const sales = await h.req("GET", "/v1/sales?status=all", { user: A });
  assert.deepEqual(sales.json.sales.map((s) => s.saleId), [orderA]);
  const bSales = await h.req("GET", "/v1/sales?status=all", { user: B });
  assert.equal(bSales.json.sales.length, 2);
});

test("idor.buyers: a buyer cannot refund their own purchase, read the seller's sales or another buyer's order", async (t) => {
  const { h, buyerOfA, buyerOfB, orderA, orderB } = await twoSellers(t);
  let r = await h.req("POST", `/v1/sales/${orderA}/refund`, { user: buyerOfA, body: {}, idem: h.newIdem() });
  assert.equal(r.status, 404);
  r = await h.req("GET", "/v1/sales", { user: buyerOfA });
  assert.equal(r.status, 409);
  assert.equal(r.json.error.code, "seller_not_ready");
  r = await h.req("GET", `/v1/orders/${orderB}`, { user: buyerOfA });
  assert.equal(r.status, 404);
  r = await h.req("POST", `/v1/orders/${orderB}/download`, { user: buyerOfA });
  assert.equal(r.status, 404);
  r = await h.req("GET", `/v1/orders/${orderB}`, { user: buyerOfB });
  assert.equal(r.status, 200);
  assert.equal(h.fake.callsTo("refundPayment").length, 0);
});

test("idor.ids_are_checked_by_pattern: malformed, upper-case, traversal and encoded ids are 404 or 400, never a lookup", async (t) => {
  const { h, A, pA, pB } = await twoSellers(t);
  const upper = pA.id.toUpperCase();
  for (const path of [
    `/v1/products/${upper}/pause`,
    "/v1/products/1/pause",
    "/v1/products/..%2f..%2fseller/pause",
    `/v1/products/${pA.id}%00/pause`,
    `/v1/products/${pA.id}/../${pB.id}/pause`, // the URL parser resolves this to B's product: still 404
    `/v1/products/${pA.id}/%2e%2e/${pB.id}/pause`,
    "/v1/sales/pay_/refund",
    "/v1/sales/biz_abcd1234/refund",
    "/v1/orders/' OR 1=1 --",
  ]) {
    const r = await h.req("POST", path, { user: A, body: {}, idem: h.newIdem() });
    assert.ok([400, 404, 405].includes(r.status), `${path} -> ${r.status}`);
  }
  assert.equal((await h.store.getProduct(pA.id)).status, "active");
  assert.equal((await h.store.getProduct(pB.id)).status, "active");
});
