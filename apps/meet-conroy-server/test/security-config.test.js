// Security regression suite: secrets, configuration and the edges of the deployment. Each test is an
// attacker's proof of concept from the secrets/config review, turned round to assert the SAFE behaviour.
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createLogger, createRedactor } from "../src/log.js";
import { loadConfig, ConfigError, secretValues } from "../src/config.js";
import { createWhopTransport, WhopError } from "../src/whop/client.js";
import { buildApp } from "../adapters/bootstrap.js";
import { createSupabaseFiles } from "../adapters/files-supabase.js";
import { startServer } from "../adapters/node/server.mjs";
import { runCheck, RUNTIME_PERMISSIONS, ALL_PERMISSION_ACTIONS } from "../scripts/whop-readonly-check.mjs";
import { testEnv, createHarness } from "./helpers/harness.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
// A key whose shape matches none of the logger's patterns: only exact-value redaction can catch it.
const KEY = ["Qx7Rk2Lm9V", "t4Np8Zs3Hd", "6Jf1Wc5Yb0Ga"].join("");

function capture(env = testEnv({ WHOP_API_KEY: KEY })) {
  const config = loadConfig(env);
  const lines = [];
  const logger = createLogger({ level: "debug", secrets: secretValues(config), sink: (l) => lines.push(l) });
  return { config, logger, lines, all: () => lines.join("\n") };
}

const outcome = (over) => {
  try {
    loadConfig(testEnv(over));
    return "accepted";
  } catch (e) {
    if (!(e instanceof ConfigError)) throw e;
    return e.names;
  }
};

// Random-looking stand-ins for production secrets, built at runtime so no key-shaped string sits in the source.
const mixed = (seed) => [seed, "Hq3Lw8Rt2Zx5", "Kp9Vn4Mc7Bd1"].join("");
const PROD = {
  WHOP_ENV: "production", STORE: "supabase", SUPABASE_URL: "https://abc.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: ["sb", "secret", mixed("Sb")].join("_"),
  WHOP_WEBHOOK_SECRET: ["ws", mixed("Wh")].join("_"), AUTH_JWT_SECRET: mixed("JwtQ7x2Lm9Rt4"), CRON_SECRET: mixed("CronQ7x2Lm9R"),
  IP_HASH_KEY: mixed("IpHq7x2Lm9Rt4"), WHOP_API_KEY: KEY, LOG_LEVEL: "info",
};

// ---- redaction -------------------------------------------------------------------------------------
test("security.SECRETS-1: a key that a 2 KB cut would split is never partly logged", async () => {
  const c = capture();
  // Through the Whop client: Whop echoes the key right at the 2048th character of its error message.
  const message = "x".repeat(2040) + "bad key " + KEY + " for request";
  const transport = createWhopTransport({
    env: "sandbox", apiKey: KEY, sleep: async () => {}, random: () => 0.5, now: () => 0,
    fetchFn: async () => new Response(JSON.stringify({ error: { type: "unauthorized", message } }), { status: 401, headers: { "content-type": "application/json" } }),
  });
  const err = await transport.request({ operationId: "retrieveAccount", method: "GET", path: "/accounts/biz_Abcdefgh0001" }).catch((e) => e);
  assert.ok(err instanceof WhopError);
  assert.ok(!err.upstreamMessage.includes(KEY.slice(0, 4)), "the client cuts the key out before shortening");
  c.logger.alert("whop.permission_denied", { upstreamMessage: err.upstreamMessage, err });
  // Straight into the logger, with the key across the cut.
  c.logger.warn("probe", { text: "y".repeat(2044) + KEY + "z".repeat(3000), deep: { list: ["y".repeat(8190) + KEY] } });
  assert.ok(!c.all().includes(KEY.slice(0, 4)), c.all().slice(0, 200));
});

test("security.SECRETS-2: URL-encoded, JSON-escaped and Basic-encoded secrets are hidden", () => {
  const c = capture();
  const sec = c.config.cronSecret;
  c.logger.warn("probe", {
    url: "https://example.test/?k=" + encodeURIComponent(sec + "/+="),
    basic: "Basic " + btoa("u:" + sec),
    query: "https://example.test/cb?token=opaque-value-123&ok=1",
    json: JSON.stringify({ s: KEY }),
  });
  const out = c.all();
  assert.ok(!out.includes(encodeURIComponent(sec)), "URL-encoded");
  assert.ok(!out.includes(btoa("u:" + sec)), "Basic");
  assert.ok(!out.includes("opaque-value-123"), "credential-like query value");
  assert.ok(!out.includes(KEY));
});

test("security.SECRETS-3: the redactor runs in linear time on attacker-shaped strings", () => {
  const redact = createRedactor(["x".repeat(40)]);
  for (const s of ["a".repeat(1_000_000) + "@", "a@" + "b.".repeat(500_000), "Bearer ".repeat(100_000), "%".repeat(1_000_000)]) {
    const t0 = performance.now();
    const out = redact(s);
    assert.ok(performance.now() - t0 < 250, `took ${performance.now() - t0} ms`);
    assert.ok(out.length <= 2048 + 20);
  }
});

test("security.SECRETS-4: a 32 KB request method is cut to 16 characters in the log and costs nothing", async (t) => {
  const h = createHarness(t);
  const t0 = performance.now();
  const res = await h.app.fetch(new Request("https://api.meetconroy.test/v1/health", { method: "A".repeat(32_768) }), { clientIp: "203.0.113.7" });
  assert.ok(performance.now() - t0 < 250);
  assert.ok(res.status >= 400);
  const line = h.logs.map((l) => JSON.parse(l)).find((r) => r.msg === "request");
  assert.ok(line && line.method.length <= 16, JSON.stringify(line));
});

test("security.SECRETS-5: values under names that hold secrets are hidden even when they are not configured secrets", () => {
  const c = capture();
  const other = "z9Y8x7W6v5U4t3S2r1Q0p9O8n7M6l5K4";
  c.logger.info("x", { signingKey: other, credentials: other, hmacKey: other, ipHashKey: other, passphrase: other, jwt: other, webhookSignature: other });
  assert.ok(!c.all().includes(other), c.all());
});

// ---- configuration ---------------------------------------------------------------------------------
test("security.CONFIG-1: weak, placeholder and reused secrets are refused, by name only", () => {
  const env = testEnv();
  assert.deepEqual(outcome({ CRON_SECRET: "a".repeat(32) }), ["CRON_SECRET"]);
  assert.deepEqual(outcome({ CRON_SECRET: "change-this-to-a-long-random-string" }), ["CRON_SECRET"]);
  assert.deepEqual(outcome({ WHOP_WEBHOOK_SECRET: "changeme_changeme" }), ["WHOP_WEBHOOK_SECRET"]);
  assert.deepEqual(outcome({ IP_HASH_KEY: "your-ip-hash-key-goes-here-0123456789" }), ["IP_HASH_KEY"]);
  assert.deepEqual(outcome({ AUTH_JWT_SECRET: "abababababababababababababababab" }), ["AUTH_JWT_SECRET"]);
  assert.deepEqual(outcome({ IP_HASH_KEY: env.CRON_SECRET }), ["IP_HASH_KEY (must differ from CRON_SECRET)"]);
  assert.deepEqual(outcome({ AUTH_JWT_SECRET: env.CRON_SECRET }), ["AUTH_JWT_SECRET (must differ from CRON_SECRET)"]);
  assert.deepEqual(outcome({ WHOP_WEBHOOK_SECRET_NEXT: env.WHOP_WEBHOOK_SECRET }), ["WHOP_WEBHOOK_SECRET_NEXT (must differ from WHOP_WEBHOOK_SECRET)"]);
  const same = mixed("SameQ7x2Lm9R");
  assert.deepEqual(outcome({ WHOP_API_KEY: same, WHOP_WEBHOOK_SECRET: same }), ["WHOP_WEBHOOK_SECRET (must differ from WHOP_API_KEY)"]);
  try {
    loadConfig(testEnv({ CRON_SECRET: "change-this-to-a-long-random-string" }));
  } catch (e) {
    assert.ok(!e.message.includes("change-this"), "names only, never values");
  }
});

test("security.CONFIG-2: production refuses test values and LOG_LEVEL=debug; the bucket name matches the files adapter", () => {
  assert.equal(outcome(PROD), "accepted");
  assert.deepEqual(outcome({ ...PROD, LOG_LEVEL: "debug" }), ["LOG_LEVEL (debug is refused in production)"]);
  assert.deepEqual(outcome({ ...PROD, CRON_SECRET: "test_cron_secret_not_real_0123456789abcdef" }), ["CRON_SECRET"]);
  const names = outcome({ ...PROD, PRODUCT_FILES_BUCKET: "product_files" });
  assert.deepEqual(names, ["PRODUCT_FILES_BUCKET"]);
  assert.equal(outcome({ ...PROD, PRODUCT_FILES_BUCKET: "shop-files" }), "accepted");
  assert.deepEqual(outcome({ CLIENT_IP_SOURCE: "x-client-ip" }), ["CLIENT_IP_SOURCE"]);
  assert.deepEqual(outcome({ TRUSTED_PROXY_HOPS: "9" }), ["TRUSTED_PROXY_HOPS"]);
});

test("security.CONFIG-3: the memory store is refused on hosted runtimes", () => {
  for (const runtime of ["supabase", "cloudflare"]) {
    assert.throws(() => buildApp(testEnv({ STORE: "memory" }), { runtime, sink: () => {} }), /STORE \(memory is refused on a hosted runtime\)/, runtime);
  }
  assert.doesNotThrow(() => buildApp(testEnv({ STORE: "memory" }), { runtime: "node", sink: () => {} }));
  for (const f of ["api", "whop-webhooks", "internal-tick"]) {
    const src = readFileSync(`${ROOT}adapters/supabase/functions/${f}/index.ts`, "utf8");
    assert.match(src, /runtime: "supabase"/, f);
  }
});

// ---- the private bucket ----------------------------------------------------------------------------
test("security.CONFIG-4: signed file links are made only after the bucket is confirmed private (fails closed)", async () => {
  const SB = "https://project.supabase.test";
  const key = "11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/" + "a".repeat(32);
  let bucketReply = { status: 200, json: { id: "shop-files", public: true } };
  const signs = [];
  const fetchFn = async (url, init = {}) => {
    if ((init.method || "GET") === "GET" && url === `${SB}/storage/v1/bucket/shop-files`) {
      assert.equal(init.body, undefined);
      return new Response(JSON.stringify(bucketReply.json), { status: bucketReply.status });
    }
    signs.push(url);
    return new Response(JSON.stringify({ signedURL: `/object/sign/shop-files/${key}?token=abc` }), { status: 200 });
  };
  const files = createSupabaseFiles({ url: SB, serviceRoleKey: ["sb", "secret", "testonlynotreal0123456789"].join("_"), bucket: "shop-files", clock: { now: () => 0 }, fetchFn });
  await assert.rejects(files.createDownloadUrl(key, 60));
  await assert.rejects(files.createUploadUrl(key, "application/pdf", 1000));
  bucketReply = { status: 500, json: {} };
  await assert.rejects(files.createDownloadUrl(key, 60));
  bucketReply = { status: 200, json: { id: "shop-files" } };
  await assert.rejects(files.createDownloadUrl(key, 60), undefined, "a missing 'public' field is not 'private'");
  assert.equal(signs.length, 0, "no link was signed while the bucket was public or unknown");
  bucketReply = { status: 200, json: { id: "shop-files", public: false } };
  const dl = await files.createDownloadUrl(key, 60);
  assert.ok(dl.url.includes("token=abc"));
});

// ---- the local Node server -------------------------------------------------------------------------
test("security.CONFIG-5: the Node server answers TRACE and made-up methods with 405 and the security headers", async () => {
  const server = startServer({ ...testEnv({ LOG_LEVEL: "error" }), PORT: "0" });
  await new Promise((r) => server.once("listening", r));
  const { port } = server.address();
  const send = (method) => new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, method, path: "/v1/health" }, (res) => {
      let b = "";
      res.on("data", (c) => (b += c));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: b }));
    });
    req.on("error", reject);
    req.end();
  });
  try {
    for (const m of ["TRACE", "PROPFIND"]) {
      const r = await send(m);
      assert.equal(r.status, 405, m);
      assert.ok(r.headers["content-security-policy"], `${m} csp`);
      assert.ok(r.headers["strict-transport-security"], `${m} hsts`);
      assert.equal(r.headers["x-content-type-options"], "nosniff");
      assert.equal(JSON.parse(r.body).error.code, "method_not_allowed");
    }
  } finally {
    server.close();
  }
});

// ---- the least-privilege check ---------------------------------------------------------------------
test("security.CONFIG-6: the read-only check asks Whop about every permission name and fails an over-granted key", async () => {
  assert.equal(ALL_PERMISSION_ACTIONS.length, 314);
  const DANGEROUS = ["company:transfer_ownership", "authorized_user:create", "authorized_role:update", "partner:fees:update",
    "plan:delete", "access_pass:delete", "invoice:create", "email:send", "developer:manage_oauth", "company:delete", "membership:update"];
  for (const a of DANGEROUS) assert.ok(ALL_PERMISSION_ACTIONS.includes(a), a);
  const asked = new Set();
  let calls = 0;
  const fetchFn = async (url, init) => {
    assert.equal(init.method, "GET");
    const u = new URL(url);
    if (u.pathname.endsWith("/permissions")) {
      calls++;
      const actions = (u.searchParams.get("actions") || "").split(",");
      // One URL with every name is too long here: the script must fall back to batches.
      if (actions.length > 60) return new Response("{}", { status: 414 });
      for (const a of actions) asked.add(a);
      const granted = new Set([...RUNTIME_PERMISSIONS, ...DANGEROUS]);
      return Response.json({ data: actions.map((action) => ({ action, granted: granted.has(action) })) });
    }
    return new Response("{}", { status: 403 });
  };
  const lines = [];
  const r = await runCheck({ env: "sandbox", apiKey: "test_key_not_real", platformId: "biz_Platform0001", fetchFn, print: (l) => lines.push(l) });
  assert.equal(r.ok, false);
  for (const a of DANGEROUS) assert.ok(r.extra.includes(a), a);
  for (const a of ALL_PERMISSION_ACTIONS) assert.ok(asked.has(a), `never asked about ${a}`);
  assert.ok(calls > 1);
  assert.ok(!lines.join("\n").includes("test_key_not_real"));
});

// ---- files that hold secrets never reach git -------------------------------------------------------
test("security.CONFIG-7: every local secrets file the README mentions is git-ignored; .env.example is not", () => {
  const ignored = (f) => {
    try {
      execFileSync("git", ["-C", ROOT, "check-ignore", "-q", f]);
      return true;
    } catch {
      return false;
    }
  };
  for (const f of [".env", ".env.local", "supabase.env", "adapters/supabase/supabase.env", "adapters/cloudflare/.dev.vars", ".dev.vars.production", ".envrc", "prod.env"]) {
    assert.ok(ignored(f), f);
  }
  assert.equal(ignored(".env.example"), false);
});
