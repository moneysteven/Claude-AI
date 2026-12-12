// Seller (Whop subaccount) endpoints. docs/API.md section 4, docs/DESIGN.md section 5.1.
// The seller's biz_ ID always comes from OUR store, keyed by the verified user ID. Never from a request.

import { ApiError } from "../http/errors.js";
import { schemas, emptyBody, isWhopId } from "../validate.js";
import { deriveSellerStatus } from "../derive.js";
import { withIdempotency, readIdempotencyKey } from "../idempotency.js";
import { isWhopUrl } from "../whop/client.js";
import { callWhop, requireSeller, sellerView, iso } from "./common.js";

async function refreshStatus(ctx, seller, { pathKind = "user" } = {}) {
  const account = await callWhop(ctx, () => ctx.whop.retrieveAccount(seller.whopAccountId, { pathKind }));
  if (!account || account.id !== seller.whopAccountId) {
    ctx.logger.alert("whop.account_mismatch", { requestId: ctx.requestId, operationId: "retrieveAccount" });
    throw new ApiError("upstream_rejected");
  }
  const status = deriveSellerStatus(account);
  const updated = await ctx.store.updateSellerStatus(seller.userId, {
    verification: status.verification,
    canAcceptPayments: status.canAcceptPayments,
    canWithdraw: status.canWithdraw,
    statusCheckedAt: iso(ctx.clock.now()),
  });
  return { seller: updated || seller, status };
}

/** POST /v1/seller — set up selling with Whop (creates the subaccount the first time). */
export async function sellerCreate(ctx) {
  await ctx.rate.hit("sellerCreate", ctx.user.userId);
  const key = readIdempotencyKey(ctx.request);
  const input = schemas.sellerCreate(await ctx.readJson());
  return withIdempotency(
    { store: ctx.store, clock: ctx.clock, userId: ctx.user.userId, scope: "seller.create", key, path: ctx.path, body: input },
    async () => {
      const userId = ctx.user.userId;
      const contact = await ctx.store.getUserContact(userId);
      if (!contact || !contact.emailConfirmed || typeof contact.email !== "string") throw new ApiError("email_not_confirmed");

      const existing = await ctx.store.getSeller(userId);
      if (existing && existing.state === "conflict") throw new ApiError("seller_conflict");
      if (existing && existing.whopAccountId) {
        if (existing.state === "disconnected") return { status: 200, body: { seller: sellerView(existing) } };
        const { seller, status } = await refreshStatus(ctx, existing);
        return { status: 200, body: { seller: sellerView(seller, status) } };
      }

      await ctx.audit("seller.consent", "seller", userId, { country: input.country || null });
      await ctx.store.beginSellerCreate(userId, { country: input.country || null });

      let account;
      try {
        account = await callWhop(
          ctx,
          () =>
            ctx.whop.createAccount(
              {
                email: contact.email,
                title: input.displayName || "Meet Conroy seller",
                externalId: userId,
                metadata: { mc_user_id: userId },
                country: input.country,
              },
              { idempotencyKey: `mc:seller:v1:${userId}` },
            ),
          { conflictCode: "seller_conflict" },
        );
      } catch (err) {
        if (err instanceof ApiError && err.code === "seller_conflict") {
          await ctx.store.markSellerConflict(userId);
          await ctx.audit("seller.conflict", "seller", userId, {});
        }
        throw err;
      }

      if (!account || !isWhopId("biz", account.id) || !account.parent_account || account.parent_account.id !== ctx.config.platformAccountId) {
        ctx.logger.alert("whop.subaccount_parent_mismatch", { requestId: ctx.requestId, operationId: "createAccount" });
        throw new ApiError("upstream_rejected");
      }
      let seller = await ctx.store.setSellerAccount(userId, account.id);
      await ctx.audit("seller.created", "seller", userId, { whopAccountId: account.id });

      let status = null;
      try {
        ({ seller, status } = await refreshStatus(ctx, seller));
      } catch (err) {
        // The subaccount exists; the status can be read again later with GET /v1/seller.
        ctx.logger.warn("seller.status_after_create_failed", { requestId: ctx.requestId, err });
      }
      return { status: 201, body: { seller: sellerView(seller, status) } };
    },
  );
}

/** GET /v1/seller — status, read live from Whop. */
export async function sellerGet(ctx) {
  await ctx.rate.hit("sellerRead", ctx.user.userId);
  const seller = await ctx.store.getSeller(ctx.user.userId);
  if (!seller || !seller.whopAccountId || seller.state === "disconnected") {
    return { status: 200, body: { seller: sellerView(seller) } };
  }
  const refreshed = await refreshStatus(ctx, seller);
  return { status: 200, body: { seller: sellerView(refreshed.seller, refreshed.status) } };
}

async function accountLink(ctx, useCase, returnPath, refreshPath) {
  await ctx.rate.hit("links", ctx.user.userId);
  emptyBody(await ctx.readJson());
  const seller = await requireSeller(ctx);
  const link = await callWhop(ctx, () =>
    ctx.whop.createAccountLink(
      {
        accountId: seller.whopAccountId,
        useCase,
        returnUrl: `${ctx.config.appOrigin}${returnPath}`,
        refreshUrl: `${ctx.config.appOrigin}${refreshPath}`,
      },
      { idempotencyKey: `mc:link:v1:${ctx.ids.uuid()}` },
    ),
  );
  const expires = link && typeof link.expires_at === "string" ? Date.parse(link.expires_at) : NaN;
  if (!link || !isWhopUrl(link.url) || !Number.isFinite(expires)) {
    ctx.logger.alert("whop.bad_account_link", { requestId: ctx.requestId, operationId: "createAccountLink" });
    throw new ApiError("upstream_rejected");
  }
  await ctx.audit("seller.link_issued", "seller", ctx.user.userId, { useCase });
  return { status: 200, body: { url: link.url, expiresAt: new Date(expires).toISOString() } };
}

/** POST /v1/seller/onboarding-link — a fresh Whop verification link every time; never stored. */
export function sellerOnboardingLink(ctx) {
  return accountLink(ctx, "account_onboarding", "/whop/onboarding-return", "/whop/onboarding-refresh");
}

/** POST /v1/seller/payouts-link — a fresh Whop payouts-portal link every time; never stored. */
export function sellerPayoutsLink(ctx) {
  return accountLink(ctx, "payouts_portal", "/whop/payouts-return", "/whop/payouts-refresh");
}

export { refreshStatus };
