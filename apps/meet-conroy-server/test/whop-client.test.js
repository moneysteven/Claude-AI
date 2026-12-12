import { test } from "node:test";
import assert from "node:assert/strict";
import { createWhopTransport, createWhopClient, WhopError, API_VERSION_DATE, isWhopUrl, OPERATION_SCOPES } from "../src/whop/client.js";
import { SPEC } from "./helpers/fake-whop.js";
import { TEST_API_KEY } from "./helpers/harness.js";

function recorder(responses) {
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({ url, init });
    const next = responses.shift();
    if (next instanceof Error) throw next;
    if (typeof next === "function") return next(url, init);
    return new Response(next.body === undefined ? "{}" : JSON.stringify(next.body), { status: next.status || 200, headers: next.headers || { "content-type": "application/json" } });
  };
  return { calls, fetchFn };
}

const transport = (fetchFn, extra = {}) => createWhopTransport({ env: "sandbox", apiKey: TEST_API_KEY, fetchFn, sleep: async () => {}, random: () => 0, now: () => 0, ...extra });

test("whop.client.pinned: the API version is the pinned spec's; the hosts are Whop's only", () => {
  assert.equal(API_VERSION_DATE, SPEC.apiVersionDate);
  assert.equal(API_VERSION_DATE, "2026-12-09-3");
  assert.throws(() => createWhopTransport({ env: "staging", apiKey: TEST_API_KEY }), /WHOP_ENV/);
  assert.throws(() => createWhopTransport({ env: "production", apiKey: "" }), /WHOP_API_KEY/);
  assert.equal(transport(async () => {}).baseUrl, "https://sandbox-api.whop.com/api/v1");
  assert.equal(createWhopTransport({ env: "production", apiKey: TEST_API_KEY }).baseUrl, "https://api.whop.com/api/v1");
  for (const ok of ["https://whop.com/checkout/x", "https://sandbox.whop.com/x"]) assert.ok(isWhopUrl(ok), ok);
  for (const bad of ["http://whop.com/x", "https://whop.com.evil.example/x", "https://evilwhop.com/x", "https://user:pw@whop.com/x", "javascript:alert(1)", "//whop.com/x", 42, null]) {
    assert.ok(!isWhopUrl(bad), String(bad));
  }
});

test("whop.client.writes_need_idempotency_keys; reads never carry one; paths cannot escape /api/v1", async () => {
  const { calls, fetchFn } = recorder([{ body: { id: "biz_abcd1234" } }, { body: {} }]);
  const t = transport(fetchFn);
  await assert.rejects(t.request({ operationId: "createAccount", method: "POST", path: "/accounts", body: {} }), /Idempotency-Key/);
  await assert.rejects(t.request({ operationId: "createAccount", method: "POST", path: "/accounts", body: {}, idempotencyKey: "short" }), /Idempotency-Key/);
  assert.equal(calls.length, 0);
  await t.request({ operationId: "retrieveAccount", method: "GET", path: "/accounts/biz_abcd1234" });
  assert.equal(calls[0].init.headers["Idempotency-Key"], undefined);
  assert.equal(calls[0].init.headers.Authorization, `Bearer ${TEST_API_KEY}`);
  assert.equal(calls[0].init.headers["Api-Version-Date"], "2026-12-09-3");
  assert.equal(calls[0].init.redirect, "manual");
  await assert.rejects(t.request({ operationId: "x", method: "GET", path: "/../../evil" }), /whop path/);
  const client = createWhopClient(t);
  // Local ids are checked before any request: no path injection.
  await assert.rejects(async () => client.retrieveAccount("biz_../../admin"), WhopError);
  await assert.rejects(async () => client.retrievePayment("pay_1?x=1"), WhopError);
  await assert.rejects(async () => client.refundPayment("pay_abcd1234/../../x", {}, { idempotencyKey: "mc:refund:v1:x" }), WhopError);
});

test("whop.client.retries: network errors, 408, 429 and 5xx up to twice; 4xx never; webhook path never", async () => {
  let rec = recorder([new TypeError("reset"), { status: 503 }, { body: { ok: 1 } }]);
  assert.deepEqual(await transport(rec.fetchFn).request({ operationId: "retrievePayment", method: "GET", path: "/payments/pay_abcd1234" }), { ok: 1 });
  assert.equal(rec.calls.length, 3);

  rec = recorder([{ status: 500 }, { status: 502 }, { status: 504 }, { body: {} }]);
  await assert.rejects(transport(rec.fetchFn).request({ operationId: "retrievePayment", method: "GET", path: "/payments/pay_abcd1234" }), (e) => e instanceof WhopError && e.status === 504);
  assert.equal(rec.calls.length, 3);

  for (const status of [400, 401, 403, 404, 409, 422]) {
    rec = recorder([{ status, body: { error: { type: "x", message: "nope" } } }]);
    await assert.rejects(transport(rec.fetchFn).request({ operationId: "createProduct", method: "POST", path: "/products", body: {}, idempotencyKey: "mc:product:v1:abcdef" }), (e) => e.status === status && e.upstreamMessage === "nope");
    assert.equal(rec.calls.length, 1, `no retry on ${status}`);
  }

  rec = recorder([{ status: 503 }, { body: {} }]);
  await assert.rejects(transport(rec.fetchFn).request({ operationId: "retrievePayment", method: "GET", path: "/payments/pay_abcd1234", path_kind: "webhook" }));
  assert.equal(rec.calls.length, 1, "the webhook path gives up at once so Whop retries");

  // A retried write sends the SAME Idempotency-Key every time.
  rec = recorder([{ status: 502 }, { status: 429, headers: { "retry-after": "1" } }, { body: { id: "x" } }]);
  await transport(rec.fetchFn).request({ operationId: "refundPayment", method: "POST", path: "/payments/pay_abcd1234/refund", body: {}, idempotencyKey: "mc:refund:v1:k1" });
  assert.deepEqual(rec.calls.map((c) => c.init.headers["Idempotency-Key"]), ["mc:refund:v1:k1", "mc:refund:v1:k1", "mc:refund:v1:k1"]);

  // Retry-After beyond 5 s is not waited out inside a request.
  rec = recorder([{ status: 429, headers: { "retry-after": "120" } }]);
  await assert.rejects(transport(rec.fetchFn).request({ operationId: "retrievePayment", method: "GET", path: "/payments/pay_abcd1234" }), (e) => e.type === "rate_limited" && e.retryAfter === 120);

  // Timeouts surface as network errors.
  rec = recorder([new DOMException("t", "TimeoutError"), new DOMException("t", "TimeoutError"), new DOMException("t", "TimeoutError")]);
  await assert.rejects(transport(rec.fetchFn).request({ operationId: "retrievePayment", method: "GET", path: "/payments/pay_abcd1234" }), (e) => e.network && e.type === "timeout");
});

test("whop.client.responses: redirects are errors; oversized and non-JSON bodies are refused", async () => {
  let rec = recorder([{ status: 302, headers: { location: "https://evil.example/" } }]);
  await assert.rejects(transport(rec.fetchFn).request({ operationId: "retrievePayment", method: "GET", path: "/payments/pay_abcd1234" }), (e) => e.status === 302);
  assert.equal(rec.calls.length, 1);
  rec = recorder([() => new Response("x".repeat(1024 * 1024 + 10), { status: 200 })]);
  await assert.rejects(transport(rec.fetchFn).request({ operationId: "retrievePayment", method: "GET", path: "/payments/pay_abcd1234" }), (e) => e.type === "unreadable_response");
  rec = recorder([() => new Response("<html>", { status: 200 })]);
  await assert.rejects(transport(rec.fetchFn).request({ operationId: "retrievePayment", method: "GET", path: "/payments/pay_abcd1234" }), (e) => e.type === "invalid_json");
});

test("whop.client.scopes: every runtime operation is in the pinned spec with the scope the README lists", () => {
  const runtime = ["createAccount", "retrieveAccount", "listAccounts", "createAccountLink", "createProduct", "updateProduct", "createCheckoutConfiguration", "deleteCheckoutConfiguration", "retrievePayment", "listPayments", "refundPayment"];
  assert.deepEqual(Object.keys(OPERATION_SCOPES).sort(), [...runtime].sort());
  // In the spec, scopes are alternatives: [[a], [b, c]] means "a" OR "b and c". [[]] means none needed.
  for (const op of runtime) {
    const alternatives = SPEC.operations[op].scopes;
    assert.ok(Array.isArray(alternatives) && alternatives.length > 0, `${op} lists its scopes in the pinned spec`);
    const none = alternatives.some((set) => set.length === 0);
    if (none) assert.equal(OPERATION_SCOPES[op], "(API key only)", op);
    else assert.ok(alternatives.some((set) => set.length === 1 && set[0] === OPERATION_SCOPES[op]), `${op}: ${OPERATION_SCOPES[op]} vs ${JSON.stringify(alternatives)}`);
  }
  // The exact runtime permission list the owner ticks (README and docs/DESIGN.md section 13).
  const RUNTIME_PERMISSIONS = ["company:create_child", "company:balance:read", "access_pass:create", "access_pass:update", "checkout_configuration:create", "checkout_configuration:delete", "payment:basic:read", "payment:manage"];
  const used = new Set(Object.values(OPERATION_SCOPES).filter((s) => s !== "(API key only)"));
  assert.deepEqual([...used].sort(), [...RUNTIME_PERMISSIONS].sort(), "the key needs exactly these and nothing more");
});
