// createApp(ports) -> { fetch(request, { clientIp }), tick() }
// The core is plain functions over ports (docs/DESIGN.md section 7). Entry points for Node, Supabase
// Edge Functions and Cloudflare Workers adapt their runtime to this one fetch handler.

import { ApiError } from "./http/errors.js";
import { readJsonBody } from "./http/body.js";
import {
  withSecurityHeaders, corsHeaders, preflightHeaders, preflightAllowed, jsonResponse, errorResponse,
} from "./http/headers.js";
import { matchRoute, normalisePath, pathExists } from "./router.js";
import { createRateLimiter } from "./ratelimit.js";
import { hmacSha256, toHex, utf8 } from "./crypto.js";
import { AuthError } from "./auth/jwt.js";
import { ipRateKey } from "./ip.js";
import { health } from "./handlers/health.js";
import { sellerCreate, sellerGet, sellerOnboardingLink, sellerPayoutsLink } from "./handlers/seller.js";
import {
  productsList, productsCreate, productsUpdate, productsPause, productsResume,
  productsFileUploadUrl, productsFileConfirm, productsFileDownload,
} from "./handlers/products.js";
import { checkoutsCreate, ordersGet, ordersDownload } from "./handlers/checkouts.js";
import { salesList, salesRefund } from "./handlers/sales.js";
import { whopWebhook } from "./webhooks/handle.js";
import { tick, runTick } from "./handlers/tick.js";

const HANDLERS = {
  health, sellerCreate, sellerGet, sellerOnboardingLink, sellerPayoutsLink,
  productsList, productsCreate, productsUpdate, productsPause, productsResume,
  productsFileUploadUrl, productsFileConfirm, productsFileDownload,
  checkoutsCreate, ordersGet, ordersDownload, salesList, salesRefund, whopWebhook, tick,
};

const MAX_URL = 2048;
// A step-up route accepts MFA (aal2) or a sign-in at most this long ago (docs/DESIGN.md section 9.2).
export const STEP_UP_MAX_AGE_S = 600;
const SKEW_S = 30;

/**
 * @param {{
 *   config: any, store: any, files: any,
 *   auth: { verify(h: string|null): Promise<{userId: string, aal: string, sessionId: string|null, authTime: number|null}> },
 *   whop: any, clock: { now(): number }, ids: { uuid(): string }, logger: any,
 *   limits?: object, mode?: "all"|"api"|"webhook"|"tick", tickRoute?: boolean
 * }} ports
 */
/** MFA, or a real sign-in (not a token refresh) within STEP_UP_MAX_AGE_S. */
export function freshEnough(user, nowMs) {
  if (user.aal === "aal2") return true;
  if (typeof user.authTime !== "number") return false;
  const age = Math.floor(nowMs / 1000) - user.authTime;
  return age <= STEP_UP_MAX_AGE_S && age >= -SKEW_S;
}

export function createApp(ports) {
  const { config, store, files, auth, whop, clock, ids, logger } = ports;
  const mode = ports.mode || "all";
  if (!["all", "api", "webhook", "tick"].includes(mode)) throw new Error("createApp: unknown mode");
  const routeOptions = {
    tickRoute: ports.tickRoute !== false,
    // One Supabase function per route group: "api" (user routes, gateway JWT check on), "webhook" and "tick"
    // (gateway check off, because Whop and the scheduler carry their own secrets). "all" is Node and Workers.
    only: { api: ["public", "user"], webhook: ["webhook"], tick: ["cron"] }[mode],
  };
  const rate = createRateLimiter({ store, clock, limits: ports.limits, logger });
  let ipKeyMaterial = null;

  async function ipKeyFor(ip) {
    if (!ipKeyMaterial) ipKeyMaterial = utf8(config.ipHashKey);
    return toHex(await hmacSha256(ipKeyMaterial, ipRateKey(ip))).slice(0, 32);
  }

  function baseCtx(requestId) {
    const ctx = { config, store, files, whop, clock, ids, logger, rate, requestId, user: null };
    ctx.audit = (action, subjectType, subjectId, details = {}) =>
      store.appendAudit({
        actorType: ctx.user ? "user" : "system",
        actorId: ctx.user ? ctx.user.userId : null,
        action,
        subjectType,
        subjectId,
        requestId,
        details,
      });
    return ctx;
  }

  async function handle(request, env, state) {
    if (request.url.length > MAX_URL) throw new ApiError("invalid_request");
    const url = new URL(request.url);
    const path = normalisePath(url, config.basePath);
    if (path === null) throw new ApiError("not_found");
    const origin = request.headers.get("origin");
    const ipKey = await ipKeyFor(env.clientIp);

    if (request.method === "OPTIONS") {
      state.kind = "preflight";
      const okPath = pathExists(path, { ...routeOptions, only: ["public", "user"].filter((k) => !routeOptions.only || routeOptions.only.includes(k)) });
      if (!origin || origin !== config.appOrigin || !okPath || !preflightAllowed(request)) throw new ApiError("forbidden");
      await rate.hit("ipAll", ipKey);
      const res = new Response(null, { status: 204 });
      preflightHeaders(res.headers, origin);
      state.preflight = true;
      return res;
    }

    const { route, params } = matchRoute(request.method, path, url.searchParams, routeOptions);
    state.route = route.name;
    state.kind = route.kind;
    if (route.kind === "public" || route.kind === "user") {
      // Strict CORS: a browser request from any other origin is refused outright.
      if (origin !== null) {
        if (origin !== config.appOrigin) throw new ApiError("forbidden");
        state.corsOrigin = origin;
      }
    }
    if (route.kind !== "webhook") await rate.hit("ipAll", ipKey);

    const ctx = baseCtx(state.requestId);
    Object.assign(ctx, {
      request, url, path, params, query: url.searchParams, ipKey, route,
      readJson: () => readJsonBody(request),
    });

    if (route.kind === "user") {
      await rate.blocked("authBlock", ipKey);
      try {
        ctx.user = await auth.verify(request.headers.get("authorization"));
      } catch (err) {
        if (err instanceof AuthError && err.reason === "jwks_unavailable") throw new ApiError("service_unavailable", { retryAfter: 30 });
        if (!(err instanceof AuthError)) throw err;
        logger.info("auth.rejected", { requestId: state.requestId, reason: err.reason });
        const within = await rate.count("authFail", ipKey);
        if (!within) await rate.block("authBlock", ipKey, rate.limits.authBlockSeconds);
        throw new ApiError("unauthenticated");
      }
      state.userId = ctx.user.userId;
      await rate.hit("userAll", ctx.user.userId);
      // A signature alone is not enough: the session must still exist (not signed out or revoked) and the
      // user must not be banned or deleted. This is a read from our own database, never from the token.
      const session = ctx.user.sessionId ? await store.getSessionStatus(ctx.user.userId, ctx.user.sessionId) : "missing";
      if (session !== "active") {
        logger.info("auth.rejected", { requestId: state.requestId, reason: `session_${session === "missing" ? "missing" : "inactive"}` });
        const within = await rate.count("authFail", ipKey);
        if (!within) await rate.block("authBlock", ipKey, rate.limits.authBlockSeconds);
        throw new ApiError("unauthenticated");
      }
      if (route.stepUp && !freshEnough(ctx.user, clock.now())) {
        logger.info("auth.step_up_required", { requestId: state.requestId, route: route.name });
        throw new ApiError("reauth_required");
      }
    }

    const result = await HANDLERS[route.name](ctx);
    const extra = result.replayed ? { "Idempotent-Replayed": "true" } : {};
    return jsonResponse(result.status, result.body, { ...(result.headers || {}), ...extra });
  }

  return {
    /**
     * @param {Request} request
     * @param {{ clientIp?: string }} [env] the client IP, taken by the entry point from the platform's own source
     */
    async fetch(request, env = {}) {
      const state = { requestId: ids.uuid(), route: null, kind: null, userId: null, corsOrigin: null };
      const started = clock.now();
      let response;
      try {
        response = await handle(request, env, state);
      } catch (err) {
        if (err instanceof ApiError) {
          response = errorResponse(err, state.requestId);
        } else {
          logger.error("request.failed", { requestId: state.requestId, route: state.route, err });
          response = errorResponse(new ApiError("internal_error"), state.requestId);
        }
      }
      withSecurityHeaders(response.headers, state.requestId);
      if (state.corsOrigin) corsHeaders(response.headers, state.corsOrigin);
      else if (state.kind === "public" || state.kind === "user" || state.kind === "preflight") {
        if (!state.preflight) response.headers.append("Vary", "Origin");
      }
      logger.info("request", {
        requestId: state.requestId,
        method: String(request.method).slice(0, 16),
        route: state.route,
        status: response.status,
        durationMs: clock.now() - started,
        userId: state.userId,
      });
      return response;
    },

    /** The scheduled job, for hosts whose cron calls the code directly (Cloudflare `scheduled`). */
    async tick() {
      const ctx = baseCtx(ids.uuid());
      return runTick(ctx);
    },
  };
}
