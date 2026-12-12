// Product endpoints. docs/API.md section 5, docs/DESIGN.md section 5.2.
// Every lookup is scoped by the verified user ID: another seller's product is "not found".
// The price lives only in our database; Whop gets it on each checkout.

import { ApiError } from "../http/errors.js";
import { schemas, emptyBody, isWhopId, listQuery } from "../validate.js";
import { feeCents } from "../money.js";
import { deriveId, randomHex } from "../crypto.js";
import { withIdempotency, readIdempotencyKey } from "../idempotency.js";
import { decodeCursor, page } from "../cursor.js";
import { WhopError } from "../whop/client.js";
import { callWhop, productView, requireSeller, mapWhopError } from "./common.js";

const DOWNLOAD_TTL_SECONDS = 60;

async function ownProduct(ctx) {
  const product = await ctx.store.getProductForSeller(ctx.user.userId, ctx.params.productId);
  if (!product) throw new ApiError("not_found");
  return product;
}

async function ensureWhopProduct(ctx, seller, product) {
  if (product.whopProductId) return product;
  const created = await callWhop(ctx, () =>
    ctx.whop.createProduct(
      { accountId: seller.whopAccountId, title: product.title, description: product.description },
      { idempotencyKey: `mc:product:v1:${product.id}` },
    ),
  );
  if (!created || !isWhopId("prod", created.id)) {
    ctx.logger.alert("whop.bad_product_id", { requestId: ctx.requestId, operationId: "createProduct" });
    throw new ApiError("upstream_rejected");
  }
  return ctx.store.setWhopProductId(product.id, created.id);
}

/** GET /v1/products */
export async function productsList(ctx) {
  const q = listQuery(ctx.query, ["active", "paused", "all"]);
  await requireSeller(ctx);
  const result = await ctx.store.listProductsForSeller(ctx.user.userId, { status: q.status, limit: q.limit, after: decodeCursor(q.cursor) });
  const p = page(result, (x) => [x.createdAt, x.id]);
  return { status: 200, body: { products: p.items.map(productView), nextCursor: p.nextCursor } };
}

/** POST /v1/products */
export async function productsCreate(ctx) {
  await ctx.rate.hit("productsWrite", ctx.user.userId);
  const key = readIdempotencyKey(ctx.request);
  const input = schemas.productCreate(await ctx.readJson());
  const seller = await requireSeller(ctx);
  return withIdempotency(
    { store: ctx.store, clock: ctx.clock, userId: ctx.user.userId, scope: "products.create", key, path: ctx.path, body: input },
    async (k) => {
      const productId = await deriveId("product", ctx.user.userId, k);
      let product = await ctx.store.createProduct({
        id: productId,
        sellerUserId: ctx.user.userId,
        title: input.title,
        description: input.description || "",
        priceCents: input.priceCents,
      });
      if (!product) throw new ApiError("not_found");
      product = await ensureWhopProduct(ctx, seller, product);
      await ctx.audit("product.created", "product", product.id, { priceCents: product.priceCents, feeCents: feeCents(product.priceCents) });
      return { status: 201, body: { product: productView(product) } };
    },
  );
}

/** PATCH /v1/products/{productId} */
export async function productsUpdate(ctx) {
  await ctx.rate.hit("productsWrite", ctx.user.userId);
  const input = schemas.productUpdate(await ctx.readJson());
  const seller = await requireSeller(ctx);
  let product = await ownProduct(ctx);
  const textChanged =
    (input.title !== undefined && input.title !== product.title) ||
    (input.description !== undefined && input.description !== product.description);
  if (textChanged) {
    product = await ensureWhopProduct(ctx, seller, product);
    await callWhop(ctx, () =>
      ctx.whop.updateProduct(
        product.whopProductId,
        { title: input.title, description: input.description },
        { idempotencyKey: `mc:product-update:v1:${ctx.ids.uuid()}` },
      ),
    );
  }
  const before = product.priceCents;
  const updated = await ctx.store.updateProduct(ctx.user.userId, product.id, input);
  if (!updated) throw new ApiError("not_found");
  if (textChanged) await ctx.audit("product.updated", "product", product.id, { fields: Object.keys(input).filter((f) => f !== "priceCents") });
  if (input.priceCents !== undefined && input.priceCents !== before) {
    // Links made at the old price must not stay payable: a buyer could keep one to lock in a lower price.
    const closed = await deleteOpenCheckouts(ctx, product.id);
    await ctx.audit("product.price_changed", "product", product.id, { fromCents: before, toCents: input.priceCents, openLinksClosed: closed });
  }
  return { status: 200, body: { product: productView(updated) } };
}

/**
 * Deletes the open (unpaid, not yet in payment) checkout links of a product and expires their orders.
 * A Whop 404 counts as done. Returns how many were closed.
 */
export async function deleteOpenCheckouts(ctx, productId) {
  const open = await ctx.store.listOpenOrdersForProduct(productId);
  let failed = null;
  let closed = 0;
  for (const order of open) {
    if (!order.whopCheckoutId) {
      if (await ctx.store.expireOrder(order.id)) closed++;
      continue;
    }
    try {
      await ctx.whop.deleteCheckoutConfiguration(order.whopCheckoutId, { idempotencyKey: `mc:checkout-delete:v1:${ctx.ids.uuid()}` });
    } catch (err) {
      if (!(err instanceof WhopError && err.status === 404)) {
        failed = err;
        continue;
      }
    }
    if (await ctx.store.expireOrder(order.id)) closed++;
  }
  if (failed) throw mapWhopError(failed, ctx);
  return closed;
}

/** POST /v1/products/{productId}/pause — our own gate, plus deleting open checkout links. */
export async function productsPause(ctx) {
  await ctx.rate.hit("productsWrite", ctx.user.userId);
  emptyBody(await ctx.readJson());
  const product = await ownProduct(ctx);
  const updated = await ctx.store.setProductStatus(ctx.user.userId, product.id, "paused");
  if (product.status !== "paused") await ctx.audit("product.paused", "product", product.id, {});
  await deleteOpenCheckouts(ctx, product.id);
  return { status: 200, body: { product: productView(updated) } };
}

/** POST /v1/products/{productId}/resume */
export async function productsResume(ctx) {
  await ctx.rate.hit("productsWrite", ctx.user.userId);
  emptyBody(await ctx.readJson());
  await requireSeller(ctx);
  const product = await ownProduct(ctx);
  const updated = await ctx.store.setProductStatus(ctx.user.userId, product.id, "active");
  if (product.status !== "active") await ctx.audit("product.resumed", "product", product.id, {});
  return { status: 200, body: { product: productView(updated) } };
}

/** POST /v1/products/{productId}/file-upload-url — a place in the PRIVATE bucket, under a server-made key. */
export async function productsFileUploadUrl(ctx) {
  await ctx.rate.hit("uploads", ctx.user.userId);
  const input = schemas.fileUpload(await ctx.readJson());
  // A seller whose Whop account was removed (state "disconnected") cannot add files to the private bucket.
  await requireSeller(ctx);
  const product = await ownProduct(ctx);
  const key = `${ctx.user.userId}/${product.id}/${randomHex(16)}`;
  const upload = await ctx.files.createUploadUrl(key, input.contentType, input.sizeBytes);
  await ctx.store.setPendingFileKey(ctx.user.userId, product.id, key);
  return { status: 200, body: { uploadUrl: upload.url, expiresAt: upload.expiresAt, maxBytes: 209_715_200 } };
}

/** POST /v1/products/{productId}/file-confirm */
export async function productsFileConfirm(ctx) {
  emptyBody(await ctx.readJson());
  await requireSeller(ctx);
  const product = await ownProduct(ctx);
  if (!product.pendingFileKey || !(await ctx.files.exists(product.pendingFileKey))) {
    if (product.fileKey) return { status: 200, body: { product: productView(product) } };
    throw new ApiError("product_not_ready");
  }
  const updated = await ctx.store.confirmProductFile(ctx.user.userId, product.id, product.pendingFileKey);
  return { status: 200, body: { product: productView(updated) } };
}

/** POST /v1/products/{productId}/file-download — the seller's own copy, 60-second link. */
export async function productsFileDownload(ctx) {
  await ctx.rate.hit("downloads", ctx.user.userId);
  emptyBody(await ctx.readJson());
  const product = await ownProduct(ctx);
  if (!product.fileKey) throw new ApiError("product_not_ready");
  const link = await ctx.files.createDownloadUrl(product.fileKey, DOWNLOAD_TTL_SECONDS);
  return { status: 200, body: { url: link.url, expiresAt: link.expiresAt } };
}
