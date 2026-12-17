import { test } from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { createSupabaseStore, StoreError } from "../adapters/store-supabase.js";
import { createSupabaseFiles } from "../adapters/files-supabase.js";
import { buildApp, clientIpFromHeaders } from "../adapters/bootstrap.js";
import { toRequest } from "../adapters/node/server.mjs";
import worker, { createWorker } from "../adapters/cloudflare/worker.mjs";
import { createMemoryStore } from "../adapters/store-memory.js";
import { createMemoryFiles } from "../adapters/files-memory.js";
import { runCheck, RUNTIME_PERMISSIONS } from "../scripts/whop-readonly-check.mjs";
import { testEnv, TEST_API_KEY, APP_ORIGIN } from "./helpers/harness.js";

const SB = "https://project.supabase.test";
const NEW_KEY = ["sb", "secret", "testonlynotreal0123456789"].join("_");
const LEGACY_KEY = "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.c2lnbmF0dXJlbm90cmVhbA";

test("adapters.store_supabase: https origin only; secret keys in apikey; legacy JWT keys in both headers; errors carry no detail", async () => {
  assert.throws(() => createSupabaseStore({ url: "http://project.supabase.test", serviceRoleKey: NEW_KEY }), /https/);
  assert.throws(() => createSupabaseStore({ url: `${SB}/rest/v1`, serviceRoleKey: NEW_KEY }), /https origin/);
  assert.throws(() => createSupabaseStore({ url: SB, serviceRoleKey: "" }), /SERVICE_ROLE/);
  const seen = [];
  const fetchFn = async (url, init) => {
    seen.push({ url, init });
    if (url.endsWith("/get_seller")) return new Response('{"code":"42501","message":"permission denied for schema mc_private","details":"secret detail"}', { status: 403 });
    return new Response('"created"', { status: 200 });
  };
  const s1 = createSupabaseStore({ url: SB, serviceRoleKey: NEW_KEY, fetchFn });
  assert.equal(await s1.beginSellerCreate("u", { country: "JM", leaseId: "11111111-1111-4111-8111-111111111111", leaseSeconds: 60 }), "created");
  assert.equal(seen[0].url, `${SB}/rest/v1/rpc/begin_seller_create`);
  assert.equal(seen[0].init.headers.apikey, NEW_KEY);
  assert.equal(seen[0].init.headers.Authorization, undefined);
  assert.equal(seen[0].init.headers["Content-Profile"], "mc_api");
  assert.equal(seen[0].init.redirect, "manual");
  assert.deepEqual(JSON.parse(seen[0].init.body), { p: { userId: "u", country: "JM", leaseId: "11111111-1111-4111-8111-111111111111", leaseSeconds: 60 } });
  const err = await s1.getSeller("u").catch((e) => e);
  assert.ok(err instanceof StoreError);
  assert.equal(err.message, "store_get_seller_403_42501");
  assert.ok(!err.message.includes("secret detail") && !err.message.includes(NEW_KEY));
  const s2 = createSupabaseStore({ url: SB, serviceRoleKey: LEGACY_KEY, fetchFn });
  await s2.beginSellerCreate("u");
  assert.equal(seen.at(-1).init.headers.Authorization, `Bearer ${LEGACY_KEY}`);
});

test("adapters.files_supabase: server-made keys only; signed URLs must point back at our project and bucket", async () => {
  const clock = { now: () => 0 };
  const key = "11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/" + "a".repeat(32);
  let reply;
  const calls = [];
  const fetchFn = async (url, init) => {
    // The adapter first checks, once, that the bucket is private (GET /bucket/<name>).
    if ((init.method || "GET") === "GET" && url === `${SB}/storage/v1/bucket/product-files`) {
      return new Response(JSON.stringify({ id: "product-files", name: "product-files", public: false }), { status: 200 });
    }
    calls.push({ url, body: init.body === undefined ? undefined : JSON.parse(init.body) });
    return new Response(JSON.stringify(reply), { status: 200 });
  };
  const files = createSupabaseFiles({ url: SB, serviceRoleKey: NEW_KEY, bucket: "product-files", clock, fetchFn });
  await assert.rejects(files.createDownloadUrl("../../etc/passwd", 60), /file key/);
  await assert.rejects(files.createUploadUrl("other/name.pdf", "application/pdf", 10), /file key/);
  reply = { signedURL: `/object/sign/product-files/${key}?token=abc` };
  const dl = await files.createDownloadUrl(key, 60);
  assert.equal(dl.url, `${SB}/storage/v1/object/sign/product-files/${key}?token=abc`);
  assert.equal(calls.at(-1).body.expiresIn, 60);
  assert.equal(dl.expiresAt, new Date(60_000).toISOString());
  for (const bad of [{ signedURL: "https://evil.example/x?token=1" }, { signedURL: `/object/sign/other-bucket/${key}?token=1` }, { signedURL: `/object/sign/product-files/${key}` }, {}]) {
    reply = bad;
    await assert.rejects(files.createDownloadUrl(key, 60), /files_sign_502/);
  }
  reply = { url: `/object/upload/sign/product-files/${key}?token=up` };
  const up = await files.createUploadUrl(key, "application/pdf", 1000);
  assert.ok(up.url.startsWith(`${SB}/storage/v1/object/upload/sign/product-files/`));
  reply = [{ name: "a".repeat(32) }];
  assert.equal(await files.exists(key), true);
  reply = [];
  assert.equal(await files.exists(key), false);
  assert.throws(() => createSupabaseFiles({ url: SB, serviceRoleKey: NEW_KEY, bucket: "../x", clock }), /bucket/);
});

test("adapters.bootstrap: builds from env; refuses bad env naming variables only; IP parsing", async () => {
  const { app } = buildApp(testEnv(), { sink: () => {} });
  const r = await app.fetch(new Request("https://x.test/v1/health"), { clientIp: "203.0.113.1" });
  assert.equal(r.status, 200);
  assert.throws(() => buildApp({ ...testEnv(), WHOP_API_KEY: "" }), (e) => /WHOP_API_KEY/.test(e.message) && !e.message.includes(TEST_API_KEY));
  assert.throws(() => buildApp({ ...testEnv(), WHOP_ENV: "production" }), /STORE/);
  assert.equal(clientIpFromHeaders(new Request("https://x", { headers: { "x-forwarded-for": "198.51.100.4, 10.0.0.1" } })), "198.51.100.4");
  assert.equal(clientIpFromHeaders(new Request("https://x", { headers: { "x-forwarded-for": "<script>" } })), "unknown");
  assert.equal(clientIpFromHeaders(new Request("https://x")), "unknown");
  // Supabase function base paths
  const { app: api } = buildApp({ ...testEnv(), BASE_PATH: "/api" }, { mode: "api", sink: () => {} });
  assert.equal((await api.fetch(new Request("https://p.supabase.co/api/v1/health"))).status, 200);
  assert.equal((await api.fetch(new Request("https://p.supabase.co/v1/health"))).status, 404);
});

test("adapters.node_server: the request body is capped while streaming", async () => {
  const big = Readable.from([Buffer.alloc(200 * 1024), Buffer.alloc(200 * 1024)]);
  big.method = "POST";
  big.url = "/v1/webhooks/whop";
  big.headers = { "content-type": "application/json", "x-dup": ["a", "b"] };
  const req = toRequest(big, "http://127.0.0.1:8787");
  assert.equal(new URL(req.url).pathname, "/v1/webhooks/whop");
  assert.equal(req.headers.get("x-dup"), "a, b");
  await assert.rejects(req.arrayBuffer(), /too large|body/);
});

test("adapters.cloudflare_worker: serves routes, takes the IP from CF-Connecting-IP, and has no HTTP tick route", async () => {
  const env = testEnv();
  // The deployed Worker refuses STORE=memory (isolates share no memory).
  await assert.rejects(worker.fetch(new Request("https://api.example/v1/health"), env), /STORE \(memory is refused on a hosted runtime\)/);
  const clock = { now: () => Date.now() };
  const testWorker = createWorker({ store: createMemoryStore({ clock, whopEnv: "sandbox" }), files: createMemoryFiles({ clock, whopEnv: "sandbox" }) });
  let r = await testWorker.fetch(new Request("https://api.example/v1/health", { headers: { "cf-connecting-ip": "203.0.113.9" } }), env);
  assert.equal(r.status, 200);
  r = await testWorker.fetch(new Request("https://api.example/v1/internal/tick", { method: "POST", headers: { authorization: `Bearer ${env.CRON_SECRET}` } }), env);
  assert.equal(r.status, 404);
  r = await testWorker.fetch(new Request("https://api.example/v1/seller", { headers: { origin: "https://evil.example" } }), env);
  assert.equal(r.status, 403);
  let waited = null;
  await testWorker.scheduled({}, env, { waitUntil: (p) => (waited = p) });
  assert.deepEqual(Object.keys(await waited).sort(), ["expired", "feeChecked", "ok", "reconciled"]);
  void APP_ORIGIN;
});

test("scripts.whop_readonly_check: GET only, prints status codes and non-secret fields, never the key; the backstop markup must be 3%", async () => {
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({ url, init });
    const u = new URL(url);
    if (u.pathname.endsWith("/accounts/me")) return Response.json({ id: "biz_Platform0001", title: "Meet Conroy", email: "owner@example.test", balances: [{ amount: 1 }] });
    if (u.pathname.endsWith("/permissions")) {
      const actions = u.searchParams.get("actions").split(",");
      return Response.json({ data: actions.map((a) => ({ action: a, granted: RUNTIME_PERMISSIONS.includes(a) || a === "payout:withdraw_funds" })) });
    }
    if (u.pathname.endsWith("/fees")) return Response.json({ subaccount_fee_mode: "platform_pays", child_markups: { payments: { percentage: 3, adjustable: true, source: "custom", maximum: { percentage: 25 } } } });
    return new Response("{}", { status: 404 });
  };
  const lines = [];
  const r = await runCheck({ env: "sandbox", apiKey: TEST_API_KEY, fetchFn, print: (l) => lines.push(l) });
  for (const c of calls) {
    assert.equal(c.init.method, "GET");
    assert.equal(c.init.body, undefined);
    assert.ok(c.url.startsWith("https://sandbox-api.whop.com/api/v1/"));
    assert.equal(c.init.headers["Api-Version-Date"], "2026-12-09-3");
  }
  assert.deepEqual(calls.map((c) => new URL(c.url).pathname), ["/api/v1/accounts/me", "/api/v1/permissions", "/api/v1/accounts/biz_Platform0001/fees"]);
  const text = lines.join("\n");
  assert.ok(!text.includes(TEST_API_KEY));
  assert.ok(!text.includes("owner@example.test"), "only id and title are printed from the account");
  assert.match(text, /GET \/accounts\/me -> 200/);
  assert.match(text, /id: biz_Platform0001/);
  assert.match(text, /granted: company:create_child, company:balance:read/);
  assert.match(text, /should NOT be on the runtime key: payout:withdraw_funds/);
  assert.match(text, /child_markups.payments: percentage 3/);
  assert.match(text, /backstop markup: 3%, matches Meet Conroy's fee/);
  assert.equal(r.backstopPercent, 3);
  assert.equal(r.ok, false, "a do-not-tick permission makes the check fail");
  assert.deepEqual(r.extra, ["payout:withdraw_funds"]);

  // The backstop markup must be Meet Conroy's 3%: the old 8% (or any other figure) needs attention; not set is allowed.
  const feesCase = async (percentage, fixed) => {
    const out = [];
    const res = await runCheck({
      env: "sandbox", apiKey: TEST_API_KEY, platformId: "biz_Platform0001", print: (l) => out.push(l),
      fetchFn: async (url) => {
        const u = new URL(url);
        if (u.pathname.endsWith("/accounts/me")) return new Response("{}", { status: 403 });
        if (u.pathname.endsWith("/permissions")) {
          const actions = u.searchParams.get("actions").split(",");
          return Response.json({ data: actions.map((a) => ({ action: a, granted: RUNTIME_PERMISSIONS.includes(a) })) });
        }
        const payments = { percentage, adjustable: true, source: "custom", maximum: { percentage: 25 } };
        if (fixed !== undefined) payments.fixed = fixed;
        return Response.json({ subaccount_fee_mode: "platform_pays", child_markups: { payments } });
      },
    });
    return { res, text: out.join("\n") };
  };
  let fc = await feesCase(3);
  assert.equal(fc.res.ok, true, fc.text);
  fc = await feesCase(8);
  assert.equal(fc.res.ok, false);
  assert.match(fc.text, /backstop markup: 8% does not match Meet Conroy's 3% fee\. Set it to 3%/);
  fc = await feesCase(0);
  assert.equal(fc.res.ok, true, fc.text);
  assert.match(fc.text, /backstop markup: not set/);
  // A percentage sent as text is read as its number: "3" matches, "8" does not.
  fc = await feesCase("3");
  assert.equal(fc.res.ok, true, fc.text);
  assert.match(fc.text, /backstop markup: 3%, matches Meet Conroy's fee/);
  assert.doesNotMatch(fc.text, /does not match/);
  fc = await feesCase("8");
  assert.equal(fc.res.ok, false);
  assert.match(fc.text, /backstop markup: 8% does not match Meet Conroy's 3% fee/);
  // The fixed part must be 0. 3% + US$0.30 (Whop's own fixed fee mixed in) would take 30 cents more from every
  // direct Whop sale, in any shape Whop sends it; 0 in any shape is fine.
  for (const fixed of [0.3, "0.30", { amount: "0.30", currency: "usd" }, { amount: "0.30", currency: "jmd" }, "abc"]) {
    fc = await feesCase(3, fixed);
    assert.equal(fc.res.ok, false, JSON.stringify(fixed));
    assert.match(fc.text, /backstop fixed markup is set; it must be 0 \(Whop's US\$0\.30 is Whop's own fee, not ours\)/);
    assert.match(fc.text, /backstop markup: 3%, matches Meet Conroy's fee/);
  }
  fc = await feesCase(0, 0.3);
  assert.equal(fc.res.ok, false, "a fixed amount alone needs attention too");
  for (const fixed of [0, "0", "0.00", { amount: "0.00", currency: "usd" }, null]) {
    fc = await feesCase(3, fixed);
    assert.equal(fc.res.ok, true, `${JSON.stringify(fixed)}: ${fc.text}`);
    assert.doesNotMatch(fc.text, /fixed markup/);
  }

  // 403 on /accounts/me (runtime key) with the platform id given: still checks permissions.
  const lines2 = [];
  const r2 = await runCheck({
    env: "production", apiKey: TEST_API_KEY, platformId: "biz_Platform0001", print: (l) => lines2.push(l),
    fetchFn: async (url) => (url.includes("/accounts/me") || url.includes("/fees") ? new Response('{"error":{"message":"bad key test_key_not_real"}}', { status: 403 }) : fetchFn(url, { method: "GET" })),
  });
  assert.match(lines2.join("\n"), /Expected for the runtime key/);
  assert.ok(!lines2.join("\n").includes(TEST_API_KEY));
  assert.ok(Array.isArray(r2.missing));
  await assert.rejects(runCheck({ env: "staging", apiKey: TEST_API_KEY, print: () => {} }), /WHOP_ENV/);
  await assert.rejects(runCheck({ env: "production", apiKey: "", print: () => {} }), /WHOP_API_KEY/);
});
