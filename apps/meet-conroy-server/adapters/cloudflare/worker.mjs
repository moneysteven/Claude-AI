// Cloudflare Workers entry point (second hosting target, docs/DESIGN.md section 10).
// - Secrets are set with `wrangler secret put NAME` (never in wrangler.toml).
// - The client IP comes from CF-Connecting-IP, which Cloudflare sets and clients cannot forge.
// - The 10-minute job runs from the Cron Trigger (scheduled), so the HTTP tick route is switched off.
// - STORE must be "supabase" (Workers have no shared memory between requests).

import { buildApp, clientIpFromHeaders } from "../bootstrap.js";

/**
 * @param {{ store?: object, files?: object }} [ports] prebuilt store and files, for tests only. The deployed
 *   Worker is the default export, which always builds them from the environment (STORE=supabase).
 */
export function createWorker(ports = {}) {
  let built = null;
  const app = (env) => {
    if (!built) built = buildApp(env, { tickRoute: false, runtime: "cloudflare", ...ports }).app;
    return built;
  };
  return {
    async fetch(request, env) {
      return app(env).fetch(request, { clientIp: clientIpFromHeaders(request, { source: "cf-connecting-ip" }) });
    },
    async scheduled(_event, env, ctx) {
      ctx.waitUntil(app(env).tick());
    },
  };
}

export default createWorker();
