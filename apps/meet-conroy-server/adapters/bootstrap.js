// Builds the app from environment variables for every runtime (Node, Supabase Edge Functions, Cloudflare
// Workers). The environment is read once, validated by loadConfig (which names bad variables, never values),
// and the secrets go only to the components that need them.

import { loadConfig, secretValues } from "../src/config.js";
import { createLogger } from "../src/log.js";
import { createJwtVerifier } from "../src/auth/jwt.js";
import { createWhopClient, createWhopTransport } from "../src/whop/client.js";
import { createApp } from "../src/app.js";
import { createSupabaseStore } from "./store-supabase.js";
import { createSupabaseFiles } from "./files-supabase.js";
import { createMemoryStore } from "./store-memory.js";
import { createMemoryFiles } from "./files-memory.js";
import { clientIpFromForwardedFor, normaliseIp } from "../src/ip.js";

// Hosted runtimes run many isolates with no shared memory, so the memory store would silently lose
// idempotency records, rate limits and processed webhook ids. It is refused there in every environment.
const HOSTED_RUNTIMES = new Set(["supabase", "cloudflare"]);

/**
 * @param {Record<string, string|undefined>} env
 * @param {{ mode?: "all"|"api"|"webhook"|"tick", tickRoute?: boolean, fetchFn?: typeof fetch, sink?: (line: string) => void,
 *           runtime?: "node"|"supabase"|"cloudflare", store?: object, files?: object }} [opts]
 *   `store` and `files` are prebuilt ports for tests; the deployed entry points never pass them.
 */
export function buildApp(env, opts = {}) {
  const config = loadConfig(env);
  if (config.store === "memory" && HOSTED_RUNTIMES.has(opts.runtime) && !opts.store) {
    throw new Error("Configuration is invalid or incomplete: STORE (memory is refused on a hosted runtime)");
  }
  const clock = { now: () => Date.now() };
  const logger = createLogger({ level: config.logLevel, secrets: secretValues(config), sink: opts.sink, clock });
  const fetchFn = opts.fetchFn || ((...a) => fetch(...a));

  const store = opts.store || (config.store === "memory"
    ? createMemoryStore({ clock, whopEnv: config.whopEnv })
    : createSupabaseStore({ url: config.supabaseUrl, serviceRoleKey: config.supabaseServiceRoleKey, fetchFn }));
  const files = opts.files || (config.store === "memory"
    ? createMemoryFiles({ clock, whopEnv: config.whopEnv })
    : createSupabaseFiles({ url: config.supabaseUrl, serviceRoleKey: config.supabaseServiceRoleKey, bucket: config.productFilesBucket, clock, fetchFn }));

  const auth = createJwtVerifier({
    mode: config.auth.mode,
    issuer: config.auth.issuer,
    audience: config.auth.audience,
    jwksUrl: config.auth.jwksUrl,
    jwtSecret: config.auth.jwtSecret,
    clock,
    fetchFn,
    logger,
  });
  const whop = createWhopClient(createWhopTransport({ env: config.whopEnv, apiKey: config.whopApiKey, fetchFn }));
  const app = createApp({
    config, store, files, auth, whop, clock, logger,
    ids: { uuid: () => crypto.randomUUID() },
    mode: opts.mode,
    tickRoute: opts.tickRoute,
  });
  const clientIp = (request) => clientIpFromHeaders(request, { source: config.clientIpSource, trustedHops: config.trustedProxyHops });
  return { app, config, logger, clientIp };
}

/**
 * The client IP for hosts that sit behind proxies (docs/DESIGN.md section 9.6).
 * - "x-forwarded-for" (default): the RIGHT-most public entry, after skipping `trustedHops` entries added by
 *   the operator's own proxies. Proxies append, so the left-most entries are whatever the client wrote.
 * - "cf-connecting-ip" / "x-real-ip": a single header the edge sets and overwrites on every request.
 * Anything malformed becomes "unknown".
 */
export function clientIpFromHeaders(request, { source = "x-forwarded-for", trustedHops = 0 } = {}) {
  if (source === "x-forwarded-for") return clientIpFromForwardedFor(request.headers.get("x-forwarded-for") || "", trustedHops);
  return normaliseIp(request.headers.get(source) || "") || "unknown";
}
