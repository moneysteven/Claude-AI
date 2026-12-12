import { test } from "node:test";
import assert from "node:assert/strict";
import { createHarness, TEST_CRON_SECRET } from "./helpers/harness.js";

const tick = (h) => h.req("POST", "/v1/internal/tick", { origin: null, headers: { authorization: `Bearer ${TEST_CRON_SECRET}` } });

test("audit.append_only_hash_chain: every money and permission action is recorded; an edit breaks the chain", async (t) => {
  const h = createHarness(t);
  const seller = await h.seller("aud");
  const product = await h.product(seller);
  const buyer = h.user("aub");
  const co = await h.checkout(buyer, product.id);
  await h.pay(co.json.orderId);
  await h.req("POST", `/v1/sales/${co.json.orderId}/refund`, { user: seller, body: {}, idem: h.newIdem() });
  await h.req("PATCH", `/v1/products/${product.id}`, { user: seller, body: { priceCents: 2500 } });
  await h.req("POST", "/v1/seller/payouts-link", { user: seller });

  const actions = h.store._audit().map((a) => a.action);
  for (const a of ["seller.consent", "seller.created", "product.created", "checkout.created", "order.paid", "entitlement.granted", "order.fee_checked", "refund.requested", "product.price_changed", "seller.link_issued"]) {
    assert.ok(actions.includes(a), `audit has ${a}`);
  }
  for (const row of h.store._audit()) {
    assert.match(row.rowHash, /^[0-9a-f]{64}$/);
    assert.ok(!JSON.stringify(row).includes("@example.test"), "no emails in the audit log");
  }
  assert.deepEqual(await h.store.verifyAuditChain(), { ok: true, brokenAt: null, rows: actions.length });
  const rows = h.store._audit();
  h.store._tamperAudit(3, { feeCents: 0 });
  const after = await h.store.verifyAuditChain();
  assert.equal(after.ok, false);
  assert.equal(after.brokenAt, rows[3].id);
});

test("idempotency.keys_are_per_user: another user replaying my key gets their own result, never mine", async (t) => {
  const h = createHarness(t);
  const a = await h.seller("ida");
  const b = await h.seller("idb");
  const key = h.newIdem();
  const ra = await h.req("POST", "/v1/products", { user: a, body: { title: "A", priceCents: 900 }, idem: key });
  const rb = await h.req("POST", "/v1/products", { user: b, body: { title: "A", priceCents: 900 }, idem: key });
  assert.equal(ra.status, 201);
  assert.equal(rb.status, 201);
  assert.notEqual(ra.json.product.id, rb.json.product.id);
  assert.equal(rb.headers.get("idempotent-replayed"), null);
  assert.equal((await h.store.getProduct(rb.json.product.id)).sellerUserId, b.id);
});

test("idempotency.in_progress: a second request with the same key while the first runs gets 409", async (t) => {
  const h = createHarness(t);
  const s = await h.seller("inp");
  const product = await h.product(s);
  const buyer = h.user("inb");
  let release;
  const gate = new Promise((r) => (release = r));
  const original = h.store.createOrder.bind(h.store);
  h.store.createOrder = async (row) => {
    await gate;
    return original(row);
  };
  const key = h.newIdem();
  const first = h.checkout(buyer, product.id, key);
  await new Promise((r) => setImmediate(r));
  const second = await h.checkout(buyer, product.id, key);
  assert.equal(second.status, 409);
  assert.equal(second.json.error.code, "request_in_progress");
  release();
  assert.equal((await first).status, 201);
});

test("tick.expires_old_orders and never unlocks: a payment Whop never told us about is alerted, not granted", async (t) => {
  const h = createHarness(t);
  const s = await h.seller("tik");
  const product = await h.product(s);
  const buyer = h.user("tib");
  const stale = await h.checkout(buyer, product.id);
  // Buyer pays, but the webhook never arrives.
  h.fake.createPayment((await h.store.getOrder(stale.json.orderId)).whopCheckoutId);
  h.clock.advance(20 * 60 * 1000);
  let r = await tick(h);
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.reconciled, 1);
  assert.equal(await h.store.getEntitlement(buyer.id, stale.json.orderId), null, "the scheduled job never unlocks");
  assert.equal((await h.store.getOrder(stale.json.orderId)).status, "waiting");
  assert.ok(h.logs.some((l) => l.includes('"tick.paid_without_webhook"') && l.includes('"alert":true')));

  // An unpaid order past 24 hours is expired and its Whop link deleted.
  const buyer2 = h.user("tic");
  const open = await h.checkout(buyer2, product.id);
  h.clock.advance(25 * 3600 * 1000);
  r = await tick(h);
  assert.equal(r.json.expired >= 1, true);
  assert.equal((await h.store.getOrder(open.json.orderId)).status, "expired");
  assert.ok(h.fake.callsTo("deleteCheckoutConfiguration").some((c) => c.path.endsWith(open.json.checkoutConfigurationId)));
});

test("products.files: uploads go to a private, server-named key; content type and size are checked; confirm needs the file", async (t) => {
  const h = createHarness(t);
  const s = await h.seller("fil");
  const created = await h.req("POST", "/v1/products", { user: s, body: { title: "Zine", priceCents: 1500 }, idem: h.newIdem() });
  const pid = created.json.product.id;
  assert.equal(created.json.product.hasFile, false);
  for (const body of [{ contentType: "text/html", sizeBytes: 10 }, { contentType: "application/x-msdownload", sizeBytes: 10 }, { contentType: "application/pdf", sizeBytes: 0 }, { contentType: "application/pdf", sizeBytes: 209_715_201 }, { contentType: "application/pdf", sizeBytes: 10, path: "../../other" }]) {
    const r = await h.req("POST", `/v1/products/${pid}/file-upload-url`, { user: s, body });
    assert.equal(r.status, 400, JSON.stringify(body));
  }
  let r = await h.req("POST", `/v1/products/${pid}/file-confirm`, { user: s });
  assert.equal(r.json.error.code, "product_not_ready");
  const up = await h.req("POST", `/v1/products/${pid}/file-upload-url`, { user: s, body: { contentType: "application/pdf", sizeBytes: 5000 } });
  assert.equal(up.status, 200);
  assert.ok(up.json.uploadUrl.includes(`${s.id}/${pid}/`), "the key is made by the server under the seller's own folder");
  r = await h.req("POST", `/v1/products/${pid}/file-confirm`, { user: s });
  assert.equal(r.json.error.code, "product_not_ready", "nothing uploaded yet");
  h.files.putFromUploadUrl(up.json.uploadUrl, 5000);
  r = await h.req("POST", `/v1/products/${pid}/file-confirm`, { user: s });
  assert.equal(r.status, 200);
  assert.equal(r.json.product.hasFile, true);
  const dl = await h.req("POST", `/v1/products/${pid}/file-download`, { user: s });
  assert.equal(dl.status, 200);
  assert.ok(Date.parse(dl.json.expiresAt) - h.clock.now() <= 60_000, "download links live 60 seconds");
});

test("products.validation: titles, descriptions and prices are checked; the word limits hold", async (t) => {
  const h = createHarness(t);
  const s = await h.seller("val");
  const bad = [
    { title: "", priceCents: 900 },
    { title: "x".repeat(81), priceCents: 900 },
    { title: "ok", description: "y".repeat(1501), priceCents: 900 },
    { title: "line\nbreak", priceCents: 900 },
    { title: "tab\there", priceCents: 900 },
    { title: 42, priceCents: 900 },
    { priceCents: 900 },
    { title: "ok" },
    { title: "ok", priceCents: 900, status: "active" },
    { title: "ok", priceCents: 900, trialDays: 7 },
  ];
  for (const body of bad) {
    const r = await h.req("POST", "/v1/products", { user: s, body, idem: h.newIdem() });
    assert.equal(r.status, 400, JSON.stringify(body));
  }
  const ok = await h.req("POST", "/v1/products", { user: s, body: { title: "  Café  ", description: "two\r\nlines", priceCents: 900 }, idem: h.newIdem() });
  assert.equal(ok.status, 201, ok.text);
  assert.equal(ok.json.product.description, "two\nlines");
  const r = await h.req("PATCH", `/v1/products/${ok.json.product.id}`, { user: s, body: {} });
  assert.equal(r.status, 400, "an update must change something");
  // Not a seller yet
  const nobody = h.user("nob");
  const nr = await h.req("POST", "/v1/products", { user: nobody, body: { title: "x", priceCents: 900 }, idem: h.newIdem() });
  assert.equal(nr.json.error.code, "seller_not_ready");
});
