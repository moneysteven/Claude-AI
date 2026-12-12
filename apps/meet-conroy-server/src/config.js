// Reads and validates the server's configuration (names in .env.example, meanings in docs/DESIGN.md
// section 10). On a problem it throws ConfigError listing the variable NAMES that are wrong.
// It never prints, logs or returns a value.

import { WHOP_ID_RE } from "./validate.js";

export class ConfigError extends Error {
  constructor(names) {
    super(`Configuration is invalid or incomplete: ${names.join(", ")}`);
    this.name = "ConfigError";
    this.names = names;
  }
}

function httpsOrigin(value) {
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password || u.search || u.hash) return null;
    if (u.pathname !== "/" && u.pathname !== "") return null;
    if (value.endsWith("/")) return null;
    return u.origin;
  } catch {
    return null;
  }
}

function httpsUrl(value) {
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password || u.hash) return null;
    return u;
  } catch {
    return null;
  }
}

const WHITESPACE = /\s/;
// Values copied from an example file or a tutorial. A real secret never contains these.
const PLACEHOLDER = /(change[-_ ]?(this|me)|replace[-_ ]?me|placeholder|example|your[-_ ]|xxxx|<|>|dummy|secret[-_ ]?here|password)/i;
// Test values (the repo's tests use "..._not_real") must never reach production.
const TEST_VALUE = /(not[-_]?real|fake|^test[-_])/i;
const CLIENT_IP_SOURCES = ["x-forwarded-for", "cf-connecting-ip", "x-real-ip"];

/** A secret we choose ourselves: long enough, not a placeholder, not one character repeated. */
function weakSecret(value, production) {
  if (PLACEHOLDER.test(value)) return true;
  if (production && TEST_VALUE.test(value)) return true;
  return new Set(value).size < 10;
}

/**
 * @param {Record<string, string|undefined>} env
 * @returns {Readonly<object>}
 */
export function loadConfig(env) {
  const bad = [];
  const get = (name) => {
    const v = env[name];
    return typeof v === "string" ? v.trim() : "";
  };

  const appOrigin = httpsOrigin(get("APP_ORIGIN"));
  if (!appOrigin) bad.push("APP_ORIGIN");

  const basePath = get("BASE_PATH");
  if (basePath && !/^(\/[A-Za-z0-9_-]+)+$/.test(basePath)) bad.push("BASE_PATH");

  const whopEnv = get("WHOP_ENV");
  if (whopEnv !== "production" && whopEnv !== "sandbox") bad.push("WHOP_ENV");

  const whopApiKey = get("WHOP_API_KEY");
  if (whopApiKey.length < 8 || whopApiKey.length > 512 || WHITESPACE.test(whopApiKey)) bad.push("WHOP_API_KEY");

  const platformAccountId = get("WHOP_PLATFORM_ACCOUNT_ID");
  if (!WHOP_ID_RE.biz.test(platformAccountId)) bad.push("WHOP_PLATFORM_ACCOUNT_ID");

  const production = whopEnv === "production";
  const webhookSecret = get("WHOP_WEBHOOK_SECRET");
  if (webhookSecret.length < 16 || WHITESPACE.test(webhookSecret) || weakSecret(webhookSecret, production)) bad.push("WHOP_WEBHOOK_SECRET");
  const webhookSecretNext = get("WHOP_WEBHOOK_SECRET_NEXT");
  if (webhookSecretNext && (webhookSecretNext.length < 16 || WHITESPACE.test(webhookSecretNext) || weakSecret(webhookSecretNext, production))) {
    bad.push("WHOP_WEBHOOK_SECRET_NEXT");
  }

  const authMode = get("AUTH_MODE") || "jwks";
  if (authMode !== "jwks" && authMode !== "hs256") bad.push("AUTH_MODE");
  const issuer = httpsUrl(get("AUTH_ISSUER"));
  if (!issuer) bad.push("AUTH_ISSUER");
  const audience = get("AUTH_AUDIENCE");
  if (!audience || audience.length > 200) bad.push("AUTH_AUDIENCE");
  let jwksUrl = "";
  let jwtSecret = "";
  if (authMode === "jwks") {
    const u = httpsUrl(get("AUTH_JWKS_URL"));
    if (!u || !issuer || u.host !== issuer.host) bad.push("AUTH_JWKS_URL");
    else jwksUrl = u.href;
  } else {
    jwtSecret = get("AUTH_JWT_SECRET");
    if (new TextEncoder().encode(jwtSecret).length < 32 || weakSecret(jwtSecret, production)) bad.push("AUTH_JWT_SECRET");
  }

  const store = get("STORE") || "supabase";
  if (store !== "supabase" && store !== "memory") bad.push("STORE");
  if (store === "memory" && whopEnv === "production") bad.push("STORE");

  let supabaseUrl = "";
  const supabaseServiceRoleKey = get("SUPABASE_SERVICE_ROLE_KEY");
  const productFilesBucket = get("PRODUCT_FILES_BUCKET") || "product-files";
  if (store === "supabase") {
    const u = httpsUrl(get("SUPABASE_URL"));
    if (!u || (u.pathname !== "/" && u.pathname !== "")) bad.push("SUPABASE_URL");
    else supabaseUrl = u.origin;
    if (supabaseServiceRoleKey.length < 20 || WHITESPACE.test(supabaseServiceRoleKey)) bad.push("SUPABASE_SERVICE_ROLE_KEY");
    // The same rule as adapters/files-supabase.js, so a name that passes here also works there.
    if (!/^[a-z0-9][a-z0-9-]{1,62}$/.test(productFilesBucket)) bad.push("PRODUCT_FILES_BUCKET");
  }

  const cronSecret = get("CRON_SECRET");
  if (cronSecret.length < 32 || WHITESPACE.test(cronSecret) || weakSecret(cronSecret, production)) bad.push("CRON_SECRET");

  const ipHashKey = get("IP_HASH_KEY");
  if (ipHashKey.length < 32 || weakSecret(ipHashKey, production)) bad.push("IP_HASH_KEY");

  // Every secret must be different: one leaked value must never open a second door.
  const named = [
    ["WHOP_API_KEY", whopApiKey], ["WHOP_WEBHOOK_SECRET", webhookSecret], ["WHOP_WEBHOOK_SECRET_NEXT", webhookSecretNext],
    ["SUPABASE_SERVICE_ROLE_KEY", store === "supabase" ? supabaseServiceRoleKey : ""], ["CRON_SECRET", cronSecret],
    ["AUTH_JWT_SECRET", jwtSecret], ["IP_HASH_KEY", ipHashKey],
  ].filter(([, v]) => v);
  for (let i = 0; i < named.length; i++) {
    for (let j = 0; j < i; j++) if (named[i][1] === named[j][1]) bad.push(`${named[i][0]} (must differ from ${named[j][0]})`);
  }

  const logLevel = get("LOG_LEVEL") || "info";
  if (!["debug", "info", "warn", "error"].includes(logLevel)) bad.push("LOG_LEVEL");
  // Debug logs carry more request detail than production needs.
  if (logLevel === "debug" && production) bad.push("LOG_LEVEL (debug is refused in production)");

  // Where the client IP comes from (docs/DESIGN.md section 9.6). Read by the entry points.
  const clientIpSource = (get("CLIENT_IP_SOURCE") || "x-forwarded-for").toLowerCase();
  if (!CLIENT_IP_SOURCES.includes(clientIpSource)) bad.push("CLIENT_IP_SOURCE");
  const hopsRaw = get("TRUSTED_PROXY_HOPS") || "0";
  const trustedProxyHops = /^[0-5]$/.test(hopsRaw) ? Number(hopsRaw) : -1;
  if (trustedProxyHops < 0) bad.push("TRUSTED_PROXY_HOPS");

  // The setup key must never be configured on the server.
  if (get("WHOP_SETUP_API_KEY")) bad.push("WHOP_SETUP_API_KEY (must not be set on the server)");

  if (bad.length) throw new ConfigError([...new Set(bad)]);

  const config = {
    appOrigin,
    basePath,
    whopEnv,
    whopApiKey,
    platformAccountId,
    webhookSecrets: Object.freeze(webhookSecretNext ? [webhookSecret, webhookSecretNext] : [webhookSecret]),
    // AUTH_ISSUER is compared exactly as written (minus surrounding whitespace).
    auth: Object.freeze({ mode: authMode, issuer: get("AUTH_ISSUER"), audience, jwksUrl, jwtSecret }),
    store,
    supabaseUrl,
    supabaseServiceRoleKey,
    productFilesBucket,
    cronSecret,
    ipHashKey,
    logLevel,
    clientIpSource,
    trustedProxyHops,
  };
  return Object.freeze(config);
}

/** Every configured secret value, for the logger's exact-value redaction. */
export function secretValues(config) {
  return [
    config.whopApiKey,
    ...config.webhookSecrets,
    config.supabaseServiceRoleKey,
    config.cronSecret,
    config.auth.jwtSecret,
    config.ipHashKey,
  ].filter(Boolean);
}
