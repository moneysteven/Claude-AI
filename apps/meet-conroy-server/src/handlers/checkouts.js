// Buying. docs/API.md section 6, docs/DESIGN.md sections 5.3 and 5.4.
// The client sends only { productId }. Price, fee, seller account and URLs are decided here.
// Order state is changed ONLY by verified Whop webhooks; nothing in this file can unlock a file.

import { ApiError } from "../http/errors.js";
import { schemas, emptyBody, isWhopId } from "../validate.js";
import { CURRENCY, feeCents } from "../money.js";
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
      const orderId = await deriveId("order", buyerId, k);
      let order = await ctx.store.getOrder(orderId);
      let status = 201;
      if (order && order.buyerUserId !== buyerId) throw new ApiError("not_found");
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

      const config = await callWhop(ctx, () =>
        ctx.whop.createCheckoutConfiguration(
          {
            accountId: seller.whopAccountId,
            productId: product.whopProductId,
            title: product.title,
            priceCents: order.priceCents,
            feeCents: order.feeCents,
            redirectUrl: `${ctx.config.appOrigin}/whop/return?order=${order.id}`,
            metadata: { mc_order_id: order.id, mc_product_id: product.id },
          },
          { idempotencyKey: `mc:checkout:v1:${order.id}` },
        ),
      );
      if (!config || !isWhopId("ch", config.id) || !isWhopUrl(config.purchase_url) || config.account_id !== seller.whopAccountId) {
        ctx.logger.alert("whop.bad_checkout_configuration", { requestId: ctx.requestId, operationId: "createCheckoutConfiguration" });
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
      return { status, body: checkoutBody(order, config.purchase_url) };
    },
  );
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
