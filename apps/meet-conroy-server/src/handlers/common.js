// Shared handler helpers: response views, Whop error mapping, seller lookup.

import { ApiError } from "../http/errors.js";
import { CURRENCY, feeCents, sellerGetsBeforeWhopFeeCents } from "../money.js";
import { OPERATION_SCOPES, WhopError } from "../whop/client.js";

export function productView(p) {
  return {
    id: p.id,
    title: p.title,
    description: p.description,
    priceCents: p.priceCents,
    feeCents: feeCents(p.priceCents),
    sellerGetsBeforeWhopFeeCents: sellerGetsBeforeWhopFeeCents(p.priceCents),
    currency: CURRENCY,
    status: p.status,
    hasFile: !!p.fileKey,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export function sellerView(seller, status) {
  if (!seller || !seller.whopAccountId) {
    return { state: "not_set_up", canAcceptPayments: false, canWithdraw: false, requiredActions: [], checkedAt: null };
  }
  if (seller.state === "disconnected") {
    return { state: "disconnected", canAcceptPayments: false, canWithdraw: false, requiredActions: [], checkedAt: seller.statusCheckedAt || null };
  }
  const s = status || {
    verification: seller.verification,
    canAcceptPayments: seller.canAcceptPayments,
    canWithdraw: seller.canWithdraw,
    requiredActions: [],
  };
  return {
    state: s.verification,
    canAcceptPayments: !!s.canAcceptPayments,
    canWithdraw: !!s.canWithdraw,
    requiredActions: s.requiredActions || [],
    checkedAt: seller.statusCheckedAt || null,
  };
}

/** The caller's seller record with a Whop subaccount, or 409 seller_not_ready. */
export async function requireSeller(ctx) {
  const seller = await ctx.store.getSeller(ctx.user.userId);
  if (!seller || !seller.whopAccountId || seller.state === "disconnected") throw new ApiError("seller_not_ready");
  return seller;
}

/**
 * Maps a WhopError to the error a client sees (docs/DESIGN.md section 7.4). The upstream message only
 * goes to the redacting server log.
 */
export function mapWhopError(err, ctx, { conflictCode } = {}) {
  if (!(err instanceof WhopError)) return err;
  const fields = {
    requestId: ctx.requestId,
    operationId: err.operationId,
    status: err.status,
    type: err.type,
    whopRequestId: err.requestId,
    upstreamMessage: err.upstreamMessage,
  };
  if (err.status === 409 && conflictCode) {
    ctx.logger.warn("whop.conflict", fields);
    return new ApiError(conflictCode);
  }
  if (err.status === 401 || err.status === 403) {
    ctx.logger.alert("whop.permission_denied", { ...fields, neededScope: OPERATION_SCOPES[err.operationId] || null });
    return new ApiError("upstream_unavailable", { retryAfter: 60 });
  }
  if (err.network || err.status === 429 || err.status >= 500 || err.status === 408 || err.type === "deadline" || err.type === "rate_limited") {
    ctx.logger.warn("whop.unavailable", fields);
    return new ApiError("upstream_unavailable", { retryAfter: Math.min(Math.max(err.retryAfter || 30, 5), 300) });
  }
  ctx.logger.alert("whop.rejected", fields);
  return new ApiError("upstream_rejected");
}

/** Wraps a Whop call so a WhopError becomes the right ApiError. */
export async function callWhop(ctx, fn, opts) {
  try {
    return await fn();
  } catch (err) {
    throw mapWhopError(err, ctx, opts);
  }
}

export function iso(ms) {
  return new Date(ms).toISOString();
}
