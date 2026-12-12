// The scheduled job (every 10 minutes). docs/DESIGN.md section 10, docs/API.md section 9.
// - expire open orders past expiresAt and delete their checkout links
// - reconcile created/waiting orders older than 15 minutes against Whop (display state only:
//   this job NEVER unlocks a file; only a verified payment.succeeded webhook can)
// - re-run fee checks that failed

import { ApiError } from "../http/errors.js";
import { secretEquals } from "../crypto.js";
import { derivePaymentState } from "../derive.js";
import { WhopError } from "../whop/client.js";
import { checkFee, paymentMismatches } from "../webhooks/handle.js";

const RECONCILE_AFTER_MS = 15 * 60 * 1000;
const BATCH = 50;

/** Runs the job. Used by POST /v1/internal/tick and by the Cloudflare `scheduled` handler. */
export async function runTick(ctx) {
  const now = ctx.clock.now();
  let expired = 0;
  let reconciled = 0;
  let feeChecked = 0;

  for (const order of await ctx.store.listExpirableOrders(new Date(now).toISOString(), BATCH)) {
    try {
      if (order.whopCheckoutId) {
        try {
          await ctx.whop.deleteCheckoutConfiguration(order.whopCheckoutId, { idempotencyKey: `mc:checkout-delete:v1:${ctx.ids.uuid()}` });
        } catch (err) {
          if (!(err instanceof WhopError && err.status === 404)) throw err;
        }
      }
      if (await ctx.store.expireOrder(order.id)) expired++;
    } catch (err) {
      ctx.logger.warn("tick.expire_failed", { requestId: ctx.requestId, orderId: order.id, err });
    }
  }

  for (const order of await ctx.store.listStaleOpenOrders(new Date(now - RECONCILE_AFTER_MS).toISOString(), BATCH)) {
    try {
      const seller = await ctx.store.getSeller(order.sellerUserId);
      const product = await ctx.store.getProduct(order.productId);
      if (!seller || !seller.whopAccountId || !product || !product.whopProductId || !order.whopCheckoutId) continue;
      const list = await ctx.whop.listPayments({
        accountId: seller.whopAccountId,
        productId: product.whopProductId,
        createdAfter: new Date(Date.parse(order.createdAt) - 60_000).toISOString(),
        first: 50,
      });
      const items = Array.isArray(list && list.data) ? list.data.filter((p) => p && p.checkout_configuration_id === order.whopCheckoutId) : [];
      for (const item of items) {
        const payment = await ctx.whop.retrievePayment(item.id);
        if (paymentMismatches(payment, order, seller).length) continue;
        const derived = derivePaymentState(payment);
        if (derived.entitlement === "active") {
          // Paid at Whop, but no verified webhook yet. Whop retries deliveries for about 3 days;
          // the unlock stays with the webhook. Show "waiting" and alert the owner.
          ctx.logger.alert("tick.paid_without_webhook", { requestId: ctx.requestId, orderId: order.id });
          if (await ctx.store.setOrderDisplayState(order.id, "waiting")) reconciled++;
        } else if (derived.orderState === "waiting" || derived.orderState === "failed") {
          if (await ctx.store.setOrderDisplayState(order.id, derived.orderState)) reconciled++;
        }
      }
    } catch (err) {
      ctx.logger.warn("tick.reconcile_failed", { requestId: ctx.requestId, orderId: order.id, err });
    }
  }

  for (const order of await ctx.store.listOrdersNeedingFeeCheck(20)) {
    try {
      const seller = await ctx.store.getSeller(order.sellerUserId);
      if (seller && seller.whopAccountId) {
        await checkFee(ctx, order, seller, { pathKind: "user" });
        feeChecked++;
      }
    } catch (err) {
      ctx.logger.warn("tick.fee_check_failed", { requestId: ctx.requestId, orderId: order.id, err });
    }
  }

  return { ok: true, expired, reconciled, feeChecked };
}

/** POST /v1/internal/tick — Authorization: Bearer <CRON_SECRET>, compared in constant time. */
export async function tick(ctx) {
  const auth = ctx.request.headers.get("authorization") || "";
  const m = /^Bearer (\S{32,512})$/.exec(auth);
  if (!m || !(await secretEquals(m[1], ctx.config.cronSecret))) {
    await ctx.rate.hit("authFail", ctx.ipKey);
    throw new ApiError("unauthenticated");
  }
  const result = await runTick(ctx);
  return { status: 200, body: { ok: true, expired: result.expired, reconciled: result.reconciled } };
}
