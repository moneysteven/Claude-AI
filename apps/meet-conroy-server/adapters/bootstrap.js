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

/**
 * @param {Record<string, string|undefined>} env
 * @param {{ mode?: "all"|"api"|"webhook"|"tick", tickRoute?: boolean, fetchFn?: typeof fetch, sink?: (line: string) => void }} [opts]
 */
export function buildApp(env, opts = {}) {
  const config = loadConfig(env);
  const clock = { now: () => Date.now() };
  const logger = createLogger({ level: config.logLevel, secrets: secretValues(config), sink: opts.sink, clock });
  const fetchFn = opts.fetchFn || ((...a) => fetch(...a));

  const store = config.store === "memory"
    ? createMemoryStore({ clock, whopEnv: config.whopEnv })
    : createSupabaseStore({ url: config.supabaseUrl, serviceRoleKey: config.supabaseServiceRoleKey, fetchFn });
  const files = config.store === "memory"
    ? createMemoryFiles({ clock, whopEnv: config.whopEnv })
    : createSupabaseFiles({ url: config.supabaseUrl, serviceRoleKey: config.supabaseServiceRoleKey, bucket: config.productFilesBucket, clock, fetchFn });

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
  return { app, config, logger };
}

/** The client IP from the first X-Forwarded-For entry, as set by Supabase's edge (docs/DESIGN.md 9.6). */
export function firstForwardedFor(request) {
  const raw = request.headers.get("x-forwarded-for") || "";
  const first = raw.split(",")[0].trim();
  return /^[0-9A-Fa-f:.]{2,45}$/.test(first) ? first : "unknown";
}
