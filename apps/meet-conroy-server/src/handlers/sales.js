// Sales and refunds. docs/API.md section 7, docs/DESIGN.md section 5.5.
// A sale is looked up WHERE seller_user_id = the caller. A buyer, or another seller, gets 404.

import { ApiError } from "../http/errors.js";
import { schemas, listQuery, UUID_RE, WHOP_ID_RE } from "../validate.js";
import { MoneyError, parseWhopMoney } from "../money.js";
import { deriveId } from "../crypto.js";
import { isDisputed } from "../derive.js";
import { withIdempotency, readIdempotencyKey } from "../idempotency.js";
import { decodeCursor, page } from "../cursor.js";
import { WhopError } from "../whop/client.js";
import { callWhop, mapWhopError, requireSeller } from "./common.js";

function saleView(item) {
  if (item.source === "whop") {
    const e = item.external;
    return {
      saleId: e.whopPaymentId,
      source: "whop",
      productId: null,
      productTitle: null,
      priceCents: e.totalCents,
      feeCents: null,
      sellerGetsBeforeWhopFeeCents: null,
      refundedCents: e.refundedCents,
      status: e.state,
      createdAt: e.createdAt,
      paidAt: e.paidAt || null,
      canRefund: false,
    };
  }
  const o = item.order;
  return {
    saleId: o.id,
    source: "app",
    productId: o.productId,
    productTitle: item.productTitle || null,
    priceCents: o.priceCents,
    // The fee this sale was actually charged (8% before 17 December 2026, 3% since), not today's rate.
    feeCents: o.feeCents,
    sellerGetsBeforeWhopFeeCents: o.priceCents - o.feeCents,
    refundedCents: o.refundedCents,
    status: o.status,
    createdAt: o.createdAt,
    paidAt: o.paidAt || null,
    canRefund: (o.status === "paid" || o.status === "partly_refunded") && o.refundedCents < o.priceCents && !!o.whopPaymentId,
  };
}

/** GET /v1/sales */
export async function salesList(ctx) {
  const q = listQuery(ctx.query, ["paid", "waiting", "refunded", "disputed", "all"]);
  await requireSeller(ctx);
  const result = await ctx.store.listSalesForSeller(ctx.user.userId, { status: q.status, limit: q.limit, after: decodeCursor(q.cursor) });
  const p = page(result, (x) => (x.source === "whop" ? [x.external.createdAt, x.external.whopPaymentId] : [x.order.createdAt, x.order.id]));
  return { status: 200, body: { sales: p.items.map(saleView), nextCursor: p.nextCursor } };
}

/** POST /v1/sales/{saleId}/refund — only the sale's seller; outcome arrives by webhook. */
export async function salesRefund(ctx) {
  await ctx.rate.hit("refunds", ctx.user.userId);
  const key = readIdempotencyKey(ctx.request);
  const input = schemas.refundCreate(await ctx.readJson());
  const sellerId = ctx.user.userId;
  const saleId = ctx.params.saleId;

  if (WHOP_ID_RE.pay.test(saleId)) {
    // A sale made directly in Whop: refunds happen in Whop. Someone else's ID is "not found".
    const ext = await ctx.store.getExternalPaymentForSeller(sellerId, saleId);
    if (!ext) throw new ApiError("not_found");
    throw new ApiError("refund_not_possible");
  }
  if (!UUID_RE.test(saleId)) throw new ApiError("not_found");
  const order = await ctx.store.getSaleForSeller(sellerId, saleId);
  if (!order) throw new ApiError("not_found");
  const seller = await ctx.store.getSeller(sellerId);
  if (!seller || !seller.whopAccountId) throw new ApiError("not_found");
  // A seller whose Whop account was removed (fraud, closure) cannot move money through the app.
  if (seller.state === "disconnected") throw new ApiError("seller_not_ready");

  return withIdempotency(
    { store: ctx.store, clock: ctx.clock, userId: sellerId, scope: "sales.refund", key, path: ctx.path, body: input },
    async (k) => {
      if (!(order.status === "paid" || order.status === "partly_refunded") || !order.whopPaymentId) {
        throw new ApiError("refund_not_possible");
      }
      const payment = await callWhop(ctx, () => ctx.whop.retrievePayment(order.whopPaymentId));
      if (!payment || payment.id !== order.whopPaymentId || payment.account_id !== seller.whopAccountId) {
        ctx.logger.alert("refund.payment_account_mismatch", { requestId: ctx.requestId, orderId: order.id });
        await ctx.audit("payment.mismatch", "order", order.id, { during: "refund" });
        throw new ApiError("refund_not_possible");
      }
      if (payment.refundable !== true || isDisputed(payment)) throw new ApiError("refund_not_possible");
      let remaining;
      try {
        const total = parseWhopMoney(payment.total, { currency: payment.currency });
        const refunded = parseWhopMoney(payment.refunded_amount, { currency: payment.currency }) || 0;
        remaining = total - refunded;
      } catch (err) {
        if (err instanceof MoneyError) throw new ApiError("refund_not_possible");
        throw err;
      }
      if (!(remaining > 0)) throw new ApiError("refund_not_possible");
      const amount = input.amountCents;
      if (amount !== undefined && amount > remaining) throw new ApiError("refund_amount_too_high");
      // A "partial" amount that covers everything left is a full refund.
      const partial = amount !== undefined && amount < remaining ? amount : null;

      // The sale is part of the derived id, so a key reused for another sale never finds this refund.
      const refundId = await deriveId("refund", sellerId, `${k}:${order.id}`);
      const created = await ctx.store.createRefund({ id: refundId, orderId: order.id, requestedBy: sellerId, amountCents: partial });
      // One open refund per sale: a double tap (two keys) cannot refund twice.
      if (created.outcome === "in_progress") throw new ApiError("refund_in_progress");
      const refund = created.refund;
      if (!refund || refund.orderId !== order.id) throw new ApiError("idempotency_key_reused");
      if (partial !== null && remaining > 0 && partial * 10 >= remaining * 9) {
        // Owner policy (docs/DESIGN.md 5.5): a partial refund keeps access. One that leaves almost nothing
        // is flagged so the owner can see a sale being moved off the platform.
        ctx.logger.alert("refund.nearly_full_partial", { requestId: ctx.requestId, orderId: order.id, amountCents: partial, remainingCents: remaining });
      }
      try {
        await ctx.whop.refundPayment(
          order.whopPaymentId,
          { partialAmountCents: partial, metadata: { mc_refund_id: refund.id, mc_order_id: order.id } },
          { idempotencyKey: `mc:refund:v1:${refund.id}` },
        );
      } catch (err) {
        // A clear "no" from Whop closes this refund so the seller can try again; an unclear failure (network,
        // timeout, 5xx) leaves it open: a retry with the same key reaches Whop with the same Idempotency-Key.
        if (err instanceof WhopError && err.status >= 400 && err.status < 500 && err.status !== 408 && err.status !== 409 && err.status !== 429) {
          await ctx.store.updateRefundState(refund.id, { state: "failed" });
        }
        throw mapWhopError(err, ctx);
      }
      await ctx.store.updateRefundState(refund.id, { state: "pending" });
      await ctx.audit("refund.requested", "order", order.id, { refundId: refund.id, amountCents: partial });
      return { status: 202, body: { refund: { id: refund.id, saleId: order.id, amountCents: partial, status: "requested" } } };
    },
  );
}
