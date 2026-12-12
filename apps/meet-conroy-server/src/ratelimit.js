// Fixed-window rate limits kept in the Store (docs/DESIGN.md section 9.6). Every 429 carries Retry-After.
// If the rate-limit store fails, requests fail closed with 503.

import { ApiError } from "./http/errors.js";

/** [limit, windowSeconds] */
export const DEFAULT_LIMITS = Object.freeze({
  ipAll: [300, 300],
  authFail: [20, 600],
  authBlockSeconds: 900,
  userAll: [120, 60],
  sellerCreate: [5, 3600],
  sellerRead: [60, 60],
  links: [20, 3600],
  uploads: [20, 3600],
  productsWrite: [60, 3600],
  checkouts: [20, 600],
  downloads: [30, 600],
  refunds: [10, 3600],
  webhookIp: [1200, 60],
  webhookBadSig: [30, 600],
  webhookBlockSeconds: 900,
  webhookRejectAudit: [1, 60], // at most one webhook.rejected audit row per IP per minute
});

export function createRateLimiter({ store, clock, limits = DEFAULT_LIMITS, logger }) {
  const L = { ...DEFAULT_LIMITS, ...limits };

  async function safe(fn) {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof ApiError) throw err;
      if (logger) logger.error("ratelimit.store_failed", { err });
      throw new ApiError("service_unavailable", { retryAfter: 30 });
    }
  }

  return {
    limits: L,
    /** Counts one hit; throws 429 when over the limit. */
    async hit(name, subject) {
      const [limit, windowSeconds] = L[name];
      const res = await safe(() => store.rateHit(`${name}:${subject}`, windowSeconds, limit, clock.now()));
      if (!res.allowed) throw new ApiError("rate_limited", { retryAfter: res.retryAfterSeconds || windowSeconds });
    },
    /** Counts one hit without throwing; returns whether it is still within the limit. */
    async count(name, subject) {
      const [limit, windowSeconds] = L[name];
      const res = await safe(() => store.rateHit(`${name}:${subject}`, windowSeconds, limit, clock.now()));
      return res.allowed;
    },
    async blocked(name, subject) {
      const retry = await safe(() => store.blockGet(`${name}:${subject}`, clock.now()));
      if (retry > 0) throw new ApiError("rate_limited", { retryAfter: retry });
    },
    async block(name, subject, seconds) {
      await safe(() => store.blockSet(`${name}:${subject}`, clock.now() + seconds * 1000));
    },
  };
}
