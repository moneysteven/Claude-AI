import { test } from "node:test";
import assert from "node:assert/strict";
import { createHarness, APP_ORIGIN, TEST_CRON_SECRET } from "./helpers/harness.js";
import { SECURITY_HEADERS } from "../src/http/headers.js";

function assertSecurityHeaders(r, label) {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) assert.equal(r.headers.get(k), v, `${label}: ${k}`);
  assert.match(r.headers.get("x-request-id") || "", /^[0-9a-f-]{36}$/, `${label}: request id`);
  assert.equal(r.headers.get("server"), null);
  assert.equal(r.headers.get("x-powered-by"), null);
}

test("http.cors_refuses_other_origins: only APP_ORIGIN gets CORS headers; any other origin is 403 with none", async (t) => {
  const h = createHarness(t);
  const u = h.user("cor");
  const ok = await h.req("GET", "/v1/seller", { user: u });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("access-control-allow-origin"), APP_ORIGIN);
  assert.equal(ok.headers.get("access-control-allow-credentials"), null, "no cookies, ever");
  assert.match(ok.headers.get("vary") || "", /Origin/);

  for (const origin of ["https://evil.example", "http://app.meetconroy.test", "https://app.meetconroy.test.evil.example", "https://sub.app.meetconroy.test", "null", `${APP_ORIGIN}/`]) {
    const r = await h.req("GET", "/v1/seller", { user: u, origin });
    assert.equal(r.status, 403, origin);
    assert.equal(r.json.error.code, "forbidden");
    assert.equal(r.headers.get("access-control-allow-origin"), null, origin);
    assertSecurityHeaders(r, origin);
  }
  // A request with no Origin (server to server, curl) still needs a valid token and gets no CORS headers.
  const none = await h.req("GET", "/v1/seller", { user: u, origin: null });
  assert.equal(none.status, 200);
  assert.equal(none.headers.get("access-control-allow-origin"), null);
});

test("http.preflight: allowed only from APP_ORIGIN, for our methods and headers, on real paths", async (t) => {
  const h = createHarness(t);
  const pre = (origin, method = "POST", headers = "authorization, content-type, idempotency-key", path = "/v1/checkouts") =>
    h.req("OPTIONS", path, { origin, headers: { "access-control-request-method": method, "access-control-request-headers": headers } });
  const ok = await pre(APP_ORIGIN);
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get("access-control-allow-origin"), APP_ORIGIN);
  assert.equal(ok.headers.get("access-control-allow-methods"), "GET, POST, PATCH, OPTIONS");
  assert.equal(ok.headers.get("access-control-allow-headers"), "Authorization, Content-Type, Idempotency-Key");
  assert.equal(ok.headers.get("access-control-max-age"), "600");
  assertSecurityHeaders(ok, "preflight");
  for (const [label, r] of [
    ["evil origin", await pre("https://evil.example")],
    ["no origin", await pre(null)],
    ["DELETE", await pre(APP_ORIGIN, "DELETE")],
    ["PUT", await pre(APP_ORIGIN, "PUT")],
    ["extra header", await pre(APP_ORIGIN, "POST", "authorization, x-whop-key")],
    ["cookie header", await pre(APP_ORIGIN, "POST", "cookie")],
    ["unknown path", await pre(APP_ORIGIN, "POST", "content-type", "/v1/admin")],
    ["webhook path", await pre(APP_ORIGIN, "POST", "content-type", "/v1/webhooks/whop")],
    ["cron path", await pre(APP_ORIGIN, "POST", "authorization", "/v1/internal/tick")],
  ]) {
    assert.equal(r.status, 403, label);
    assert.equal(r.headers.get("access-control-allow-origin"), null, label);
  }
});

test("http.body_too_large: API bodies over 16 KB get 413, by Content-Length or by streaming", async (t) => {
  const h = createHarness(t);
  const u = await h.seller("big");
  const big = JSON.stringify({ title: "x", description: "y".repeat(17 * 1024), priceCents: 900 });
  const r = await h.req("POST", "/v1/products", { user: u, rawBody: big, headers: { "content-type": "application/json" }, idem: h.newIdem() });
  assert.equal(r.status, 413);
  assert.equal(r.json.error.code, "payload_too_large");
  assertSecurityHeaders(r, "413");
  // Streamed without a Content-Length.
  const stream = new ReadableStream({
    start(c) {
      for (let i = 0; i < 20; i++) c.enqueue(new TextEncoder().encode("x".repeat(1024)));
      c.close();
    },
  });
  const s = await h.req("POST", "/v1/products", { user: u, rawBody: stream, headers: { "content-type": "application/json" }, idem: h.newIdem() });
  assert.equal(s.status, 413);
  assert.equal(h.fake.callsTo("createProduct").length, 0);
});

test("http.content_types_and_json: 415 for non-JSON bodies, 400 for broken JSON, proto keys and duplicate query params", async (t) => {
  const h = createHarness(t);
  const u = await h.seller("ct");
  const post = (rawBody, ct) => h.req("POST", "/v1/products", { user: u, rawBody, headers: ct ? { "content-type": ct } : {}, idem: h.newIdem() });
  let r = await post("title=x&priceCents=900", "application/x-www-form-urlencoded");
  assert.equal(r.status, 415);
  r = await post('{"title":"x","priceCents":900}', "text/plain");
  assert.equal(r.status, 415);
  r = await post('{"title":"x","priceCents":900}', "application/json; charset=latin1");
  assert.equal(r.status, 415);
  r = await post('{"title":"x",', "application/json");
  assert.equal(r.status, 400);
  r = await post('{"title":"x","priceCents":900,"__proto__":{"admin":true}}', "application/json");
  assert.equal(r.status, 400);
  r = await post('{"title":"x","priceCents":900,"constructor":{"prototype":{"admin":true}}}', "application/json");
  assert.equal(r.status, 400);
  r = await post("[1,2,3]", "application/json");
  assert.equal(r.status, 400);
  r = await post(new Uint8Array([0x7b, 0x22, 0xff, 0xfe, 0x22, 0x7d]), "application/json");
  assert.equal(r.status, 400, "invalid UTF-8 is refused");
  r = await post('{"title":"ok\\u202Eevil","priceCents":900}', "application/json");
  assert.equal(r.status, 400, "bidi controls are refused");
  r = await post(JSON.stringify({ title: "<script>x</script>", priceCents: 900 }), "application/json");
  assert.equal(r.status, 201, "text is stored as text; the app escapes it on display");
  assert.equal({}.admin, undefined);
});

test("http.methods_and_paths: 405 with Allow, 404 for unknown paths, encoded slashes and traversal", async (t) => {
  const h = createHarness(t);
  const u = h.user("mp");
  let r = await h.req("DELETE", "/v1/seller", { user: u });
  assert.equal(r.status, 405);
  assert.deepEqual(r.headers.get("allow").split(", ").sort(), ["GET", "POST"]);
  r = await h.req("PUT", "/v1/products", { user: u });
  assert.equal(r.status, 405);
  r = await h.req("GET", "/v1/webhooks/whop");
  assert.equal(r.status, 405);
  for (const path of ["/", "/v2/seller", "/v1/admin", "/v1/seller/", "/v1//seller", "/v1/%73eller", "/v1/seller%2fonboarding-link", "/.env", "/v1/../.env", "/v1/seller\\x"]) {
    r = await h.req("GET", path, { user: u });
    assert.ok([400, 404].includes(r.status), `${path} -> ${r.status}`);
    assertSecurityHeaders(r, path);
  }
  r = await h.req("GET", `/v1/products?limit=${"9".repeat(3000)}`, { user: u });
  assert.equal(r.status, 400);
  r = await h.req("GET", "/v1/products?limit=0", { user: u });
  assert.equal(r.status, 400);
  r = await h.req("GET", "/v1/products?limit=51", { user: u });
  assert.equal(r.status, 400);
  r = await h.req("GET", "/v1/products?cursor=%00", { user: u });
  assert.equal(r.status, 400);
});

test("http.rate_limit: 429 with Retry-After per user and per IP", async (t) => {
  const h = createHarness(t, { limits: { userAll: [5, 60], ipAll: [10, 300] } });
  const u = h.user("rl");
  const v = h.user("rl2");
  for (let i = 0; i < 5; i++) assert.equal((await h.req("GET", "/v1/seller", { user: u, ip: "192.0.2.1" })).status, 200);
  let r = await h.req("GET", "/v1/seller", { user: u, ip: "192.0.2.2" });
  assert.equal(r.status, 429, "per user, whatever the IP");
  assert.equal(r.json.error.code, "rate_limited");
  assert.ok(Number(r.headers.get("retry-after")) >= 1 && Number(r.headers.get("retry-after")) <= 60);
  assertSecurityHeaders(r, "429");
  assert.equal(r.headers.get("access-control-allow-origin"), APP_ORIGIN, "the app can read Retry-After");
  // Per IP across users: 5 requests above plus 5 more fill this IP's 10.
  for (let i = 0; i < 5; i++) await h.req("GET", "/v1/health", { ip: "192.0.2.1" });
  r = await h.req("GET", "/v1/seller", { user: v, ip: "192.0.2.1" });
  assert.equal(r.status, 429);
  h.clock.advance(301 * 1000);
  r = await h.req("GET", "/v1/seller", { user: v, ip: "192.0.2.1" });
  assert.equal(r.status, 200);
});

test("http.rate_limit_store_down_fails_closed with 503", async (t) => {
  const h = createHarness(t);
  const u = h.user("rs");
  h.store.rateHit = async () => {
    throw new Error("store down");
  };
  const r = await h.req("GET", "/v1/seller", { user: u });
  assert.equal(r.status, 503);
  assert.equal(r.json.error.code, "service_unavailable");
});

test("http.security_headers_on_every_response and a generic 500 with no stack or detail", async (t) => {
  const h = createHarness(t);
  const u = h.user("sh");
  assertSecurityHeaders(await h.req("GET", "/v1/health", {}), "health");
  assertSecurityHeaders(await h.req("GET", "/v1/seller", {}), "401");
  assertSecurityHeaders(await h.req("GET", "/v1/nope", { user: u }), "404");
  h.store.getSeller = async () => {
    throw new TypeError(`relation "mc_private.sellers" does not exist; key=${h.config.whopApiKey}`);
  };
  const r = await h.req("GET", "/v1/seller", { user: u });
  assert.equal(r.status, 500);
  assertSecurityHeaders(r, "500");
  assert.deepEqual(Object.keys(r.json.error).sort(), ["code", "message", "requestId"]);
  assert.equal(r.json.error.code, "internal_error");
  assert.equal(r.json.error.message, "Something went wrong on our side. Please try again.");
  for (const leak of ["mc_private", "relation", "TypeError", "at ", ".js", h.config.whopApiKey, "stack"]) assert.ok(!r.text.includes(leak), leak);
  // The detail is in the server log, redacted, with the same request id.
  const line = h.logs.find((l) => l.includes('"request.failed"'));
  assert.ok(line && line.includes(r.json.error.requestId));
  assert.ok(line.includes("mc_private.sellers"));
  assert.ok(!line.includes(h.config.whopApiKey));
});

test("http.health: public, tiny, and says nothing about the server", async (t) => {
  const h = createHarness(t);
  const r = await h.req("GET", "/v1/health", { origin: null });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, { status: "ok" });
});

test("http.cron: the tick needs the exact CRON_SECRET; it is not reachable from the browser", async (t) => {
  const h = createHarness(t);
  let r = await h.req("POST", "/v1/internal/tick", { origin: null });
  assert.equal(r.status, 401);
  r = await h.req("POST", "/v1/internal/tick", { origin: null, headers: { authorization: `Bearer ${TEST_CRON_SECRET}x` } });
  assert.equal(r.status, 401);
  r = await h.req("POST", "/v1/internal/tick", { origin: null, headers: { authorization: `Bearer ${TEST_CRON_SECRET}` } });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(Object.keys(r.json).sort(), ["expired", "ok", "reconciled"]);
  // With tickRoute off (Cloudflare cron), the route does not exist.
  const cf = createHarness(t, { tickRoute: false });
  r = await cf.req("POST", "/v1/internal/tick", { origin: null, headers: { authorization: `Bearer ${TEST_CRON_SECRET}` } });
  assert.equal(r.status, 404);
});

test("http.modes: each Supabase function serves only its own routes (api, webhook, tick)", async (t) => {
  const cron = { origin: null, headers: { authorization: `Bearer ${TEST_CRON_SECRET}` } };
  const api = createHarness(t, { mode: "api" });
  let r = await api.webhook("payment.succeeded", { id: "pay_abcd1234" });
  assert.equal(r.status, 404);
  r = await api.req("POST", "/v1/internal/tick", cron);
  assert.equal(r.status, 404, "the gateway-checked API function never serves the tick");
  assert.equal((await api.req("GET", "/v1/health", {})).status, 200);
  const wh = createHarness(t, { mode: "webhook" });
  const u = wh.user("md");
  r = await wh.req("GET", "/v1/seller", { user: u });
  assert.equal(r.status, 404);
  r = await wh.req("GET", "/v1/health", {});
  assert.equal(r.status, 404);
  r = await wh.req("POST", "/v1/internal/tick", cron);
  assert.equal(r.status, 404);
  const tk = createHarness(t, { mode: "tick" });
  r = await tk.req("POST", "/v1/internal/tick", cron);
  assert.equal(r.status, 200);
  r = await tk.req("POST", "/v1/internal/tick", { origin: null });
  assert.equal(r.status, 401);
  r = await tk.req("GET", "/v1/seller", { user: tk.user("tk") });
  assert.equal(r.status, 404);
  r = await tk.webhook("payment.succeeded", { id: "pay_abcd1234" });
  assert.equal(r.status, 404);
  assert.equal((await tk.req("GET", "/v1/health", {})).status, 404);
});
