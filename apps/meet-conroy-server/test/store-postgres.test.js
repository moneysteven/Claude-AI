// Contract test for adapters/sql/schema.sql + adapters/store-supabase.js against a REAL, throwaway Postgres
// (no network: a unix socket in a temporary directory). The Supabase store talks to a fake PostgREST that runs
// each RPC through psql as service_role, exactly as PostgREST would. Skipped when Postgres is not installed.

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync, execFileSync } from "node:child_process";
import { mkdtempSync, chmodSync, chownSync, copyFileSync, existsSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { createSupabaseStore } from "../adapters/store-supabase.js";
import { createHarness } from "./helpers/harness.js";
import { gates, isGet } from "./helpers/gates.js";

const here = dirname(fileURLToPath(import.meta.url));
const SERVICE_KEY = "test_service_key_not_real_0123456789";

function findPgBin() {
  const roots = ["/usr/lib/postgresql", "/usr/local/opt/postgresql/bin", "/opt/homebrew/opt/postgresql/bin"];
  if (existsSync(roots[0])) {
    const versions = readdirSync(roots[0]).filter((v) => /^\d+$/.test(v)).sort((a, b) => Number(b) - Number(a));
    for (const v of versions) if (existsSync(join(roots[0], v, "bin", "initdb"))) return join(roots[0], v, "bin");
  }
  try {
    const bin = execFileSync("pg_config", ["--bindir"], { encoding: "utf8" }).trim();
    if (existsSync(join(bin, "initdb"))) return bin;
  } catch {
    // not installed
  }
  return null;
}

const PG = findPgBin();
const isRoot = typeof process.getuid === "function" && process.getuid() === 0;
let dir = null;
let skipReason = PG ? null : "Postgres binaries not found";

function run(cmd, args, input) {
  const full = isRoot ? ["runuser", ["-u", "postgres", "--", cmd, ...args]] : [cmd, args];
  return spawnSync(full[0], full[1], { input, encoding: "utf8", timeout: 30_000 });
}

function psql(sql, vars = {}, db = "postgres") {
  const args = ["-h", dir, "-U", "postgres", "-d", db, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1"];
  for (const [k, v] of Object.entries(vars)) args.push("-v", `${k}=${v}`);
  return run(join(PG, "psql"), args, sql);
}

function sqlOk(sql, vars, db) {
  const r = psql(sql, vars, db);
  if (r.status !== 0) throw new Error(`psql failed: ${r.stderr}`);
  return r.stdout.trim();
}

/** Runs a whole SQL file the way README "Deploy on Supabase" step 4 says: psql -v ON_ERROR_STOP=1 -f. */
function runFile(file, db = "postgres") {
  return run(join(PG, "psql"), ["-h", dir, "-U", "postgres", "-d", db, "-X", "-q", "-v", "ON_ERROR_STOP=1", "-c", "set client_min_messages = warning", "-f", file]);
}

const feeChecks = (db) => sqlOk(`select string_agg(conname || ':' || convalidated, ',' order by conname) from pg_catalog.pg_constraint
                                where conrelid = 'mc_private.orders'::regclass and conname like 'fee_is_%';`, {}, db);

before(() => {
  if (!PG) return;
  if (isRoot && spawnSync("id", ["-u", "postgres"]).status !== 0) {
    skipReason = "no postgres user to run the server as";
    return;
  }
  dir = mkdtempSync(join(tmpdir(), "mcpg-"));
  chmodSync(dir, 0o755);
  if (isRoot) {
    const uid = Number(execFileSync("id", ["-u", "postgres"], { encoding: "utf8" }).trim());
    const gid = Number(execFileSync("id", ["-g", "postgres"], { encoding: "utf8" }).trim());
    chownSync(dir, uid, gid);
  }
  let r = run(join(PG, "initdb"), ["-D", join(dir, "data"), "-A", "trust", "-U", "postgres", "--no-sync"]);
  if (r.status !== 0) {
    skipReason = `initdb failed: ${r.stderr.slice(0, 200)}`;
    return;
  }
  r = run(join(PG, "pg_ctl"), ["-D", join(dir, "data"), "-o", `-k ${dir} -c listen_addresses='' -c fsync=off`, "-l", join(dir, "log"), "-w", "start"]);
  if (r.status !== 0) {
    skipReason = `pg_ctl failed: ${r.stderr.slice(0, 200)}`;
    return;
  }
  for (const f of ["sql/supabase-shim.sql", "../adapters/sql/schema.sql"]) {
    const dest = join(dir, f.split("/").pop());
    copyFileSync(join(here, f), dest);
    chmodSync(dest, 0o644);
    const out = run(join(PG, "psql"), ["-h", dir, "-U", "postgres", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-c", "set client_min_messages = warning", "-f", dest]);
    if (out.status !== 0) throw new Error(`loading ${f} failed: ${out.stderr}`);
  }
});

after(() => {
  if (!dir) return;
  run(join(PG, "pg_ctl"), ["-D", join(dir, "data"), "-m", "immediate", "stop"]);
  rmSync(dir, { recursive: true, force: true });
});

/** A stand-in for PostgREST: checks what the adapter sends, then runs the function as service_role. */
function fakePostgrest() {
  const calls = [];
  async function fetchFn(url, init) {
    const u = new URL(url);
    const m = /^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(u.pathname);
    assert.equal(u.origin, "https://project.supabase.test");
    assert.ok(m, `rpc path ${u.pathname}`);
    assert.equal(init.method, "POST");
    assert.equal(init.headers.apikey, SERVICE_KEY);
    assert.equal(init.headers.Authorization, undefined, "a non-JWT secret key goes in apikey only");
    assert.equal(init.headers["Content-Profile"], "mc_api");
    assert.equal(init.redirect, "manual");
    const body = JSON.parse(init.body);
    assert.deepEqual(Object.keys(body), ["p"]);
    calls.push(m[1]);
    const r = psql(`set role service_role;\nselect mc_api.${m[1]}(:'p'::jsonb);\n`, { p: JSON.stringify(body.p) });
    if (r.status !== 0) {
      const code = /ERROR: {2}([^\n]*)/.exec(r.stderr);
      return new Response(JSON.stringify({ code: "P0001", message: code ? code[1] : "error" }), { status: 400 });
    }
    const out = r.stdout.trim();
    return new Response(out === "" ? "null" : out, { status: 200, headers: { "content-type": "application/json" } });
  }
  return { fetchFn, calls };
}

function pgHarness(t, opts = {}) {
  const pr = fakePostgrest();
  const store = createSupabaseStore({ url: "https://project.supabase.test", serviceRoleKey: SERVICE_KEY, fetchFn: pr.fetchFn });
  store.seedUser = (id, { email, emailConfirmed = true }) => {
    sqlOk(`insert into auth.users (id, email, email_confirmed_at) values (:'id', :'email', ${emailConfirmed ? "now()" : "null"});`, { id, email });
  };
  // A live sign-in session, as Supabase Auth keeps in auth.sessions.
  store.seedSession = (userId, sessionId) => {
    sqlOk(`insert into auth.sessions (id, user_id) values (:'s', :'u');`, { s: sessionId, u: userId });
  };
  const clock = { now: () => Date.now(), advance: () => assert.fail("no fake time on the Postgres run") };
  const h = createHarness(t, { store, clock, ...opts });
  return { h, pr, store };
}

const maybe = (name, fn) => test(name, (t) => (skipReason ? t.skip(skipReason) : fn(t)));

maybe("sql.full_flow: setup, sale, replayed webhook, download, refund and sales list work on Postgres", async (t) => {
  const { h, store, pr } = pgHarness(t);
  const seller = await h.seller("pgs");
  const product = await h.product(seller, { priceCents: 1999 });
  assert.equal(product.feeCents, 60);
  const buyer = h.user("pgb");
  const co = await h.checkout(buyer, product.id);
  assert.equal(co.status, 201, co.text);
  const again = await h.checkout(buyer, product.id);
  assert.equal(again.status, 200, "the open order is reused");
  const order = await store.getOrder(co.json.orderId);
  const payment = h.fake.createPayment(order.whopCheckoutId);
  const ev = await h.webhook("payment.succeeded", { id: payment.id }, { id: "msg_pg00000000000001" });
  assert.equal(ev.status, 200, ev.text);
  const replay = await h.webhook("payment.succeeded", { id: payment.id }, { id: "msg_pg00000000000001" });
  assert.equal(replay.status, 200);
  const other = await h.webhook("payment.succeeded", { id: payment.id }, { id: "msg_pg00000000000002" });
  assert.equal(other.status, 200);
  assert.equal(sqlOk(`select count(*) from mc_private.entitlements where order_id = :'o';`, { o: co.json.orderId }), "1");
  assert.equal(sqlOk(`select count(*) from mc_private.audit_log where action = 'entitlement.granted' and subject_id = :'o';`, { o: co.json.orderId }), "1");
  const dl = await h.req("POST", `/v1/orders/${co.json.orderId}/download`, { user: buyer });
  assert.equal(dl.status, 200, dl.text);
  assert.equal((await store.getOrder(co.json.orderId)).feeSeenCents, 60);

  const key = h.newIdem();
  const rf = await h.req("POST", `/v1/sales/${co.json.orderId}/refund`, { user: seller, body: { amountCents: 500 }, idem: key });
  assert.equal(rf.status, 202, rf.text);
  const rf2 = await h.req("POST", `/v1/sales/${co.json.orderId}/refund`, { user: seller, body: { amountCents: 500 }, idem: key });
  assert.equal(rf2.headers.get("idempotent-replayed"), "true");
  const rf3 = await h.req("POST", `/v1/sales/${co.json.orderId}/refund`, { user: seller, body: { amountCents: 600 }, idem: key });
  assert.equal(rf3.json.error.code, "idempotency_key_reused");
  assert.equal(h.fake.callsTo("refundPayment").length, 1);

  // A sale made in Whop, then the list with a page size of 1 walks both kinds of rows.
  const ext = h.fake.createExternalPayment(seller.bizId, 4500);
  await h.webhook("payment.succeeded", { id: ext.id });
  const p1 = await h.req("GET", "/v1/sales?status=all&limit=1", { user: seller });
  assert.equal(p1.status, 200, p1.text);
  assert.equal(p1.json.sales.length, 1);
  assert.ok(p1.json.nextCursor);
  const p2 = await h.req("GET", `/v1/sales?status=all&limit=1&cursor=${p1.json.nextCursor}`, { user: seller });
  assert.equal(p2.json.sales.length, 1);
  assert.equal(p2.json.nextCursor, null);
  assert.deepEqual(new Set([p1.json.sales[0].source, p2.json.sales[0].source]), new Set(["app", "whop"]));

  assert.deepEqual(await store.verifyAuditChain(), { ok: true, brokenAt: null, rows: Number(sqlOk("select count(*) from mc_private.audit_log;")) });
  assert.ok(pr.calls.includes("apply_payment_state") && pr.calls.includes("idem_begin") && pr.calls.includes("rate_hit"));
});

maybe("sql.idor: another seller's ids return nothing from the SQL functions either", async (t) => {
  const { h } = pgHarness(t);
  const a = await h.seller("pga");
  const b = await h.seller("pgc");
  const pb = await h.product(b);
  for (const [method, path, body] of [
    ["PATCH", `/v1/products/${pb.id}`, { title: "mine" }],
    ["POST", `/v1/products/${pb.id}/pause`],
    ["POST", `/v1/products/${pb.id}/file-download`],
  ]) {
    const r = await h.req(method, path, { user: a, body });
    assert.equal(r.status, 404, `${method} ${path}`);
  }
  assert.equal(sqlOk(`select title || '/' || status from mc_private.products where id = :'id';`, { id: pb.id }), "Braid care basics/active");
});

maybe("sql.constraints: the 3% fee, the US$9 minimum and buyer-is-not-seller hold even for direct writes", async () => {
  const s = randomUUID();
  const b = randomUUID();
  const pid = randomUUID();
  sqlOk(`insert into auth.users (id, email, email_confirmed_at) values (:'s', 's@x.test', now()), (:'b', 'b@x.test', now());
         set role service_role;
         select mc_api.begin_seller_create(jsonb_build_object('userId', :'s'));
         select mc_api.create_product(jsonb_build_object('id', :'pid', 'sellerUserId', :'s', 'title', 'T', 'priceCents', 2000));`, { s, b, pid });
  const order = (fee, buyer = b, price = 2000) =>
    psql(`set role service_role; select mc_api.create_order(jsonb_build_object('row', jsonb_build_object('id', gen_random_uuid(), 'productId', :'pid', 'sellerUserId', :'s', 'buyerUserId', :'buyer', 'priceCents', ${price}, 'feeCents', ${fee}, 'expiresAt', now() + interval '1 day')));`, { pid, s, buyer });
  assert.equal(order(60).status, 0);
  let r = order(0);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /fee_is_3_percent/);
  r = order(59);
  assert.match(r.stderr, /fee_is_3_percent/);
  r = order(160); // the old 8% fee is refused now
  assert.match(r.stderr, /fee_is_3_percent/);
  r = order(60, s);
  assert.match(r.stderr, /buyer_is_not_seller/);
  r = order(27, b, 899);
  assert.notEqual(r.status, 0);
  r = psql(`set role service_role; select mc_api.create_product(jsonb_build_object('id', gen_random_uuid(), 'sellerUserId', :'s', 'title', 'T', 'priceCents', 899));`, { s });
  assert.match(r.stderr, /price_cents_check/);
  r = psql(`set role service_role; select mc_api.set_pending_file_key(jsonb_build_object('sellerUserId', :'s', 'productId', :'pid', 'key', :'k'));`, { s, pid, k: `${b}/${pid}/${"a".repeat(32)}` });
  assert.match(r.stderr, /pending_key_in_seller_folder/, "a file key outside the seller's own folder is refused");
});

maybe("sql.audit_append_only: no role can update, delete or truncate the audit log; the chain verifies", async () => {
  sqlOk(`set role service_role; select mc_api.append_audit('{"entry":{"actorType":"system","action":"test.row","details":{"n":1}}}');`);
  let r = psql("set role service_role; update mc_private.audit_log set details = '{}';");
  assert.match(r.stderr, /permission denied/);
  r = psql("set role service_role; delete from mc_private.audit_log;");
  assert.match(r.stderr, /permission denied/);
  r = psql("update mc_private.audit_log set details = '{}';");
  assert.match(r.stderr, /append-only/, "even the owner is stopped by the trigger");
  r = psql("delete from mc_private.audit_log;");
  assert.match(r.stderr, /append-only/);
  r = psql("truncate mc_private.audit_log;");
  assert.match(r.stderr, /append-only/);
  const v = JSON.parse(sqlOk("set role service_role; select mc_api.verify_audit_chain('{}');"));
  assert.equal(v.ok, true);
  // Inserting with a forged hash or id does not stick: the trigger recomputes both.
  sqlOk(`set role service_role; insert into mc_private.audit_log (id, actor_type, action, row_hash) values (999999, 'system', 'forged', '\\x01');`);
  const last = sqlOk("select id || ':' || encode(row_hash, 'hex') from mc_private.audit_log order by id desc limit 1;");
  assert.ok(!last.startsWith("999999:") && !last.endsWith(":01"));
  assert.equal(JSON.parse(sqlOk("set role service_role; select mc_api.verify_audit_chain('{}');")).ok, true);
});

maybe("sql.anon_and_authenticated_are_denied: no function, schema or table is reachable with the public keys", async () => {
  for (const role of ["anon", "authenticated"]) {
    for (const stmt of [
      "select mc_api.get_seller('{}'::jsonb);",
      "select mc_api.apply_payment_state('{}'::jsonb);",
      "select mc_api.get_user_contact('{}'::jsonb);",
      "select mc_api.get_session_status('{}'::jsonb);",
      "select * from mc_private.sellers;",
      "select * from mc_private.audit_log;",
      "insert into mc_private.processed_events values ('x','y',repeat('a',64),'applied',now());",
      "select mc_private.audit('{}'::jsonb);",
    ]) {
      const r = psql(`set role ${role}; ${stmt}`);
      assert.notEqual(r.status, 0, `${role}: ${stmt}`);
      assert.match(r.stderr, /permission denied/, `${role}: ${stmt}`);
    }
  }
  // Nothing was created in public.
  assert.equal(sqlOk("select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public';"), "0");
  assert.equal(sqlOk("select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public';"), "0");
  // Every table has RLS enabled and forced.
  assert.equal(sqlOk("select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'mc_private' and c.relkind = 'r' and not (c.relrowsecurity and c.relforcerowsecurity);"), "0");
  // Only get_session_status and get_user_contact are security definer (each reads one row of auth.*).
  assert.equal(sqlOk("select string_agg(proname, ',' order by proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('mc_api','mc_private') and prosecdef;"), "get_session_status,get_user_contact");
});

maybe("sql.rls_defence_in_depth: if the schema were exposed by mistake, a signed-in user sees only their own rows and writes nothing", async () => {
  const a = randomUUID();
  const b = randomUUID();
  sqlOk(`insert into auth.users (id, email, email_confirmed_at) values (:'a', 'a@x.test', now()), (:'b', 'b@x.test', now());
         set role service_role;
         select mc_api.begin_seller_create(jsonb_build_object('userId', :'a'));
         select mc_api.begin_seller_create(jsonb_build_object('userId', :'b'));`, { a, b });
  // Simulate the mistake inside a transaction that is rolled back.
  const r = psql(`begin;
    grant usage on schema mc_private to authenticated;
    grant select, insert, update, delete on mc_private.sellers to authenticated;
    set local role authenticated;
    select set_config('request.jwt.claim.sub', :'a', true);
    select count(*) || ':' || string_agg(user_id::text, ',') from mc_private.sellers;
    update mc_private.sellers set can_withdraw = true;
    select count(*) from mc_private.sellers where can_withdraw;
    rollback;`, { a });
  assert.equal(r.status, 0, r.stderr);
  const lines = r.stdout.trim().split("\n").filter(Boolean);
  assert.ok(lines.includes(`1:${a}`), `only the caller's own row is visible: ${lines}`);
  assert.equal(lines.at(-1), "0", "no write policy: the update touched nothing");
});

// ---- Security regression contract (the same attacks as test/security-*.test.js, on the real SQL) ---------

async function pgSale(h, priceCents = 2000) {
  const seller = await h.seller("pgsec");
  const product = await h.product(seller, { priceCents });
  const buyer = h.user("pgbuy");
  const co = await h.checkout(buyer, product.id);
  assert.equal(co.status, 201, co.text);
  return { seller, buyer, order: await h.store.getOrder(co.json.orderId), orderId: co.json.orderId };
}

maybe("sql.security.PAY-4: a full refund of a total with tax on top is applied and revokes (no constraint error, no endless 503)", async (t) => {
  const { h, store } = pgHarness(t);
  const { buyer, order, orderId } = await pgSale(h);
  const p = h.fake.createPayment(order.whopCheckoutId, { overrides: { total: h.fake.money(2150) } });
  const ok = await h.webhook("payment.succeeded", { id: p.id });
  assert.equal(ok.status, 200, ok.text);
  assert.equal((await store.getEntitlement(buyer.id, orderId)).state, "active");
  h.fake.updatePayment(p.id, { substatus: "refunded", refunded_amount: h.fake.money(2150), refundable: false });
  const r = await h.webhook("refund.created", { id: "rfnd_tax1", status: "succeeded", payment: { id: p.id } }, { id: "msg_refundtax000000001" });
  assert.equal(r.status, 200, r.text);
  const o = await store.getOrder(orderId);
  assert.equal(o.status, "refunded");
  assert.equal(o.whopTotalCents, 2150);
  assert.equal(o.whopRefundedCents, 2150);
  assert.ok(o.refundedCents <= o.priceCents);
  assert.equal((await store.getEntitlement(buyer.id, orderId)).state, "revoked");
  const dl = await h.req("POST", `/v1/orders/${orderId}/download`, { user: buyer });
  assert.notEqual(dl.status, 200);
});

maybe("sql.security.PAY-3: a stale payment.succeeded re-read never overwrites a newer refund on the real SQL store", async (t) => {
  const g = gates();
  const { h, store } = pgHarness(t, { fetchWrap: g.wrap });
  const { buyer, order, orderId } = await pgSale(h);
  const p = h.fake.createPayment(order.whopCheckoutId);
  const hold = g.gate((url, init) => url.endsWith(`/payments/${p.id}`) && isGet(init));
  const A = h.webhook("payment.succeeded", { id: p.id });
  await hold.reached;
  h.fake.updatePayment(p.id, { substatus: "refunded", refunded_amount: h.fake.money(2000), refundable: false });
  const B = await h.webhook("refund.created", { id: "rfnd_sql1", status: "succeeded", payment: { id: p.id } });
  assert.equal(B.status, 200, B.text);
  hold.release();
  const a = await A;
  assert.ok(a.status === 200 || a.status === 503, a.text);
  const o = await store.getOrder(orderId);
  assert.equal(o.status, "refunded");
  const ent = await store.getEntitlement(buyer.id, orderId);
  assert.ok(ent === null || ent.state === "revoked", JSON.stringify(ent));
  // Revoked is final in SQL too.
  h.fake.updatePayment(p.id, { substatus: "succeeded", refunded_amount: h.fake.money(0), refundable: true });
  await h.webhook("dispute.updated", { id: "dspt_sql", payment: { id: p.id } });
  const after = await store.getEntitlement(buyer.id, orderId);
  assert.ok(after === null || after.state === "revoked");
});

maybe("sql.security.PAY-7_9: a declined attempt does not pin the order; one open refund per sale", async (t) => {
  const { h, store } = pgHarness(t);
  const { seller, buyer, order, orderId } = await pgSale(h);
  const declined = h.fake.createPayment(order.whopCheckoutId, { status: "open", substatus: "failed" });
  await h.webhook("payment.failed", { id: declined.id });
  assert.equal((await store.getOrder(orderId)).whopPaymentId, null);
  const good = h.fake.createPayment(order.whopCheckoutId);
  await h.webhook("payment.succeeded", { id: good.id });
  assert.equal((await store.getEntitlement(buyer.id, orderId)).state, "active");
  const first = await h.req("POST", `/v1/sales/${orderId}/refund`, { user: seller, body: { amountCents: 500 }, idem: h.newIdem() });
  assert.equal(first.status, 202, first.text);
  const second = await h.req("POST", `/v1/sales/${orderId}/refund`, { user: seller, body: { amountCents: 500 }, idem: h.newIdem() });
  assert.equal(second.status, 409, second.text);
  assert.equal(second.json.error.code, "refund_in_progress");
  assert.equal(h.fake.callsTo("refundPayment").length, 1);
});

maybe("sql.security.AUTHZ-2: the onboarding lease and the never-re-point rule hold in SQL", async (t) => {
  const { h, store } = pgHarness(t);
  const u = h.user("pglease");
  const a = randomUUID();
  const b = randomUUID();
  const now = Date.now();
  assert.equal(await store.beginSellerCreate(u.id, { country: "JM", leaseId: a, nowMs: now, leaseSeconds: 60 }), "claimed");
  assert.equal(await store.beginSellerCreate(u.id, { country: "JM", leaseId: b, nowMs: now, leaseSeconds: 60 }), "in_progress");
  assert.equal(await store.markSellerConflict(u.id, b), false, "only the lease holder may mark a conflict");
  await store.releaseSellerLease(u.id, a);
  assert.equal(await store.beginSellerCreate(u.id, { country: "JM", leaseId: b, nowMs: now, leaseSeconds: 60 }), "claimed");
  const linked = await store.setSellerAccount(u.id, "biz_PgFirst000001");
  assert.equal(linked.whopAccountId, "biz_PgFirst000001");
  assert.equal(await store.setSellerAccount(u.id, "biz_PgSecond00001"), null);
  assert.equal((await store.getSeller(u.id)).whopAccountId, "biz_PgFirst000001");
  assert.equal(await store.beginSellerCreate(u.id, { country: "JM", leaseId: randomUUID(), nowMs: now, leaseSeconds: 60 }), "exists");
});

maybe("sql.security.AUTHZ-5: a revoked or expired session and a banned or deleted user are refused by the SQL check", async (t) => {
  const { h } = pgHarness(t);
  const u = h.user("pgsess");
  assert.equal((await h.req("GET", "/v1/seller", { user: u })).status, 200);
  sqlOk(`update auth.sessions set not_after = now() - interval '1 second' where user_id = :'u';`, { u: u.id });
  assert.equal((await h.req("GET", "/v1/seller", { user: u })).status, 401);
  const banned = h.user("pgban");
  sqlOk(`update auth.users set banned_until = now() + interval '1 hour' where id = :'u';`, { u: banned.id });
  assert.equal((await h.req("GET", "/v1/seller", { user: banned })).status, 401);
  const gone = h.user("pggone");
  sqlOk(`update auth.users set deleted_at = now() where id = :'u';`, { u: gone.id });
  assert.equal((await h.req("GET", "/v1/seller", { user: gone })).status, 401);
  const signedOut = h.user("pgout");
  sqlOk(`delete from auth.sessions where user_id = :'u';`, { u: signedOut.id });
  assert.equal((await h.req("GET", "/v1/seller", { user: signedOut })).status, 401);
});

maybe("sql.security.PAY-1: a promo payment never unlocks; a low fee holds the file; a second paid payment is refunded", async (t) => {
  const { h, store } = pgHarness(t);
  const { buyer, order, orderId } = await pgSale(h);
  const promo = h.fake.createPayment(order.whopCheckoutId, { overrides: { total: h.fake.money(0), promo_code_id: "promo_HundredPercentOff" } });
  await h.webhook("payment.succeeded", { id: promo.id });
  assert.equal(await store.getEntitlement(buyer.id, orderId), null);
  const low = h.fake.createPayment(order.whopCheckoutId);
  h.fake.state.payments.get(low.id).__fee_override = { id: "apfee_low", amount: 0.5, amount_captured: 0.5, amount_refunded: 0, currency: "usd", created_at: low.created_at };
  await h.webhook("payment.succeeded", { id: low.id });
  assert.equal((await store.getEntitlement(buyer.id, orderId)).state, "paused");
  assert.equal(sqlOk(`select count(*) from mc_private.audit_log where action = 'entitlement.paused' and subject_id = :'o';`, { o: orderId }), "1");
  const dup = h.fake.createPayment(order.whopCheckoutId);
  const r = await h.webhook("payment.succeeded", { id: dup.id });
  assert.equal(r.status, 200, r.text);
  assert.equal(h.fake.callsTo("refundPayment").at(-1).headers["idempotency-key"], `mc:refund-dup:v1:${dup.id}`);
  assert.equal((await store.getOrder(orderId)).whopPaymentId, low.id);
});

maybe("sql.fee_migration: running the file again swaps an earlier database's 8% check for the 3% one, and never half-way", async () => {
  const s = randomUUID();
  const b = randomUUID();
  const pid = randomUUID();
  sqlOk(`insert into auth.users (id, email, email_confirmed_at) values (:'s', 'mig-s@x.test', now()), (:'b', 'mig-b@x.test', now());
         set role service_role;
         select mc_api.begin_seller_create(jsonb_build_object('userId', :'s'));
         select mc_api.create_product(jsonb_build_object('id', :'pid', 'sellerUserId', :'s', 'title', 'T', 'priceCents', 2000));`, { s, b, pid });
  const checks = () => feeChecks();
  const rerun = () => runFile(join(dir, "schema.sql"));
  assert.equal(checks(), "fee_is_3_percent:true");
  // A table as the earlier file made it: the 8% check (NOT VALID only because this database already holds 3% orders),
  // with one order saved at 8% at the very moment the fee changed (midnight, 17 December 2026, Jamaica time). An 8%
  // sale from before that moment is kept (sql.fee_migration_old_file); one from then on is not allowed.
  const oldOrder = randomUUID();
  sqlOk(`alter table mc_private.orders drop constraint fee_is_3_percent;
         alter table mc_private.orders add constraint fee_is_8_percent check (fee_cents = (price_cents * 8 + 50) / 100) not valid;
         insert into mc_private.orders (id, product_id, seller_user_id, buyer_user_id, price_cents, fee_cents, created_at, expires_at)
         values (:'o', :'pid', :'s', :'b', 2000, 160, timestamptz '2026-12-17 00:00:00-05', now() + interval '1 day');`, { o: oldOrder, pid, s, b });
  // With that 8% order there, the file stops at the error and changes nothing.
  let r = rerun();
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /fee_is_3_percent.*violated by some row/);
  assert.equal(checks(), "fee_is_8_percent:false");
  // Without it, the 8% check goes and the 3% one is added and validated.
  sqlOk(`delete from mc_private.orders where id = :'o';`, { o: oldOrder });
  r = rerun();
  assert.equal(r.status, 0, r.stderr);
  assert.equal(checks(), "fee_is_3_percent:true");
  // Running it once more changes nothing.
  r = rerun();
  assert.equal(r.status, 0, r.stderr);
  assert.equal(checks(), "fee_is_3_percent:true");
});

maybe("sql.fee_migration_old_file: a database made from the 8% file, holding a paid 8% sale, upgrades to 3% and keeps that sale", async () => {
  // A separate database built from the file exactly as it was before the fee change (test/sql/schema-before-fee-change.sql).
  const db = `mc_fee_old_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  sqlOk(`create database ${db};`);
  try {
    const oldFile = join(dir, "schema-before-fee-change.sql");
    copyFileSync(join(here, "sql", "schema-before-fee-change.sql"), oldFile);
    chmodSync(oldFile, 0o644);
    for (const f of [join(dir, "supabase-shim.sql"), oldFile]) {
      const r = runFile(f, db);
      assert.equal(r.status, 0, r.stderr);
    }
    assert.equal(feeChecks(db), "fee_is_8_percent:true");
    const s = randomUUID();
    const b = randomUUID();
    const pid = randomUUID();
    const o = randomUUID();
    // A real sale made at 8% before the change: an order (fee 160 on 2000) through the old mc_api.create_order,
    // paid, with the buyer's entitlement pointing at it.
    sqlOk(`insert into auth.users (id, email, email_confirmed_at) values (:'s', 'old-s@x.test', now()), (:'b', 'old-b@x.test', now());
           set role service_role;
           select mc_api.begin_seller_create(jsonb_build_object('userId', :'s'));
           select mc_api.create_product(jsonb_build_object('id', :'pid', 'sellerUserId', :'s', 'title', 'T', 'priceCents', 2000));
           select mc_api.create_order(jsonb_build_object('row', jsonb_build_object('id', :'o', 'productId', :'pid', 'sellerUserId', :'s',
             'buyerUserId', :'b', 'priceCents', 2000, 'feeCents', 160, 'expiresAt', now() + interval '1 day')));`, { s, b, pid, o }, db);
    sqlOk(`update mc_private.orders set status = 'paid', created_at = timestamptz '2026-12-10 12:00:00-05',
             paid_at = timestamptz '2026-12-10 12:03:00-05' where id = :'o';
           insert into mc_private.entitlements (order_id, buyer_user_id, product_id, state) values (:'o', :'b', :'pid', 'active');`, { o, b, pid }, db);

    // README step 4 on that database: exit 0, the 8% check is gone and the 3% one is added and fully checked.
    let r = runFile(join(dir, "schema.sql"), db);
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stderr, /ERROR/);
    assert.equal(feeChecks(db), "fee_is_3_percent:true");
    // The 8% sale is still there, still paid, its file still unlocked, and it reads back with the 8% it was charged.
    assert.equal(sqlOk(`select status || ' ' || fee_cents from mc_private.orders where id = :'o';`, { o }, db), "paid 160");
    assert.equal(sqlOk(`select state from mc_private.entitlements where order_id = :'o';`, { o }, db), "active");
    assert.equal(sqlOk(`set role service_role; select mc_api.get_sale_for_seller(jsonb_build_object('orderId', :'o', 'sellerUserId', :'s'))->>'feeCents';`, { o, s }, db), "160");

    // New orders: 3% only. An 8% fee is refused even when the caller sends an old createdAt (create_order ignores it).
    const order = (fee, extra = "") =>
      psql(`set role service_role; select mc_api.create_order(jsonb_build_object('row', jsonb_build_object('id', gen_random_uuid(), 'productId', :'pid',
              'sellerUserId', :'s', 'buyerUserId', :'b', 'priceCents', 2000, 'feeCents', ${fee}, 'expiresAt', now() + interval '1 day'${extra})));`, { pid, s, b }, db);
    r = order(160);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /fee_is_3_percent/);
    r = order(160, ", 'createdAt', '2026-12-01T00:00:00Z'");
    assert.match(r.stderr, /fee_is_3_percent/);
    r = order(60);
    assert.equal(r.status, 0, r.stderr);
    // Moving an old sale's date past the change is refused too: the check runs on every write.
    r = psql(`update mc_private.orders set created_at = now() where id = :'o';`, { o }, db);
    assert.match(r.stderr, /fee_is_3_percent/);

    // Running the file again changes nothing.
    r = runFile(join(dir, "schema.sql"), db);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(feeChecks(db), "fee_is_3_percent:true");
    assert.equal(sqlOk(`select count(*) from mc_private.orders;`, {}, db), "2");
  } finally {
    psql(`drop database if exists ${db} with (force);`);
  }
});

maybe("sql.sales_old_fee: the sales list shows each sale's own saved fee, 8% for a sale made before the change", async (t) => {
  const { h } = pgHarness(t);
  const seller = await h.seller("pgoldfee");
  const product = await h.product(seller, { priceCents: 2000 });
  const buyer = h.user("pgoldfeeb");
  const old = randomUUID();
  sqlOk(`insert into mc_private.orders (id, product_id, seller_user_id, buyer_user_id, price_cents, fee_cents, status, created_at, paid_at, expires_at)
         values (:'o', :'p', :'s', :'b', 2000, 160, 'paid', timestamptz '2026-12-10 12:00:00-05', timestamptz '2026-12-10 12:03:00-05',
                 timestamptz '2026-12-11 12:00:00-05');`, { o: old, p: product.id, s: seller.id, b: buyer.id });
  const co = await h.checkout(buyer, product.id);
  assert.equal(co.status, 201, co.text);
  await h.pay(co.json.orderId);
  const r = await h.req("GET", "/v1/sales?status=paid", { user: seller });
  assert.equal(r.status, 200, r.text);
  const byId = Object.fromEntries(r.json.sales.map((x) => [x.saleId, x]));
  assert.equal(byId[old].feeCents, 160);
  assert.equal(byId[old].sellerGetsBeforeWhopFeeCents, 1840);
  assert.equal(byId[co.json.orderId].feeCents, 60);
  assert.equal(byId[co.json.orderId].sellerGetsBeforeWhopFeeCents, 1940);
});
