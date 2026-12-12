import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createJwtVerifier, AuthError } from "../src/auth/jwt.js";
import { createHarness, signHs256, fakeClock, ISSUER, AUDIENCE, TEST_JWT_SECRET } from "./helpers/harness.js";

const b64url = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");

function claims(clock, extra = {}) {
  const now = Math.floor(clock.now() / 1000);
  return { iss: ISSUER, aud: AUDIENCE, sub: randomUUID(), role: "authenticated", iat: now, exp: now + 3600, ...extra };
}

async function rejects(verifier, header, reason) {
  await assert.rejects(verifier.verify(header), (e) => e instanceof AuthError && e.reason === reason, `expected ${reason}`);
}

test("auth.hs256: a good token passes; every bad shape is refused with a reason", async () => {
  const clock = fakeClock();
  const v = createJwtVerifier({ mode: "hs256", issuer: ISSUER, audience: AUDIENCE, jwtSecret: TEST_JWT_SECRET, clock });
  const c = claims(clock);
  const good = await v.verify(`Bearer ${signHs256(c)}`);
  assert.equal(good.userId, c.sub);

  await rejects(v, null, "missing");
  await rejects(v, "", "missing");
  await rejects(v, "Basic abc", "missing");
  await rejects(v, `bearer${signHs256(c)}`, "missing");
  await rejects(v, `Bearer ${"a".repeat(9000)}`, "missing");
  await rejects(v, "Bearer a.b", "missing");
  await rejects(v, `Bearer ${signHs256(claims(clock, { exp: Math.floor(clock.now() / 1000) - 60 }))}`, "expired");
  await rejects(v, `Bearer ${signHs256(c, "a_different_secret_that_is_long_enough_32")}`, "bad_signature");
  await rejects(v, `Bearer ${signHs256(claims(clock, { aud: "someone-else" }))}`, "aud");
  await rejects(v, `Bearer ${signHs256(claims(clock, { aud: ["x", "y"] }))}`, "aud");
  assert.ok(await v.verify(`Bearer ${signHs256(claims(clock, { aud: ["x", AUDIENCE] }))}`));
  await rejects(v, `Bearer ${signHs256(claims(clock, { iss: "https://evil.example/auth/v1" }))}`, "iss");
  await rejects(v, `Bearer ${signHs256(claims(clock, { iss: ISSUER + "/" }))}`, "iss");
  await rejects(v, `Bearer ${signHs256(claims(clock, { role: "anon" }))}`, "role");
  await rejects(v, `Bearer ${signHs256(claims(clock, { role: "service_role" }))}`, "role");
  await rejects(v, `Bearer ${signHs256(claims(clock, { sub: "not-a-uuid" }))}`, "sub");
  await rejects(v, `Bearer ${signHs256(claims(clock, { sub: 42 }))}`, "sub");
  await rejects(v, `Bearer ${signHs256(claims(clock, { nbf: Math.floor(clock.now() / 1000) + 600 }))}`, "nbf");
  await rejects(v, `Bearer ${signHs256(claims(clock, { iat: undefined }))}`, "iat");
  await rejects(v, `Bearer ${signHs256(claims(clock, { iat: Math.floor(clock.now() / 1000) + 600 }))}`, "iat");
  await rejects(v, `Bearer ${signHs256(claims(clock, { exp: Math.floor(clock.now() / 1000) + 3 * 86400 }))}`, "lifetime");
  await rejects(v, `Bearer ${signHs256(claims(clock, { exp: "never" }))}`, "exp");
  await rejects(v, `Bearer ${signHs256(c, TEST_JWT_SECRET, { alg: "HS512", typ: "JWT" })}`, "alg");
  await rejects(v, `Bearer ${signHs256(c, TEST_JWT_SECRET, { alg: "HS256", typ: "JWT", crit: ["exp"] })}`, "crit");
  await rejects(v, `Bearer ${signHs256(c, TEST_JWT_SECRET, { alg: "HS256", typ: "at+jwt" })}`, "typ");
  // alg "none" with an empty signature
  // (an empty signature does not even match the token shape)
  await rejects(v, `Bearer ${b64url({ alg: "none", typ: "JWT" })}.${b64url(c)}.`, "missing");
  await rejects(v, `Bearer ${b64url({ alg: "none" })}.${b64url(c)}.c2ln`, "alg");
  // tampered payload with the old signature
  const [h, , s] = signHs256(c).split(".");
  await rejects(v, `Bearer ${h}.${b64url({ ...c, sub: randomUUID() })}.${s}`, "bad_signature");
  // garbage
  await rejects(v, "Bearer !!!.@@@.###", "missing");
  await rejects(v, "Bearer abcd.efgh.ijkl", "malformed");
});

async function makeJwks() {
  const ec = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const rsa = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const weakRsa = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 1024, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const ecJwk = { ...(await crypto.subtle.exportKey("jwk", ec.publicKey)), kid: "ec1", alg: "ES256", use: "sig" };
  const rsaJwk = { ...(await crypto.subtle.exportKey("jwk", rsa.publicKey)), kid: "rsa1", alg: "RS256", use: "sig" };
  const weakJwk = { ...(await crypto.subtle.exportKey("jwk", weakRsa.publicKey)), kid: "weak1", alg: "RS256", use: "sig" };
  return { ec, rsa, weakRsa, doc: { keys: [ecJwk, rsaJwk, weakJwk] } };
}

async function signAsym(alg, key, kid, c) {
  const input = `${b64url({ alg, typ: "JWT", kid })}.${b64url(c)}`;
  const params = alg === "ES256" ? { name: "ECDSA", hash: "SHA-256" } : { name: "RSASSA-PKCS1-v1_5" };
  const sig = new Uint8Array(await crypto.subtle.sign(params, key, new TextEncoder().encode(input)));
  return `${input}.${Buffer.from(sig).toString("base64url")}`;
}

test("auth.jwks: ES256 and RS256 pass; HS256 in JWKS mode, unknown kid, weak RSA and a key from another host are refused", async () => {
  const clock = fakeClock();
  const { ec, rsa, weakRsa, doc } = await makeJwks();
  const fetched = [];
  let down = false;
  const fetchFn = async (url, init) => {
    fetched.push({ url, init });
    if (down) throw new TypeError("network down");
    return new Response(JSON.stringify(doc), { status: 200, headers: { "content-type": "application/json" } });
  };
  const jwksUrl = `${ISSUER}/.well-known/jwks.json`;
  const v = createJwtVerifier({ mode: "jwks", issuer: ISSUER, audience: AUDIENCE, jwksUrl, clock, fetchFn });
  const c = claims(clock);

  assert.equal((await v.verify(`Bearer ${await signAsym("ES256", ec.privateKey, "ec1", c)}`)).userId, c.sub);
  assert.equal((await v.verify(`Bearer ${await signAsym("RS256", rsa.privateKey, "rsa1", c)}`)).userId, c.sub);
  assert.equal(fetched.length, 1, "keys are cached");
  assert.equal(fetched[0].url, jwksUrl);
  assert.equal(fetched[0].init.redirect, "manual");

  // HS256 signed with anything (even the public key text) is refused in JWKS mode: no alg confusion.
  await rejects(v, `Bearer ${signHs256(c, JSON.stringify(doc.keys[0]), { alg: "HS256", typ: "JWT", kid: "ec1" })}`, "alg");
  // ES256 header with the RSA kid
  await rejects(v, `Bearer ${await signAsym("RS256", rsa.privateKey, "ec1", c)}`, "alg_mismatch");
  // The 1024-bit key was dropped from the set.
  await rejects(v, `Bearer ${await signAsym("RS256", weakRsa.privateKey, "weak1", c)}`, "unknown_kid");
  // A forged ES256 token: right kid, wrong private key.
  const other = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  await rejects(v, `Bearer ${await signAsym("ES256", other.privateKey, "ec1", c)}`, "bad_signature");
  // No kid
  await rejects(v, `Bearer ${b64url({ alg: "ES256", typ: "JWT" })}.${b64url(c)}.${"A".repeat(86)}`, "kid");

  // Unknown kids refetch at most once a minute.
  const before = fetched.length;
  await rejects(v, `Bearer ${await signAsym("ES256", other.privateKey, "nope", c)}`, "unknown_kid");
  await rejects(v, `Bearer ${await signAsym("ES256", other.privateKey, "nope2", c)}`, "unknown_kid");
  assert.ok(fetched.length - before <= 1);

  // Provider down after the cache went stale: the last good keys keep working, refetch is throttled.
  down = true;
  clock.advance(11 * 60 * 1000);
  const c2 = claims(clock);
  assert.equal((await v.verify(`Bearer ${await signAsym("ES256", ec.privateKey, "ec1", c2)}`)).userId, c2.sub);
  const n = fetched.length;
  await v.verify(`Bearer ${await signAsym("ES256", ec.privateKey, "ec1", c2)}`);
  assert.equal(fetched.length, n, "no refetch storm while the provider is down");

  // A JWKS URL on another host is never fetched.
  const evil = createJwtVerifier({ mode: "jwks", issuer: ISSUER, audience: AUDIENCE, jwksUrl: "https://evil.example/jwks.json", clock, fetchFn });
  await rejects(evil, `Bearer ${await signAsym("ES256", ec.privateKey, "ec1", c2)}`, "jwks_unavailable");
  assert.ok(!fetched.some((f) => String(f.url).includes("evil.example")));
});

test("auth.routes: missing, expired, forged, wrong-audience and wrong-issuer tokens get 401 on every user route", async (t) => {
  const h = createHarness(t);
  const u = h.user("ana");
  const now = Math.floor(h.clock.now() / 1000);
  const bad = {
    missing: null,
    expired: h.token(u.id, { iat: now - 7200, exp: now - 3600 }),
    forged: signHs256({ iss: ISSUER, aud: AUDIENCE, sub: u.id, role: "authenticated", iat: now, exp: now + 3600 }, "forged_secret_forged_secret_forged_secret"),
    wrongAudience: h.token(u.id, { aud: "another-app" }),
    wrongIssuer: h.token(u.id, { iss: "https://auth.evil.test/auth/v1" }),
    anonRole: h.token(u.id, { role: "anon" }),
  };
  const pid = randomUUID();
  const routes = [
    ["POST", "/v1/seller"], ["GET", "/v1/seller"], ["POST", "/v1/seller/onboarding-link"], ["POST", "/v1/seller/payouts-link"],
    ["GET", "/v1/products"], ["POST", "/v1/products"], ["PATCH", `/v1/products/${pid}`], ["POST", `/v1/products/${pid}/pause`],
    ["POST", `/v1/products/${pid}/resume`], ["POST", `/v1/products/${pid}/file-upload-url`], ["POST", `/v1/products/${pid}/file-confirm`],
    ["POST", `/v1/products/${pid}/file-download`], ["POST", "/v1/checkouts"], ["GET", `/v1/orders/${pid}`], ["POST", `/v1/orders/${pid}/download`],
    ["GET", "/v1/sales"], ["POST", `/v1/sales/${pid}/refund`],
  ];
  let ip = 0;
  for (const [kind, tok] of Object.entries(bad)) {
    for (const [method, path] of routes) {
      // A fresh IP for each try so the auth-failure block does not hide what is being tested.
      const r = await h.req(method, path, { token: tok || undefined, body: method === "GET" ? undefined : {}, idem: h.newIdem(), ip: `198.18.${Math.floor(ip / 250)}.${ip++ % 250}` });
      assert.equal(r.status, 401, `${kind} ${method} ${path}`);
      assert.equal(r.json.error.code, "unauthenticated");
      assert.equal(r.json.error.message, "Please sign in again.");
      assert.ok(!r.text.includes("aud") && !r.text.includes("expired"), "the reason stays in the server log");
    }
  }
  assert.equal(h.fake.calls.length, 0, "nothing reached Whop");
  // The reason is logged on the server.
  assert.ok(h.logs.some((l) => l.includes('"auth.rejected"') && l.includes('"aud"')));
  assert.ok(h.logs.some((l) => l.includes('"auth.rejected"') && l.includes('"expired"')));
});

test("auth.brute_force: repeated bad tokens from one IP get that IP blocked for 15 minutes", async (t) => {
  const h = createHarness(t);
  const u = h.user("bo");
  for (let i = 0; i < 20; i++) {
    const r = await h.req("GET", "/v1/seller", { token: "a.b.c", ip: "192.0.2.50" });
    assert.equal(r.status, 401);
  }
  let r = await h.req("GET", "/v1/seller", { token: "a.b.c", ip: "192.0.2.50" });
  assert.equal(r.status, 401);
  // Now even a valid token from that IP waits.
  r = await h.req("GET", "/v1/seller", { user: u, ip: "192.0.2.50" });
  assert.equal(r.status, 429);
  assert.ok(Number(r.headers.get("retry-after")) > 0);
  // Other IPs are unaffected.
  r = await h.req("GET", "/v1/seller", { user: u, ip: "192.0.2.51" });
  assert.equal(r.status, 200);
  h.clock.advance(16 * 60 * 1000);
  r = await h.req("GET", "/v1/seller", { user: u, ip: "192.0.2.50" });
  assert.equal(r.status, 200);
});
