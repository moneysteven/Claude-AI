import { test } from "node:test";
import assert from "node:assert/strict";
import {
  feeCents, assertPriceCents, centsToWhopAmount, parseWhopMoney, whopAmountToCents, sellerGetsBeforeWhopFeeCents,
  MIN_PRICE_CENTS, MAX_PRICE_CENTS, FEE_PERCENT, MoneyError,
} from "../src/money.js";
import { createHarness } from "./helpers/harness.js";
import { createMemoryStore } from "../adapters/store-memory.js";

// Reference: 3% of p cents, rounded half up, in exact integer arithmetic (BigInt).
function referenceFee(p) {
  const n = BigInt(p) * 3n; // fee in hundredths of a cent
  const q = n / 100n;
  const r = n % 100n;
  return Number(r >= 50n ? q + 1n : q);
}

test("money.constants: 3% fee (the owner, 17 December 2026; was 8%) and the US$9 minimum", () => {
  assert.equal(FEE_PERCENT, 3);
  assert.equal(MIN_PRICE_CENTS, 900);
  assert.equal(MAX_PRICE_CENTS, 1_000_000);
});

test("money.fee_table: the owner's examples", () => {
  assert.equal(feeCents(900), 27); // US$9.00 -> 27 cents
  assert.equal(feeCents(2000), 60); // US$20.00 -> 60 cents
  assert.equal(feeCents(1999), 60); // US$19.99 -> 59.97 -> 60 cents
  assert.equal(feeCents(999), 30); // 29.97 -> 30
  assert.equal(feeCents(4000), 120); // US$40.00 -> US$1.20
  assert.equal(feeCents(4900), 147);
  assert.equal(feeCents(1_000_000), 30_000); // big price: US$10,000 -> US$300
  assert.equal(sellerGetsBeforeWhopFeeCents(2000), 1940);
  assert.equal(sellerGetsBeforeWhopFeeCents(900), 873); // US$8.73 before Whop's processing fee
  assert.equal(sellerGetsBeforeWhopFeeCents(4000), 3880); // US$38.80 before Whop's processing fee
});

test("money.rounding: half up at the cent, just below and just above the half", () => {
  // 906 * 3% = 27.18 -> 27 ; 917 * 3% = 27.51 -> 28 ; 983 * 3% = 29.49 -> 29
  assert.equal(feeCents(906), 27);
  assert.equal(feeCents(917), 28);
  assert.equal(feeCents(983), 29);
  // 1017 -> 30.51 -> 31 ; 1083 -> 32.49 -> 32
  assert.equal(feeCents(1017), 31);
  assert.equal(feeCents(1083), 32);
  // An exact half cent happens at 3% (every price ending in 50 cents) and rounds up.
  assert.equal(feeCents(950), 29); // 28.5 -> 29
  assert.equal(feeCents(1050), 32); // 31.5 -> 32
  assert.equal(feeCents(9950), 299); // 298.5 -> 299
  for (let p = MIN_PRICE_CENTS; p < MIN_PRICE_CENTS + 1000; p++) {
    const half = (p * 3) % 100 === 50;
    assert.equal(half, p % 100 === 50, `half cent at ${p}`);
    if (half) assert.equal(feeCents(p), (p * 3 + 50) / 100, `half up at ${p}`);
  }
});

test("money.memory_store_check: the in-memory store refuses any fee but 3%, as the database's fee_is_3_percent does", async () => {
  const store = createMemoryStore({ clock: { now: () => Date.now() }, whopEnv: "sandbox" });
  const row = (priceCents, fee, id) => ({
    id, productId: "p1", sellerUserId: "s1", buyerUserId: "b1", priceCents, feeCents: fee, expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  });
  for (const [price, fee] of [[2000, 160], [2000, 59], [2000, 61], [950, 28], [900, 72], [900, 0]]) {
    await assert.rejects(store.createOrder(row(price, fee, `o-${price}-${fee}`)), /fee_is_3_percent/, `${fee} on ${price}`);
  }
  assert.equal((await store.createOrder(row(2000, 60, "o-ok"))).feeCents, 60);
  assert.equal((await store.createOrder(row(950, 29, "o-half"))).feeCents, 29);
});

test("money.fee_exhaustive: every price from US$9 to US$10,000 matches exact half-up rounding", () => {
  for (let p = MIN_PRICE_CENTS; p <= MAX_PRICE_CENTS; p++) {
    const f = feeCents(p);
    if (f !== referenceFee(p)) assert.fail(`fee mismatch at ${p}: ${f} vs ${referenceFee(p)}`);
    if (!(f > 0 && f < p)) assert.fail(`fee must be positive and below the price at ${p}`);
  }
});

test("money.refuses: non-integers, strings, negatives, NaN, Infinity, below US$9, above the cap", () => {
  const cases = [
    [899, "price_below_minimum"],
    [0, "price_below_minimum"],
    [-900, "price_below_minimum"],
    [-1, "price_below_minimum"],
    [1_000_001, "price_above_maximum"],
    [900.5, "not_integer_cents"],
    [19.99, "not_integer_cents"],
    ["900", "not_integer_cents"],
    ["2000", "not_integer_cents"],
    [NaN, "not_integer_cents"],
    [Infinity, "not_integer_cents"],
    [-Infinity, "not_integer_cents"],
    [null, "not_integer_cents"],
    [undefined, "not_integer_cents"],
    [{}, "not_integer_cents"],
    [[900], "not_integer_cents"],
    [9007199254740993, "not_integer_cents"],
    [900n, "not_integer_cents"],
  ];
  for (const [value, code] of cases) {
    assert.throws(() => feeCents(value), (e) => e instanceof MoneyError && e.code === code, `feeCents(${String(value)})`);
    assert.throws(() => assertPriceCents(value), (e) => e instanceof MoneyError && e.code === code);
  }
});

test("money.whop_boundary: cents -> dollars has at most two decimals and round-trips for every price", () => {
  assert.equal(centsToWhopAmount(2000), 20);
  assert.equal(centsToWhopAmount(160), 1.6);
  assert.equal(centsToWhopAmount(72), 0.72);
  assert.equal(centsToWhopAmount(60), 0.6); // the 3% fee on US$20
  assert.equal(centsToWhopAmount(27), 0.27); // the 3% fee on US$9
  assert.equal(centsToWhopAmount(7), 0.07);
  assert.equal(JSON.stringify(centsToWhopAmount(1999)), "19.99");
  for (let c = 0; c <= MAX_PRICE_CENTS; c++) {
    const v = centsToWhopAmount(c);
    const text = JSON.stringify(v);
    if (!/^\d+(\.\d{1,2})?$/.test(text)) assert.fail(`bad JSON for ${c}: ${text}`);
    if (Math.round(Number(text) * 100) !== c || whopAmountToCents(v) !== c) assert.fail(`round trip failed for ${c}`);
  }
  for (const bad of [-1, 1.5, NaN, Infinity, "100"]) assert.throws(() => centsToWhopAmount(bad), MoneyError);
});

test("money.parse_whop: Money objects (strings) and list-item numbers, USD only, exact cents only", () => {
  assert.equal(parseWhopMoney({ amount: "10.00", currency: "usd" }), 1000);
  assert.equal(parseWhopMoney({ amount: "19.99", currency: "usd", decimals: 2, display_decimals: 2 }), 1999);
  assert.equal(parseWhopMoney({ amount: "0.7", currency: "usd" }), 70);
  assert.equal(parseWhopMoney({ amount: "-1.60", currency: "usd" }), -160);
  assert.equal(parseWhopMoney(1.6, { currency: "usd" }), 160);
  assert.equal(parseWhopMoney(20), 2000);
  assert.equal(parseWhopMoney(null), null);
  assert.throws(() => parseWhopMoney({ amount: "10.00", currency: "eur" }), (e) => e.code === "bad_currency");
  assert.throws(() => parseWhopMoney(1.6, { currency: "gbp" }), (e) => e.code === "bad_currency");
  for (const bad of ["10.001", "1e3", "ten", "", " 10.00", "10.00 ", "0x10", "1,000.00"]) {
    assert.throws(() => parseWhopMoney({ amount: bad, currency: "usd" }), (e) => e.code === "bad_whop_amount", bad);
  }
  assert.throws(() => parseWhopMoney(1.234), (e) => e.code === "bad_whop_amount");
  assert.throws(() => parseWhopMoney(NaN), (e) => e.code === "bad_whop_amount");
  assert.throws(() => parseWhopMoney(true), (e) => e.code === "bad_whop_amount");
});

test("products.rejects_price_below_900 (422) and products.rejects_float_price (400) through the API", async (t) => {
  const h = createHarness(t);
  const seller = await h.seller("pia");
  const post = (priceCents) => h.req("POST", "/v1/products", { user: seller, body: { title: "Guide", priceCents }, idem: h.newIdem() });

  let r = await post(899);
  assert.equal(r.status, 422);
  assert.deepEqual([r.json.error.code, r.json.error.message], ["price_below_minimum", "The lowest price is US$9.00."]);
  r = await post(-100);
  assert.equal(r.status, 422);
  assert.equal(r.json.error.code, "price_below_minimum");
  r = await post(0);
  assert.equal(r.status, 422);
  r = await post(1_000_001);
  assert.equal(r.status, 422);
  assert.equal(r.json.error.code, "price_above_maximum");

  for (const bad of [900.5, "900", null, true, [900], { cents: 900 }]) {
    r = await post(bad);
    assert.equal(r.status, 400, `price ${JSON.stringify(bad)}`);
    assert.equal(r.json.error.code, "invalid_request");
    assert.deepEqual(r.json.error.fields, [{ field: "priceCents", rule: "integer_cents" }]);
  }
  // JSON has no NaN/Infinity, but 1e400 parses to Infinity.
  r = await h.req("POST", "/v1/products", { user: seller, rawBody: '{"title":"Guide","priceCents":1e400}', headers: { "content-type": "application/json" }, idem: h.newIdem() });
  assert.equal(r.status, 400);
  r = await h.req("POST", "/v1/products", { user: seller, rawBody: '{"title":"Guide","priceCents":NaN}', headers: { "content-type": "application/json" }, idem: h.newIdem() });
  assert.equal(r.status, 400);

  r = await post(900);
  assert.equal(r.status, 201);
  assert.equal(r.json.product.feeCents, 27);
  // Nothing below the minimum reached Whop.
  assert.equal(h.fake.callsTo("createProduct").length, 1);
});

test("checkouts.rejects_fee_field and every other client-chosen money field", async (t) => {
  const h = createHarness(t);
  const seller = await h.seller("fay");
  const product = await h.product(seller, { priceCents: 2000 });
  const buyer = h.user("ben");
  for (const extra of [{ feeCents: 0 }, { priceCents: 100 }, { total: 1 }, { accountId: "biz_Attacker0001" }, { purchaseUrl: "https://evil.example" }, { quantity: 2 }]) {
    const r = await h.req("POST", "/v1/checkouts", { user: buyer, body: { productId: product.id, ...extra }, idem: h.newIdem() });
    assert.equal(r.status, 400, JSON.stringify(extra));
    assert.equal(r.json.error.fields[0].rule, "unknown_field");
  }
  assert.equal(h.fake.callsTo("createCheckoutConfiguration").length, 0);
  // The price and fee Whop receives are the server's.
  const ok = await h.checkout(buyer, product.id);
  assert.equal(ok.status, 201);
  const [call] = h.fake.callsTo("createCheckoutConfiguration");
  assert.equal(call.body.variant.initial_price, 20);
  assert.equal(call.body.variant.application_fee_amount, 0.6);
});
