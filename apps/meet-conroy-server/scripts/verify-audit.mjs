#!/usr/bin/env node
// Walks the audit log's hash chain in the database and reports the first broken link.
//
//   node --env-file=.env scripts/verify-audit.mjs
//
// Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. Read-only.

import { createSupabaseStore } from "../adapters/store-supabase.js";

try {
  const store = createSupabaseStore({ url: process.env.SUPABASE_URL, serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY });
  const r = await store.verifyAuditChain();
  console.log(r.ok ? `Audit chain OK (${r.rows} rows).` : `Audit chain BROKEN at row ${r.brokenAt} (${r.rows} rows checked).`);
  process.exitCode = r.ok ? 0 : 2;
} catch (err) {
  console.error(err && err.message ? err.message : "audit check failed");
  process.exitCode = 1;
}
