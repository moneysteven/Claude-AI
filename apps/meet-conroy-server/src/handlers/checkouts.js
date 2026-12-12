// Buying. docs/API.md section 6, docs/DESIGN.md sections 5.3 and 5.4.
// The client sends only { productId }. Price, fee, seller account and URLs are decided here.
// Order state is changed ONLY by verified Whop webhooks; nothing in this file can unlock a file.

import { ApiError } from "../http/errors.js";
import { schemas, emptyBody, isWhopId } from "../validate.js";
import { CURRENCY, feeCents } from "../money.js";
import { deleteOpenCheckouts } from "./products.js";
import { deriveId } from "../crypto.js";
import { withIdempotency, readIdempotencyKey } from "../idempotency.js";
import { isWhopUrl } from "../whop/client.js";
import { callWhop, iso } from "./common.js";

const ORDER_TTL_MS = 24 * 3600 * 1000;
const REUSE_WINDOW_MS = 3600 * 1000;
const DOWNLOAD_TTL_SECONDS = 60;

function checkoutBody(order, purchaseUrl) {
  return {
    orderId: order.id,
    checkoutConfigurationId: order.whopCheckoutId,
    purchaseUrl,
    priceCents: order.priceCents,
    currency: CURRENCY,
    expiresAt: order.expiresAt,
  };
}

/** POST /v1/checkouts — one order, one Whop checkout link, with the 8% fee on it. */
export async function checkoutsCreate(ctx) {
  await ctx.rate.hit("checkouts", ctx.user.userId);
  const key = readIdempotencyKey(ctx.request);
  const input = schemas.checkoutCreate(await ctx.readJson());
  const buyerId = ctx.user.userId;
  return withIdempotency(
    { store: ctx.store, clock: ctx.clock, userId: buyerId, scope: "checkouts.create", key, path: ctx.path, body: input },
    async (k) => {
      const product = await ctx.store.getProduct(input.productId);
      if (!product) throw new ApiError("not_found");
      if (product.sellerUserId === buyerId) throw new ApiError("cannot_buy_own_product");
      if (product.status !== "active") throw new ApiError("product_paused");
      if (!product.fileKey || !product.whopProductId) throw new ApiError("product_not_ready");
      const seller = await ctx.store.getSeller(product.sellerUserId);
      if (!seller || !seller.whopAccountId || seller.state !== "active" || !seller.canAcceptPayments) throw new ApiError("seller_not_ready");
      const owned = await ctx.store.getEntitlementForProduct(buyerId, product.id);
      if (owned && owned.state !== "revoked") throw new ApiError("already_owned");

      const now = ctx.clock.now();
      // The product is part of the derived id, so a key reused for another product never finds this order.
      const orderId = await deriveId("order", buyerId, `${k}:${product.id}`);
      let order = await ctx.store.getOrder(orderId);
      let status = 201;
      if (order && order.buyerUserId !== buyerId) throw new ApiError("not_found");
      if (order) {
        // An order found by the key must be this exact purchase, still open, at today's price. Otherwise the
        // client is reusing an old key (for example after the 24-hour idempotency record has gone).
        const reusable = order.productId === product.id && order.sellerUserId === product.sellerUserId &&
          (order.status === "created" || order.status === "failed") && order.expiresAt > iso(now) && order.priceCents === product.priceCents;
        if (!reusable) throw new ApiError("idempotency_key_reused");
      }
      if (!order) {
        const open = await ctx.store.findOpenOrder(buyerId, product.id, product.priceCents, iso(now - REUSE_WINDOW_MS), iso(now));
        if (open && open.whopCheckoutId && open.purchaseUrl) {
          return { status: 200, body: checkoutBody(open, open.purchaseUrl) };
        }
        order = await ctx.store.createOrder({
          id: orderId,
          productId: product.id,
          sellerUserId: product.sellerUserId,
          buyerUserId: buyerId,
          priceCents: product.priceCents,
          feeCents: feeCents(product.priceCents),
          expiresAt: iso(now + ORDER_TTL_MS),
        });
      }
      if (order.whopCheckoutId && order.purchaseUrl) return { status, body: checkoutBody(order, order.purchaseUrl) };

      // Everything sent to Whop comes from this order and its own product and seller rows.
      const config = await callWhop(ctx, () =>
        ctx.whop.createCheckoutConfiguration(
          {
            accountId: seller.whopAccountId,
            productId: product.whopProductId,
            title: product.title,
            priceCents: order.priceCents,
            feeCents: order.feeCents,
            redirectUrl: `${ctx.config.appOrigin}/whop/return?order=${order.id}`,
            metadata: { mc_order_id: order.id, mc_product_id: order.productId },
          },
          { idempotencyKey: `mc:checkout:v1:${order.id}` },
        ),
      );
      if (!config || !isWhopId("ch", config.id) || !isWhopUrl(config.purchase_url) || config.account_id !== seller.whopAccountId) {
        ctx.logger.alert("whop.bad_checkout_configuration", { requestId: ctx.requestId, operationId: "createCheckoutConfiguration" });
        throw new ApiError("upstream_rejected");
      }
      // The plan Whop attached must be exactly what we asked for: one-time, hidden, buy now, our price, no
      // trial, no renewal. Anything else is deleted and never shown to a buyer.
      const problems = checkoutVariantProblems(config, order.priceCents);
      if (problems.length) {
        ctx.logger.alert("whop.checkout_variant_mismatch", { requestId: ctx.requestId, operationId: "createCheckoutConfiguration", problems });
        try {
          await ctx.whop.deleteCheckoutConfiguration(config.id, { idempotencyKey: `mc:checkout-delete:v1:${ctx.ids.uuid()}` });
        } catch (err) {
          ctx.logger.alert("whop.checkout_delete_failed", { requestId: ctx.requestId, operationId: "deleteCheckoutConfiguration", err });
        }
        await ctx.audit("checkout.rejected", "order", order.id, { problems });
        throw new ApiError("upstream_rejected");
      }
      const variantId = config.variant && isWhopId("plan", config.variant.id) ? config.variant.id : null;
      order = await ctx.store.setOrderCheckout(order.id, config.id, variantId, config.purchase_url);
      await ctx.audit("checkout.created", "order", order.id, {
        productId: product.id,
        priceCents: order.priceCents,
        feeCents: order.feeCents,
        whopCheckoutId: config.id,
      });
      // If the seller changed the price or paused the product while this link was being made, the link is
      // closed at once (the price-change path may have run before this order had a link to close).
      const latest = await ctx.store.getProduct(product.id);
      if (!latest || latest.status !== "active" || latest.priceCents !== order.priceCents) {
        await deleteOpenCheckouts(ctx, product.id);
        throw new ApiError(latest && latest.status !== "active" ? "product_paused" : "request_in_progress");
      }
      return { status, body: checkoutBody(order, config.purchase_url) };
    },
  );
}

/** What is wrong with the plan Whop attached to a new checkout configuration (empty = all good). */
export function checkoutVariantProblems(config, priceCents) {
  const v = config && config.variant;
  if (!v || typeof v !== "object") return ["variant"];
  const problems = [];
  if (config.mode !== undefined && config.mode !== "payment") problems.push("mode");
  if (v.billing_type !== "one_time") problems.push("billing_type");
  if (typeof v.initial_price !== "number" || Math.round(v.initial_price * 100) !== priceCents) problems.push("initial_price");
  if (!(v.trial_period_days === null || v.trial_period_days === undefined || v.trial_period_days === 0)) problems.push("trial_period_days");
  if (!(v.renewal_price === null || v.renewal_price === undefined || v.renewal_price === 0)) problems.push("renewal_price");
  if (v.release_method !== "buy_now") problems.push("release_method");
  if (v.visibility !== "hidden") problems.push("visibility");
  if (v.currency !== undefined && v.currency !== null && v.currency !== "usd") problems.push("currency");
  return problems;
}

async function ownOrder(ctx) {
  const order = await ctx.store.getOrderForBuyer(ctx.user.userId, ctx.params.orderId);
  if (!order) throw new ApiError("not_found");
  return order;
}

/** GET /v1/orders/{orderId} — status from our records only. */
export async function ordersGet(ctx) {
  const order = await ownOrder(ctx);
  const product = await ctx.store.getProduct(order.productId);
  const ent = await ctx.store.getEntitlement(ctx.user.userId, order.id);
  return {
    status: 200,
    body: {
      order: {
        id: order.id,
        productId: order.productId,
        productTitle: product ? product.title : null,
        status: order.status,
        priceCents: order.priceCents,
        currency: CURRENCY,
        paidAt: order.paidAt || null,
        canDownload: !!(ent && ent.state === "active" && product && product.fileKey),
      },
    },
  };
}

/** POST /v1/orders/{orderId}/download — 60-second link, only while the entitlement is active. */
export async function ordersDownload(ctx) {
  await ctx.rate.hit("downloads", ctx.user.userId);
  emptyBody(await ctx.readJson());
  const order = await ownOrder(ctx);
  const ent = await ctx.store.getEntitlement(ctx.user.userId, order.id);
  if (!ent || ent.state === "paused") throw new ApiError("download_locked");
  if (ent.state !== "active") throw new ApiError("download_unavailable");
  const product = await ctx.store.getProduct(order.productId);
  if (!product || !product.fileKey) throw new ApiError("download_unavailable");
  const link = await ctx.files.createDownloadUrl(product.fileKey, DOWNLOAD_TTL_SECONDS);
  return { status: 200, body: { url: link.url, expiresAt: link.expiresAt } };
}
