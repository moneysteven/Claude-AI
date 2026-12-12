import { test } from "node:test";
import assert from "node:assert/strict";
import { createHarness } from "./helpers/harness.js";

test("flow: seller sets up, lists a product, a buyer pays, the file unlocks, the seller sees the sale", async (t) => {
  const h = createHarness(t);
  const seller = await h.seller("sam");
  const product = await h.product(seller, { priceCents: 2000 });
  assert.equal(product.feeCents, 160);
  assert.equal(product.sellerGetsBeforeWhopFeeCents, 1840);

  const buyer = h.user("bea");
  const co = await h.checkout(buyer, product.id);
  assert.equal(co.status, 201, co.text);
  assert.match(co.json.checkoutConfigurationId, /^ch_/);
  assert.match(co.json.purchaseUrl, /^https:\/\/whop\.com\//);
  assert.equal(co.json.priceCents, 2000);

  // Before payment: locked.
  let dl = await h.req("POST", `/v1/orders/${co.json.orderId}/download`, { user: buyer });
  assert.equal(dl.status, 409);
  assert.equal(dl.json.error.code, "download_locked");

  const { res } = await h.pay(co.json.orderId);
  assert.equal(res.status, 200, res.text);

  const order = await h.req("GET", `/v1/orders/${co.json.orderId}`, { user: buyer });
  assert.equal(order.status, 200);
  assert.equal(order.json.order.status, "paid");
  assert.equal(order.json.order.canDownload, true);

  dl = await h.req("POST", `/v1/orders/${co.json.orderId}/download`, { user: buyer });
  assert.equal(dl.status, 200, dl.text);
  assert.match(dl.json.url, /^https:\/\//);

  const sales = await h.req("GET", "/v1/sales", { user: seller });
  assert.equal(sales.status, 200, sales.text);
  assert.equal(sales.json.sales.length, 1);
  assert.equal(sales.json.sales[0].status, "paid");
  assert.equal(sales.json.sales[0].feeCents, 160);
  assert.equal(sales.json.sales[0].canRefund, true);

  // The fee was read back from listPayments and matched.
  const stored = await h.store.getOrder(co.json.orderId);
  assert.equal(stored.feeSeenCents, 160);
});
