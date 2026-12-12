// The owner's bar: "Hide all API etc." The Whop key, webhook secrets, session tokens, the cron secret
// and buyers' emails never appear in a response, an error or a log line.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHarness, TEST_API_KEY, TEST_WEBHOOK_SECRET, TEST_JWT_SECRET, TEST_CRON_SECRET } from "./helpers/harness.js";
import { createRedactor, createLogger } from "../src/log.js";
import { loadConfig, ConfigError } from "../src/config.js";
import { testEnv } from "./helpers/harness.js";

function secretsOf(h, users) {
  return [TEST_API_KEY, TEST_WEBHOOK_SECRET, TEST_JWT_SECRET, TEST_CRON_SECRET, h.config.ipHashKey, ...users.map((u) => u.token), ...users.map((u) => `${u.name}@example.test`)];
}

function assertClean(texts, secrets, label) {
  for (const text of texts) {
    for (const s of secrets) {
      if (text.includes(s)) assert.fail(`${label}: a secret leaked: ...${text.slice(Math.max(0, text.indexOf(s) - 40), text.indexOf(s) + 10).replace(s, "<SECRET>")}...`);
    }
    assert.ok(!/\bat [\w.<>]+ \(.*:\d+:\d+\)/.test(text) || label === "logs", `${label}: stack trace in ${text.slice(0, 120)}`);
  }
}

test("secrets.never_in_logs_or_responses: a full run (setup, sale, refund, errors, bad tokens, bad webhooks)", async (t) => {
  const h = createHarness(t);
  const seller = await h.seller("sasha");
  const product = await h.product(seller);
  const buyer = h.user("bree");
  const co = await h.checkout(buyer, product.id);
  const { payment } = await h.pay(co.json.orderId);
  await h.req("POST", `/v1/orders/${co.json.orderId}/download`, { user: buyer });
  await h.req("POST", `/v1/sales/${co.json.orderId}/refund`, { user: seller, body: {}, idem: h.newIdem() });
  await h.webhook("refund.updated", { id: "rfnd_1", status: "succeeded", payment: { id: payment.id } });
  // Failure paths that tend to leak: Whop echoing the key, auth failures, bad webhooks, 500s.
  h.fake.failNext("createAccountLink", { status: 400, json: { error: { type: "invalid_request", message: `Invalid key Bearer ${TEST_API_KEY} for ${TEST_API_KEY} (sasha@example.test)` } } });
  const echoed = await h.req("POST", "/v1/seller/onboarding-link", { user: seller });
  assert.equal(echoed.status, 502);
  h.fake.failNext("retrieveAccount", { status: 401, json: { error: { type: "unauthorized", message: `API key ${TEST_API_KEY} is missing company:balance:read` } } });
  const denied = await h.req("GET", "/v1/seller", { user: seller });
  assert.equal(denied.status, 503);
  await h.req("GET", "/v1/seller", { token: seller.token.slice(0, -4) + "AAAA" });
  await h.req("GET", "/v1/seller", { token: `${seller.token}.extra` });
  await h.webhook("payment.succeeded", { id: payment.id }, { secret: "ws_wrong_wrong_wrong_wrong_1234" });
  await h.req("POST", "/v1/internal/tick", { origin: null, headers: { authorization: `Bearer ${TEST_CRON_SECRET}` } });
  h.store.getProductForSeller = async () => {
    throw new Error(`boom ${TEST_API_KEY} ${TEST_WEBHOOK_SECRET} ${seller.token}`);
  };
  const crash = await h.req("PATCH", `/v1/products/${product.id}`, { user: seller, body: { title: "New" } });
  assert.equal(crash.status, 500);

  const secrets = secretsOf(h, [seller, buyer]);
  assertClean(h.responses.map((r) => r.text + JSON.stringify([...r.headers])), secrets, "responses");
  assertClean(h.logs, secrets, "logs");
  assert.ok(h.logs.length > 15, `logs were captured (${h.logs.length})`);
  // The alerts the owner needs are there, without the secret.
  const perm = h.logs.find((l) => l.includes('"whop.permission_denied"'));
  assert.ok(perm && perm.includes("company:balance:read"));
  assert.ok(h.logs.some((l) => l.includes('"whop.rejected"') && l.includes("[REDACTED]")));
  // Nothing upstream reaches the client.
  assert.ok(!echoed.text.includes("Invalid key"));
});

test("secrets.redactor: exact values, bearer tokens, key shapes, JWTs and emails; long text truncated", () => {
  const r = createRedactor([TEST_API_KEY, "short"]);
  const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJlc2lnbmF0dXJl";
  // Key-shaped fakes are assembled at run time so no key-shaped string sits in the repo (see repo.test.js).
  const [apik, whsec, sbsec, ws] = ["apik_", "whsec_", "sb_secret_", "ws_"].map((p) => p + "abcdefghijklmnop".slice(0, p === "sb_secret_" ? 10 : 16));
  const out = r(`key=${TEST_API_KEY} auth=Bearer abc.def.ghi ${jwt} mail=a.b+c@d.example ${apik} ${whsec} ${sbsec} ${ws} short`);
  for (const leak of [TEST_API_KEY, "abc.def.ghi", jwt, "a.b+c@d.example", apik, whsec, sbsec, ws]) {
    assert.ok(!out.includes(leak), leak);
  }
  assert.ok(out.includes("short"), "values under 6 characters are not treated as secrets");
  assert.ok(r("x".repeat(5000)).length <= 2100);
});

test("secrets.logger: sensitive field names are dropped whatever their value; errors keep a redacted stack", () => {
  const lines = [];
  const log = createLogger({ level: "debug", secrets: [TEST_API_KEY], sink: (l) => lines.push(l), clock: { now: () => 0 } });
  log.info("x", { authorization: "anything", apiKey: "anything", password: "p", token: "t", secret: "s", cookie: "c", nested: { whopApiKey: "z", ok: "fine" } });
  const e = new Error(`failed with ${TEST_API_KEY}`);
  log.error("y", { err: e });
  const all = lines.join("\n");
  for (const leak of ["anything", '"p"', '"t"', '"s"', '"c"', '"z"', TEST_API_KEY]) assert.ok(!all.includes(leak), leak);
  assert.ok(all.includes("fine"));
  assert.ok(all.includes("[REDACTED]"));
});

test("secrets.config_errors_name_variables_never_values", () => {
  try {
    loadConfig(testEnv({ WHOP_API_KEY: "has spaces in it which is invalid", WHOP_WEBHOOK_SECRET: "short", APP_ORIGIN: "http://app.example" }));
    assert.fail("should throw");
  } catch (err) {
    assert.ok(err instanceof ConfigError);
    assert.ok(err.message.includes("WHOP_API_KEY") && err.message.includes("APP_ORIGIN") && err.message.includes("WHOP_WEBHOOK_SECRET"));
    assert.ok(!err.message.includes("has spaces") && !err.message.includes("http://app.example"));
  }
  // The setup key must never be on the server.
  assert.throws(() => loadConfig(testEnv({ WHOP_SETUP_API_KEY: "anything_at_all_123" })), ConfigError);
  // The memory store is refused in production.
  assert.throws(() => loadConfig(testEnv({ WHOP_ENV: "production" })), ConfigError);
});
