import { test } from "node:test";
import assert from "node:assert/strict";
import { createHarness, PLATFORM_ID, APP_ORIGIN } from "./helpers/harness.js";

test("onboarding.creates_subaccount_once: retries, double clicks and new keys never make a second Whop account", async (t) => {
  const h = createHarness(t);
  const u = h.user("ola");
  const key = h.newIdem();
  const first = await h.req("POST", "/v1/seller", { user: u, body: { consent: true, country: "JM", displayName: "Ola's Braids" }, idem: key });
  assert.equal(first.status, 201, first.text);
  assert.ok(["not_started", "in_progress", "needs_action", "verified", "rejected"].includes(first.json.seller.state));
  assert.deepEqual(Object.keys(first.json.seller).sort(), ["canAcceptPayments", "canWithdraw", "checkedAt", "requiredActions", "state"]);
  assert.ok(!first.text.includes("biz_"), "the Whop account id is never sent to the browser");

  // Same key, same body: the stored answer, no Whop call.
  const replay = await h.req("POST", "/v1/seller", { user: u, body: { consent: true, country: "JM", displayName: "Ola's Braids" }, idem: key });
  assert.equal(replay.status, 201);
  assert.equal(replay.headers.get("idempotent-replayed"), "true");
  // Same key, different body: refused.
  const mismatch = await h.req("POST", "/v1/seller", { user: u, body: { consent: true, country: "US" }, idem: key });
  assert.equal(mismatch.status, 422);
  assert.equal(mismatch.json.error.code, "idempotency_key_reused");
  // A new key: 200 with the existing account.
  const again = await h.req("POST", "/v1/seller", { user: u, body: { consent: true }, idem: h.newIdem() });
  assert.equal(again.status, 200);

  const creates = h.fake.callsTo("createAccount");
  assert.equal(creates.length, 1);
  const c = creates[0];
  assert.equal(c.headers["idempotency-key"], `mc:seller:v1:${u.id}`);
  assert.equal(c.body.email, "ola@example.test", "the email comes from our records, never the request");
  assert.equal(c.body.external_id, u.id);
  assert.equal(h.fake.state.accounts.size, 1);
  const [acct] = h.fake.state.accounts.values();
  assert.equal(acct.parent_account.id, PLATFORM_ID);

  const audit = h.store._audit().map((a) => a.action);
  assert.ok(audit.includes("seller.consent") && audit.includes("seller.created"));
});

test("onboarding.crash_between_whop_and_db: the retry reuses Whop's account through the same Idempotency-Key", async (t) => {
  const h = createHarness(t);
  const u = h.user("cru");
  // Whop is down for the whole first request (three attempts: one plus two retries).
  h.fake.failNext("createAccount", { status: 503 }, 3);
  const r1 = await h.req("POST", "/v1/seller", { user: u, body: { consent: true }, idem: h.newIdem() });
  assert.equal(r1.status, 503);
  assert.equal(r1.json.error.code, "upstream_unavailable");
  assert.ok(Number(r1.headers.get("retry-after")) >= 5);
  const r2 = await h.req("POST", "/v1/seller", { user: u, body: { consent: true }, idem: h.newIdem() });
  assert.equal(r2.status, 201, r2.text);
  const keys = new Set(h.fake.callsTo("createAccount").map((c) => c.headers["idempotency-key"]));
  assert.deepEqual([...keys], [`mc:seller:v1:${u.id}`]);
  assert.equal(h.fake.state.accounts.size, 1);
});

test("onboarding.refuses: unconfirmed email, missing consent, client-chosen account or email fields, seller conflict", async (t) => {
  const h = createHarness(t, { limits: { sellerCreate: [100, 3600] } });
  const unconfirmed = h.user("unc", { emailConfirmed: false });
  let r = await h.req("POST", "/v1/seller", { user: unconfirmed, body: { consent: true }, idem: h.newIdem() });
  assert.equal(r.status, 403);
  assert.equal(r.json.error.code, "email_not_confirmed");

  const u = h.user("ref");
  for (const body of [{}, { consent: false }, { consent: "true" }, { consent: true, email: "attacker@evil.test" }, { consent: true, accountId: "biz_Attacker00001" }, { consent: true, externalId: "x" }, { consent: true, country: "Jamaica" }, { consent: true, displayName: "x".repeat(81) }]) {
    r = await h.req("POST", "/v1/seller", { user: u, body, idem: h.newIdem() });
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.equal(r.json.error.code, "invalid_request");
  }
  r = await h.req("POST", "/v1/seller", { user: u, body: { consent: true } });
  assert.equal(r.status, 400);
  assert.equal(r.json.error.code, "idempotency_key_required");
  assert.equal(h.fake.callsTo("createAccount").length, 0);

  // Whop says the email is already used by another subaccount -> 409 seller_conflict, remembered.
  const dup = h.user("dup");
  h.fake.failNext("createAccount", { status: 409, json: { error: { type: "conflict", message: "email taken: dup@example.test" } } });
  r = await h.req("POST", "/v1/seller", { user: dup, body: { consent: true }, idem: h.newIdem() });
  assert.equal(r.status, 409);
  assert.equal(r.json.error.code, "seller_conflict");
  assert.ok(!r.text.includes("dup@example.test"), "upstream text never reaches the client");
  r = await h.req("POST", "/v1/seller", { user: dup, body: { consent: true }, idem: h.newIdem() });
  assert.equal(r.json.error.code, "seller_conflict");
  assert.equal(h.fake.callsTo("createAccount").length, 1);
});

test("onboarding.parent_must_be_the_platform: a subaccount under any other parent is refused", async (t) => {
  const h = createHarness(t);
  const u = h.user("par");
  h.fake.hook("createAccount", (req) => ({ status: 201, json: { id: "biz_Elsewhere00001", title: "x", parent_account: { id: "biz_SomeoneElse001" }, status: "active" } }));
  const r = await h.req("POST", "/v1/seller", { user: u, body: { consent: true }, idem: h.newIdem() });
  assert.equal(r.status, 502);
  assert.equal(r.json.error.code, "upstream_rejected");
  assert.equal((await h.store.getSeller(u.id))?.whopAccountId ?? null, null);
  assert.ok(h.logs.some((l) => l.includes("whop.subaccount_parent_mismatch")));
});

test("onboarding.links_are_fresh: every call makes a new Whop link with our own return URLs; nothing is stored", async (t) => {
  const h = createHarness(t);
  const s = await h.seller("lin");
  const a = await h.req("POST", "/v1/seller/onboarding-link", { user: s });
  const b = await h.req("POST", "/v1/seller/onboarding-link", { user: s });
  const p = await h.req("POST", "/v1/seller/payouts-link", { user: s });
  for (const r of [a, b, p]) {
    assert.equal(r.status, 200, r.text);
    assert.match(r.json.url, /^https:\/\/whop\.com\//);
    assert.ok(Date.parse(r.json.expiresAt) > h.clock.now());
  }
  assert.notEqual(a.json.url, b.json.url);
  const calls = h.fake.callsTo("createAccountLink");
  assert.equal(calls.length, 3);
  assert.equal(new Set(calls.map((c) => c.headers["idempotency-key"])).size, 3, "a fresh key each time");
  assert.deepEqual(calls.map((c) => c.body.use_case), ["account_onboarding", "account_onboarding", "payouts_portal"]);
  for (const c of calls) {
    assert.equal(c.body.account_id, s.bizId);
    assert.ok(c.body.return_url.startsWith(`${APP_ORIGIN}/whop/`));
    assert.ok(c.body.refresh_url.startsWith(`${APP_ORIGIN}/whop/`));
  }
  // The client cannot choose where Whop sends people back, or whose link it is.
  for (const body of [{ returnUrl: "https://evil.example" }, { accountId: "biz_Attacker00001" }, { useCase: "payouts_portal" }]) {
    const r = await h.req("POST", "/v1/seller/onboarding-link", { user: s, body });
    assert.equal(r.status, 400);
  }
  // A link that does not point at Whop is never passed on.
  h.fake.hook("createAccountLink", () => ({ status: 200, json: { url: "https://evil.example/phish", expires_at: new Date(h.clock.now() + 60000).toISOString() } }));
  const bad = await h.req("POST", "/v1/seller/onboarding-link", { user: s });
  assert.equal(bad.status, 502);
  assert.ok(!bad.text.includes("evil.example"));
  // Not a seller yet -> 409
  const nobody = h.user("nob");
  const r = await h.req("POST", "/v1/seller/payouts-link", { user: nobody });
  assert.equal(r.status, 409);
  assert.equal(r.json.error.code, "seller_not_ready");
});

test("onboarding.status_is_read_live_from_whop: verification and capabilities come from retrieveAccount", async (t) => {
  const h = createHarness(t);
  const s = await h.seller("sta");
  h.fake.setAccount(s.bizId, {
    verification: { individual: "approved", business: null },
    capabilities: { accept_card_payments: "active", standard_payout: "pending" },
    required_actions: [{ action: "tax_information", status: "required", title: "Tax info", description: "Add tax info", cta: { url: "https://whop.com/x" } }],
  });
  const r = await h.req("GET", "/v1/seller", { user: s });
  assert.equal(r.status, 200);
  assert.equal(r.json.seller.state, "verified");
  assert.equal(r.json.seller.canAcceptPayments, true);
  assert.equal(r.json.seller.canWithdraw, false);
  assert.equal(r.json.seller.requiredActions.length, 1);
  assert.ok(!r.text.includes("whop.com/x"), "Whop CTA links are not passed through");
  const none = await h.req("GET", "/v1/seller", { user: h.user("new") });
  assert.equal(none.json.seller.state, "not_set_up");
});
