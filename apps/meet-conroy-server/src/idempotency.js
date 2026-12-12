// Our own Idempotency-Key handling (docs/DESIGN.md section 9.10).
// - required on POST /v1/seller, /v1/products, /v1/checkouts, /v1/sales/{id}/refund
// - 16-128 characters of [A-Za-z0-9_-]; scoped by user and route; kept 24 hours
// - same key + same body -> the stored response is replayed
// - same key + different body -> 422 idempotency_key_reused
// - still running -> 409 request_in_progress (a stale run over 60 s can be taken over)
// - only 2xx responses are stored; after an error the same key + same body may run again

import { ApiError } from "./http/errors.js";
import { sha256Hex } from "./crypto.js";
import { IDEMPOTENCY_KEY_RE } from "./validate.js";

export const IDEM_TTL_MS = 24 * 3600 * 1000;
export const IDEM_STALE_MS = 60 * 1000;

function canonical(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  return `{${Object.keys(value)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`)
    .join(",")}}`;
}

export function readIdempotencyKey(request) {
  const key = request.headers.get("idempotency-key");
  if (!key || !IDEMPOTENCY_KEY_RE.test(key)) throw new ApiError("idempotency_key_required");
  return key;
}

/**
 * Runs `fn(key)` at most once per (user, scope, key, body).
 * @returns {Promise<{status:number, body:any, replayed?: boolean}>}
 */
export async function withIdempotency({ store, clock, userId, scope, key, path, body }, fn) {
  const requestHash = await sha256Hex(`${scope}\n${path}\n${canonical(body)}`);
  const begin = await store.idemBegin(userId, scope, key, requestHash, clock.now(), IDEM_TTL_MS, IDEM_STALE_MS);
  if (begin.state === "replay") return { status: begin.status, body: begin.body, replayed: true };
  if (begin.state === "mismatch") throw new ApiError("idempotency_key_reused");
  if (begin.state === "in_progress") throw new ApiError("request_in_progress", { retryAfter: 2 });
  let result;
  try {
    result = await fn(key);
  } catch (err) {
    try {
      await store.idemRelease(userId, scope, key);
    } catch {
      // the stale-takeover rule recovers it
    }
    throw err;
  }
  if (result.status >= 200 && result.status < 300) await store.idemFinish(userId, scope, key, result.status, result.body);
  else await store.idemRelease(userId, scope, key);
  return result;
}
