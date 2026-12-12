// Seller (Whop subaccount) endpoints. docs/API.md section 4, docs/DESIGN.md section 5.1.
// The seller's biz_ ID always comes from OUR store, keyed by the verified user ID. Never from a request.

import { ApiError } from "../http/errors.js";
import { schemas, emptyBody, isWhopId } from "../validate.js";
import { deriveSellerStatus } from "../derive.js";
import { withIdempotency, readIdempotencyKey } from "../idempotency.js";
import { isWhopUrl, WhopError } from "../whop/client.js";
import { callWhop, mapWhopError, requireSeller, sellerView, iso } from "./common.js";

// How long one request may hold the right to call createAccount for a user (docs/DESIGN.md 5.1).
export const SELLER_LEASE_SECONDS = 60;

/**
 * True only for a subaccount of OUR platform that WE made for THIS user: Whop echoes the external_id and
 * metadata we sent. Anything else (another user's subaccount returned by a dedupe or a stale replay) is
 * never linked.
 */
export function ownsAccount(account, userId, platformAccountId) {
  return !!account && isWhopId("biz", account.id) && !!account.parent_account && account.parent_account.id === platformAccountId &&
    account.external_id === userId && !!account.metadata && account.metadata.mc_user_id === userId;
}

async function ownerMismatch(ctx, userId, operationId, account) {
  ctx.logger.alert("whop.subaccount_owner_mismatch", { requestId: ctx.requestId, operationId });
  await ctx.audit("seller.owner_mismatch", "seller", userId, { operationId, whopAccountId: account && isWhopId("biz", account.id) ? account.id : null });
  return new ApiError("upstream_rejected");
}

async function refreshStatus(ctx, seller, { pathKind = "user" } = {}) {
  const account = await callWhop(ctx, () => ctx.whop.retrieveAccount(seller.whopAccountId, { pathKind }));
  if (!account || account.id !== seller.whopAccountId) {
    ctx.logger.alert("whop.account_mismatch", { requestId: ctx.requestId, operationId: "retrieveAccount" });
    throw new ApiError("upstream_rejected");
  }
  // Defence in depth: the linked account must still be this user's own subaccount of our platform.
  if (!ownsAccount(account, seller.userId, ctx.config.platformAccountId)) throw await ownerMismatch(ctx, seller.userId, "retrieveAccount", account);
  const status = deriveSellerStatus(account);
  const updated = await ctx.store.updateSellerStatus(seller.userId, {
    verification: status.verification,
    canAcceptPayments: status.canAcceptPayments,
    canWithdraw: status.canWithdraw,
    statusCheckedAt: iso(ctx.clock.now()),
  });
  return { seller: updated || seller, status };
}

/** Links a verified-own subaccount to the user. Never re-points a seller already linked elsewhere. */
async function linkAccount(ctx, userId, account, createdStatus) {
  const holder = await ctx.store.getSellerByWhopAccount(account.id);
  if (holder && holder.userId !== userId) throw await ownerMismatch(ctx, userId, "createAccount", account);
  let seller = await ctx.store.setSellerAccount(userId, account.id);
  if (!seller) {
    // Our row already points at a DIFFERENT subaccount: a second one exists at Whop. Keep the first.
    const current = await ctx.store.getSeller(userId);
    ctx.logger.alert("whop.duplicate_subaccount", { requestId: ctx.requestId, operationId: "createAccount" });
    await ctx.audit("seller.duplicate_subaccount", "seller", userId, { whopAccountId: account.id, linkedAccountId: current ? current.whopAccountId : null });
    return { status: 200, body: { seller: sellerView(current) } };
  }
  await ctx.audit("seller.created", "seller", userId, { whopAccountId: account.id });
  let status = null;
  try {
    ({ seller, status } = await refreshStatus(ctx, seller));
  } catch (err) {
    // The subaccount exists; the status can be read again later with GET /v1/seller.
    ctx.logger.warn("seller.status_after_create_failed", { requestId: ctx.requestId, err });
  }
  return { status: createdStatus, body: { seller: sellerView(seller, status) } };
}

/**
 * The recovery path for a conflict: Whop says a subaccount of our platform already holds this user's
 * external_id. If exactly one does and it is this user's own (we made it earlier, perhaps under an older
 * email), it is linked. Otherwise null.
 */
async function recoverByExternalId(ctx, userId) {
  const list = await callWhop(ctx, () => ctx.whop.listAccounts({ externalId: userId, first: 2 }));
  const matches = Array.isArray(list && list.data) ? list.data.filter((a) => a && a.external_id === userId) : [];
  if (matches.length !== 1) return null;
  if (!ownsAccount(matches[0], userId, ctx.config.platformAccountId)) throw await ownerMismatch(ctx, userId, "listAccounts", matches[0]);
  await ctx.audit("seller.recovered", "seller", userId, { whopAccountId: matches[0].id });
  return linkAccount(ctx, userId, matches[0], 200);
}

// A 409 that means "the same Idempotency-Key is still being processed", not an email conflict.
const IN_PROGRESS_TYPE = /(idempoten|in[_-]?progress|concurren)/i;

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
      if (existing && existing.whopAccountId) {
        if (existing.state === "disconnected") return { status: 200, body: { seller: sellerView(existing) } };
        const { seller, status } = await refreshStatus(ctx, existing);
        return { status: 200, body: { seller: sellerView(seller, status) } };
      }
      if (existing && existing.state === "conflict") {
        const recovered = await recoverByExternalId(ctx, userId);
        if (recovered) return recovered;
        throw new ApiError("seller_conflict");
      }

      await ctx.audit("seller.consent", "seller", userId, { country: input.country || null });
      // One request at a time: a double tap gets 409 request_in_progress and never reaches Whop.
      const leaseId = ctx.ids.uuid();
      const claim = await ctx.store.beginSellerCreate(userId, { country: input.country || null, leaseId, nowMs: ctx.clock.now(), leaseSeconds: SELLER_LEASE_SECONDS });
      if (claim === "in_progress") throw new ApiError("request_in_progress");
      if (claim === "exists") {
        const linked = await ctx.store.getSeller(userId);
        return { status: 200, body: { seller: sellerView(linked) } };
      }

      let account;
      try {
        account = await ctx.whop.createAccount(
          {
            email: contact.email,
            title: input.displayName || "Meet Conroy seller",
            externalId: userId,
            metadata: { mc_user_id: userId },
            country: input.country,
          },
          { idempotencyKey: `mc:seller:v1:${userId}` },
        );
      } catch (err) {
        if (err instanceof WhopError && err.status === 409) {
          ctx.logger.warn("whop.conflict", { requestId: ctx.requestId, operationId: err.operationId, type: err.type, upstreamMessage: err.upstreamMessage });
          if (IN_PROGRESS_TYPE.test(err.type || "")) {
            await ctx.store.releaseSellerLease(userId, leaseId);
            throw new ApiError("request_in_progress");
          }
          let recovered = null;
          try {
            recovered = await recoverByExternalId(ctx, userId);
          } catch (recoverErr) {
            await ctx.store.releaseSellerLease(userId, leaseId);
            throw recoverErr;
          }
          if (recovered) return recovered;
          // A real conflict: another subaccount of ours holds this external_id under another email.
          if (await ctx.store.markSellerConflict(userId, leaseId)) await ctx.audit("seller.conflict", "seller", userId, {});
          throw new ApiError("seller_conflict");
        }
        await ctx.store.releaseSellerLease(userId, leaseId);
        throw mapWhopError(err, ctx);
      }

      if (!account || !isWhopId("biz", account.id) || !account.parent_account || account.parent_account.id !== ctx.config.platformAccountId) {
        ctx.logger.alert("whop.subaccount_parent_mismatch", { requestId: ctx.requestId, operationId: "createAccount" });
        await ctx.store.releaseSellerLease(userId, leaseId);
        throw new ApiError("upstream_rejected");
      }
      if (!ownsAccount(account, userId, ctx.config.platformAccountId)) {
        await ctx.store.releaseSellerLease(userId, leaseId);
        throw await ownerMismatch(ctx, userId, "createAccount", account);
      }
      return linkAccount(ctx, userId, account, 201);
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
