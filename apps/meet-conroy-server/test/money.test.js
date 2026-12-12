import { test } from "node:test";
import assert from "node:assert/strict";
import {
  feeCents, assertPriceCents, centsToWhopAmount, parseWhopMoney, whopAmountToCents, sellerGetsBeforeWhopFeeCents,
  MIN_PRICE_CENTS, MAX_PRICE_CENTS, FEE_PERCENT, MoneyError,
} from "../src/money.js";
import { createHarness } from "./helpers/harness.js";

// Reference: 8% of p cents, rounded half up, in exact integer arithmetic (BigInt).
function referenceFee(p) {
  const n = BigInt(p) * 8n; // fee in hundredths of a cent
  const q = n / 100n;
  const r = n % 100n;
  return Number(r >= 50n ? q + 1n : q);
}

test("money.constants: 8% fee and US$9 minimum are fixed", () => {
  assert.equal(FEE_PERCENT, 8);
  assert.equal(MIN_PRICE_CENTS, 900);
  assert.equal(MAX_PRICE_CENTS, 1_000_000);
});

test("money.fee_table: the owner's examples", () => {
  assert.equal(feeCents(900), 72); // US$9.00 -> 72 cents
  assert.equal(feeCents(2000), 160); // US$20.00 -> US$1.60
  assert.equal(feeCents(1999), 160); // US$19.99 -> 159.92 -> US$1.60
  assert.equal(feeCents(999), 80); // 79.92 -> 80
  assert.equal(feeCents(4900), 392);
  assert.equal(feeCents(1_000_000), 80_000); // big price: US$10,000 -> US$800
  assert.equal(sellerGetsBeforeWhopFeeCents(2000), 1840);
  assert.equal(sellerGetsBeforeWhopFeeCents(900), 828);
});

test("money.rounding: half up at the cent, just below and just above the half", () => {
  // 906 * 8% = 72.48 -> 72 ; 907 * 8% = 72.56 -> 73
  assert.equal(feeCents(906), 72);
  assert.equal(feeCents(907), 73);
  // 1006 -> 80.48 -> 80 ; 1007 -> 80.56 -> 81
  assert.equal(feeCents(1006), 80);
  assert.equal(feeCents(1007), 81);
  // 1231 -> 98.48 -> 98 ; 1232 -> 98.56 -> 99
  assert.equal(feeCents(1231), 98);
  assert.equal(feeCents(1232), 99);
  // An exact half cent cannot happen with whole-cent prices: 8p is never 50 mod 100.
  for (let p = MIN_PRICE_CENTS; p < MIN_PRICE_CENTS + 1000; p++) assert.notEqual((p * 8) % 100, 50);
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
  assert.equal(r.json.product.feeCents, 72);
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
  assert.equal(call.body.variant.application_fee_amount, 1.6);
});
