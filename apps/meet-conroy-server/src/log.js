// JSON-lines logger that redacts every string before it is written (docs/DESIGN.md section 9.8).
// - exact values of every configured secret (Whop key, webhook secrets, Supabase key, cron secret, JWT secret)
// - patterns: "Bearer ...", apik_/ws_/whsec_/sb_secret_ tokens, anything shaped like a JWT
// - email addresses
// - values under keys that name credentials (authorization, apiKey, secret, token, password, cookie)
// Strings are truncated to 2 KB after redaction. Error objects are reduced to name, message and a
// redacted stack (server logs only; never sent to a client).

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const MAX_STRING = 2048;
const MAX_DEPTH = 6;
const SENSITIVE_KEY = /(authorization|api[-_]?key|secret|token|password|passwd|cookie|private[-_]?key|service[-_]?role)/i;

const PATTERNS = [
  [/Bearer\s+[^\s"',;]+/gi, "Bearer [REDACTED]"],
  [/\b(?:apik|whsec|sb_secret|sb_publishable|sk_live|sk_test|rk_live)_[A-Za-z0-9_+/=-]{4,}/g, "[REDACTED]"],
  [/\bws_[A-Za-z0-9_+/=-]{8,}/g, "[REDACTED]"],
  [/\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]*/g, "[REDACTED_JWT]"],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, "[REDACTED_EMAIL]"],
];

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Builds a redact(string) function for this set of secret values. */
export function createRedactor(secretValues = []) {
  const exact = [...new Set(secretValues.filter((v) => typeof v === "string" && v.length >= 6))]
    .sort((a, b) => b.length - a.length)
    .map((v) => new RegExp(escapeRegExp(v), "g"));
  return function redact(input) {
    let s = String(input);
    for (const re of exact) s = s.replace(re, "[REDACTED]");
    for (const [re, repl] of PATTERNS) s = s.replace(re, repl);
    if (s.length > MAX_STRING) s = s.slice(0, MAX_STRING) + "…[truncated]";
    return s;
  };
}

function scrub(value, redact, depth, seen) {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return redact(value);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "function" || typeof value === "symbol") return undefined;
  if (depth > MAX_DEPTH) return "[depth]";
  if (seen.has(value)) return "[circular]";
  seen.add(value);
  if (value instanceof Error) {
    const out = { name: redact(value.name), message: redact(value.message) };
    if (value.code !== undefined) out.code = redact(String(value.code));
    if (value.status !== undefined) out.status = value.status;
    if (value.operationId) out.operationId = redact(value.operationId);
    if (value.stack) out.stack = redact(value.stack.split("\n").slice(0, 8).join("\n"));
    if (value.cause) out.cause = scrub(value.cause, redact, depth + 1, seen);
    return out;
  }
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => scrub(v, redact, depth + 1, seen));
  if (value instanceof Uint8Array) return `[bytes ${value.length}]`;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    const key = redact(k);
    out[key] = SENSITIVE_KEY.test(k) ? "[REDACTED]" : scrub(v, redact, depth + 1, seen);
  }
  return out;
}

/**
 * @param {{ level?: string, secrets?: string[], sink?: (line: string) => void, clock?: { now(): number } }} opts
 */
export function createLogger({ level = "info", secrets = [], sink, clock } = {}) {
  const min = LEVELS[level] ?? LEVELS.info;
  const redact = createRedactor(secrets);
  const write = sink || ((line) => console.log(line));
  const now = () => (clock ? clock.now() : Date.now());
  function emit(lvl, msg, fields) {
    if (LEVELS[lvl] < min) return;
    let record;
    try {
      record = { time: new Date(now()).toISOString(), level: lvl, msg: redact(msg), ...scrub(fields || {}, redact, 0, new WeakSet()) };
    } catch {
      record = { time: new Date(now()).toISOString(), level: lvl, msg: "log_record_unserialisable" };
    }
    try {
      write(JSON.stringify(record));
    } catch {
      // Logging must never break a request.
    }
  }
  return {
    redact,
    debug: (msg, fields) => emit("debug", msg, fields),
    info: (msg, fields) => emit("info", msg, fields),
    warn: (msg, fields) => emit("warn", msg, fields),
    error: (msg, fields) => emit("error", msg, fields),
    /** An owner alert: logged at error level with alert: true, for the host's log-based alerting. */
    alert: (msg, fields) => emit("error", msg, { alert: true, ...(fields || {}) }),
  };
}
