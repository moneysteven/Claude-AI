#!/usr/bin/env node
// Read-only live check of a Whop API key. It NEVER writes to Whop: every request is a GET, and the request
// function below cannot send anything else.
//
//   WHOP_API_KEY=... node scripts/whop-readonly-check.mjs           (or: npm run whop:check, which reads .env)
//
// Optional: WHOP_ENV=production|sandbox (default production), WHOP_PLATFORM_ACCOUNT_ID=biz_...
//
// It prints only HTTP status codes and non-secret fields: account id and title, the granted permission names,
// and the platform's fee settings for subaccount payments (the backstop markup is expected at Meet Conroy's
// FEE_PERCENT, 3%). The key itself is never printed.

import { readFileSync } from "node:fs";
import { API_VERSION_DATE, WHOP_BASE_URLS } from "../src/whop/client.js";
import { FEE_PERCENT, parseWhopMoney } from "../src/money.js";
import { createRedactor } from "../src/log.js";

// Every permission name in the pinned spec (written by scripts/dev/extract-openapi-subset.mjs). The check
// asks Whop about ALL of them, so a key granted anything beyond RUNTIME_PERMISSIONS is reported.
export const ALL_PERMISSION_ACTIONS = Object.freeze(
  JSON.parse(readFileSync(new URL("./whop-permission-actions.json", import.meta.url), "utf8")).actions,
);

// The runtime key's permissions (docs/DESIGN.md section 13). Every one must be granted.
export const RUNTIME_PERMISSIONS = [
  "company:create_child",
  "company:balance:read",
  "access_pass:create",
  "access_pass:update",
  "checkout_configuration:create",
  "checkout_configuration:delete",
  "payment:basic:read",
  "payment:manage",
];

// The most dangerous names, listed in the README for the owner. Every name outside RUNTIME_PERMISSIONS
// counts as "should not be on the runtime key", these and all the others.
export const DO_NOT_TICK = [
  "payment:charge", "company:update", "company:update_child_fees", "company:delete_child", "company:suspend_child",
  "developer:manage_webhook", "developer:manage_api_key", "identity:read", "identity:write",
  "payout:account:read", "payout:account:update", "payout:create_destination", "payout:delete_destination",
  "payout:destination:read", "payout:transfer:export", "payout:transfer:read", "payout:transfer_funds",
  "payout:update_destination", "payout:withdraw_funds", "payout:withdrawal:export", "payout:withdrawal:read",
  "member:basic:export", "member:basic:read", "member:email:read", "member:journey:read", "member:manage",
  "member:moderate", "member:payment_methods:manage", "member:payment_methods:read", "member:payment_methods:use",
  "member:phone:read", "member:reporting_line:update", "member:stats:export", "member:stats:read",
];

const BIZ_RE = /^biz_[A-Za-z0-9]{4,64}$/;

export function makeReader({ env, apiKey, fetchFn = (...a) => fetch(...a) }) {
  const base = WHOP_BASE_URLS[env];
  if (!base) throw new Error("WHOP_ENV must be production or sandbox");
  if (typeof apiKey !== "string" || apiKey.length < 8 || /\s/.test(apiKey)) throw new Error("WHOP_API_KEY is missing or malformed");
  /** GET only. There is no parameter for a method or a body. */
  return async function get(path, query = {}) {
    const url = new URL(base + path);
    for (const [k, v] of Object.entries(query)) url.searchParams.set(k, String(v));
    let res;
    try {
      res = await fetchFn(url.href, {
        method: "GET",
        headers: { Authorization: `Bearer ${apiKey}`, "Api-Version-Date": API_VERSION_DATE, Accept: "application/json", "User-Agent": "meet-conroy-server/1 (readonly-check)" },
        redirect: "manual",
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      return { status: 0, json: null };
    }
    let json = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    return { status: res.status, json };
  };
}

export async function runCheck({ env, apiKey, platformId, fetchFn, print = console.log }) {
  const redact = createRedactor([apiKey]);
  const out = (line) => print(redact(line));
  const get = makeReader({ env, apiKey, fetchFn });
  const result = { ok: true };

  out(`Whop read-only check (${env}, Api-Version-Date ${API_VERSION_DATE}). Nothing is written.`);

  // 1. Who does this key belong to?
  const me = await get("/accounts/me");
  out(`GET /accounts/me -> ${me.status}`);
  let biz = BIZ_RE.test(platformId || "") ? platformId : null;
  if (me.status === 200 && me.json) {
    const id = BIZ_RE.test(me.json.id || "") ? me.json.id : "(unexpected id)";
    const title = typeof me.json.title === "string" ? me.json.title.slice(0, 80) : "";
    out(`  id: ${id}`);
    out(`  title: ${title}`);
    if (!biz && BIZ_RE.test(me.json.id || "")) biz = me.json.id;
  } else if (me.status === 401) {
    out("  The key was not accepted (wrong key, revoked, or the other environment).");
    result.ok = false;
  } else if (me.status === 403) {
    out("  Expected for the runtime key: it has no company:basic:read. Set WHOP_PLATFORM_ACCOUNT_ID to continue.");
  }
  if (!biz) {
    out("No platform account id: set WHOP_PLATFORM_ACCOUNT_ID=biz_... and run again.");
    return { ...result, ok: false };
  }

  // 2. Which permissions does the key have on the platform account? Every name Whop defines is asked about.
  const actions = [...new Set([...RUNTIME_PERMISSIONS, ...DO_NOT_TICK, ...ALL_PERMISSION_ACTIONS])];
  let perms = await get("/permissions", { resource_id: biz, actions: actions.join(",") });
  out(`GET /permissions -> ${perms.status}`);
  let data = perms.status === 200 && perms.json && Array.isArray(perms.json.data) ? perms.json.data : null;
  if (!data && (perms.status === 414 || perms.status === 400)) {
    // The full list was too long for one URL: ask in batches instead.
    data = [];
    for (let i = 0; i < actions.length && data; i += 60) {
      perms = await get("/permissions", { resource_id: biz, actions: actions.slice(i, i + 60).join(",") });
      if (perms.status === 200 && perms.json && Array.isArray(perms.json.data)) data.push(...perms.json.data);
      else data = null;
    }
    out(`GET /permissions (in batches) -> ${data ? 200 : perms.status}`);
  }
  if (data) {
    const granted = new Set(data.filter((g) => g && g.granted === true && typeof g.action === "string").map((g) => g.action));
    const names = actions.filter((a) => granted.has(a));
    out(`  granted: ${names.length ? names.join(", ") : "(none)"}`);
    const missing = RUNTIME_PERMISSIONS.filter((a) => !granted.has(a));
    const extra = actions.filter((a) => !RUNTIME_PERMISSIONS.includes(a) && granted.has(a));
    // Names Whop granted that the pinned list does not have (a newer API): also "should not be there".
    const unasked = [...granted].filter((a) => !actions.includes(a)).slice(0, 20).map((a) => a.replace(/[^a-z0-9:_]/gi, "").slice(0, 64));
    if (unasked.length) out(`  granted names this check does not know: ${unasked.join(", ")}`);
    extra.push(...unasked);
    out(`  missing runtime permissions: ${missing.length ? missing.join(", ") : "none"}`);
    out(`  granted but should NOT be on the runtime key: ${extra.length ? extra.join(", ") : "none"}`);
    if (missing.includes("company:create_child")) out("  company:create_child is missing: Platforms may not be enabled on this account.");
    result.missing = missing;
    result.extra = extra;
    if (missing.length || extra.length) result.ok = false;
  } else {
    result.ok = false;
  }

  // 3. The platform's fee settings for subaccount payments (the backstop markup, expected at FEE_PERCENT = 3%).
  //    Not set is allowed (docs/OWNER-CHECKLIST.md 1.6); any other figure, such as the old 8%, needs attention.
  //    Its fixed part must be 0: Whop's own "+ US$0.30" is Whop's processing fee, not ours.
  const fees = await get(`/accounts/${encodeURIComponent(biz)}/fees`);
  out(`GET /accounts/{id}/fees -> ${fees.status}`);
  if (fees.status === 200 && fees.json) {
    const mode = typeof fees.json.subaccount_fee_mode === "string" ? fees.json.subaccount_fee_mode : "(not set)";
    out(`  subaccount_fee_mode: ${mode}`);
    const pay = fees.json.child_markups && fees.json.child_markups.payments;
    if (pay && typeof pay === "object") {
      const max = pay.maximum && typeof pay.maximum.percentage === "number" ? pay.maximum.percentage : "?";
      out(`  child_markups.payments: percentage ${pay.percentage}, adjustable ${pay.adjustable === true}, maximum percentage ${max}, source ${pay.source}`);
      // A percentage sent as plain decimal text ("3") is read as the number it spells.
      const pct = typeof pay.percentage === "string" && /^\d+(\.\d+)?$/.test(pay.percentage) ? Number(pay.percentage) : pay.percentage;
      result.backstopPercent = pct;
      if (pct === FEE_PERCENT) {
        out(`  backstop markup: ${FEE_PERCENT}%, matches Meet Conroy's fee`);
      } else if (pct === 0 || pct === null || pct === undefined) {
        out(`  backstop markup: not set (optional; the app's own ${FEE_PERCENT}% is on every app checkout)`);
      } else {
        out(`  backstop markup: ${String(pct).slice(0, 16)}% does not match Meet Conroy's ${FEE_PERCENT}% fee. Set it to ${FEE_PERCENT}% (docs/OWNER-CHECKLIST.md 1.6).`);
        result.ok = false;
      }
      let fixedCents = 0;
      try {
        fixedCents = pay.fixed == null ? 0 : parseWhopMoney(pay.fixed);
      } catch {
        fixedCents = null;
      }
      result.backstopFixedCents = fixedCents;
      if (fixedCents !== 0) {
        out("  backstop fixed markup is set; it must be 0 (Whop's US$0.30 is Whop's own fee, not ours). See docs/OWNER-CHECKLIST.md 1.6.");
        result.ok = false;
      }
    } else {
      out("  child_markups.payments: (not present)");
    }
  } else if (fees.status === 403) {
    out("  Expected for the runtime key (fees need company:basic:read or company:update_child_fees).");
  }

  out(result.ok ? "Result: OK" : "Result: needs attention (see above)");
  return result;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const env = process.env.WHOP_ENV || "production";
  try {
    const r = await runCheck({ env, apiKey: process.env.WHOP_API_KEY, platformId: process.env.WHOP_PLATFORM_ACCOUNT_ID });
    process.exitCode = r.ok ? 0 : 2;
  } catch (err) {
    console.error(err && err.message ? err.message : "check failed");
    process.exitCode = 1;
  }
}
