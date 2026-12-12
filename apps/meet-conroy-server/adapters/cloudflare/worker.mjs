// Cloudflare Workers entry point (second hosting target, docs/DESIGN.md section 10).
// - Secrets are set with `wrangler secret put NAME` (never in wrangler.toml).
// - The client IP comes from CF-Connecting-IP, which Cloudflare sets and clients cannot forge.
// - The 10-minute job runs from the Cron Trigger (scheduled), so the HTTP tick route is switched off.
// - STORE must be "supabase" (Workers have no shared memory between requests).

import { buildApp } from "../bootstrap.js";

let built = null;

function app(env) {
  if (!built) built = buildApp(env, { tickRoute: false }).app;
  return built;
}

export default {
  async fetch(request, env) {
    return app(env).fetch(request, { clientIp: request.headers.get("cf-connecting-ip") || "unknown" });
  },
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(app(env).tick());
  },
};
