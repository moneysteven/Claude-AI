// Whop webhook receiver (docs/DESIGN.md sections 5.4 and 6, docs/API.md section 8).
// Order of work:
//   1. verify the signature over the raw bytes (nothing is parsed or stored before this)
//   2. parse; check id == webhook-id header, api_version == "v1", type and data shapes
//   3. skip if the event id was already processed
//   4. re-read the payment / account from Whop (never apply the payload itself)
//   5. record the event id IN THE SAME STORE TRANSACTION as the state change
// A buyer's file is unlocked only here, only for a verified payment.succeeded whose re-read shows
// paid, the right account, checkout configuration, order, currency and amount.

import { ApiError } from "../http/errors.js";
import { readBodyBytes, parseJsonStrict, WEBHOOK_BODY_LIMIT } from "../http/body.js";
import { sha256Hex } from "../crypto.js";
import { verifyWebhook, WebhookVerificationError } from "./verify.js";
import { derivePaymentState, deriveSellerStatus } from "../derive.js";
import { MoneyError, parseWhopMoney, whopAmountToCents } from "../money.js";
import { isUuid, isWhopId } from "../validate.js";
import { WhopError } from "../whop/client.js";

export const SUBSCRIBED_EVENTS = Object.freeze([
  "payment.created", "payment.pending", "payment.requires_action", "payment.succeeded", "payment.failed", "payment.canceled",
  "refund.created", "refund.updated",
  "dispute.created", "dispute.updated", "dispute_alert.created",
  "account.updated", "account.deleted", "verification.succeeded",
  "identity_profile.updated", "identity_profile.approved", "identity_profile.rejected", "identity_profile.needs_action",
  "payout_account.status_updated",
]);

const ACCOUNT_EVENTS = new Set([
  "account.updated", "verification.succeeded", "identity_profile.updated", "identity_profile.approved",
  "identity_profile.rejected", "identity_profile.needs_action", "payout_account.status_updated",
]);

class Unavailable extends Error {}

const ok = () => ({ status: 200, body: { ok: true } });

/** Re-reads from Whop on the webhook path (3 s, no retries). Any failure -> 503 so Whop retries. */
async function reread(ctx, fn) {
  try {
    return await fn();
  } catch (err) {
    ctx.logger.warn("webhook.reread_failed", {
      requestId: ctx.requestId,
      operationId: err instanceof WhopError ? err.operationId : null,
      status: err instanceof WhopError ? err.status : null,
      err,
    });
    throw new Unavailable();
  }
}

function refundStateFromWhop(status) {
  if (status === "succeeded") return "succeeded";
  if (status === "failed" || status === "canceled") return "failed";
  return "pending";
}

/** Compares a re-read payment with our order. Returns a list of what does not match (empty = all good). */
export function paymentMismatches(payment, order, seller) {
  const problems = [];
  if (!seller || payment.account_id !== seller.whopAccountId) problems.push("account");
  if (payment.checkout_configuration_id !== order.whopCheckoutId) problems.push("checkout_configuration");
  if (!payment.metadata || payment.metadata.mc_order_id !== order.id) problems.push("order");
  if (payment.currency !== "usd") problems.push("currency");
  let subtotal = null;
  try {
    subtotal = parseWhopMoney(payment.subtotal, { currency: payment.currency });
  } catch {
    subtotal = null;
  }
  if (subtotal !== order.priceCents) problems.push("amount");
  if (order.whopPaymentId && order.whopPaymentId !== payment.id) problems.push("second_payment");
  return problems;
}

async function recordMismatch(ctx, event, problems, subjectId) {
  ctx.logger.alert("payment.mismatch", { requestId: ctx.requestId, eventType: event.type, problems });
  const res = await ctx.store.recordProcessedEvent({
    eventId: event.id,
    eventType: event.type,
    bodySha256: event.bodySha256,
    outcome: "mismatch",
    audit: { actorType: "whop", action: "payment.mismatch", subjectType: "order", subjectId, requestId: ctx.requestId, details: { eventType: event.type, problems } },
  });
  return res;
}

/** The fee check (docs/DESIGN.md section 4): reads application_fee.amount back from GET /payments. */
export async function checkFee(ctx, order, seller, { pathKind = "webhook" } = {}) {
  const list = await ctx.whop.listPayments({ accountId: seller.whopAccountId, query: order.whopPaymentId, first: 5 }, { pathKind });
  const item = Array.isArray(list && list.data) ? list.data.find((p) => p && p.id === order.whopPaymentId) : null;
  if (!item) throw new Error("fee_check_payment_not_listed");
  let seen = null;
  try {
    seen = item.application_fee ? whopAmountToCents(item.application_fee.amount) : 0;
  } catch {
    seen = -1;
  }
  const matches = seen === order.feeCents;
  await ctx.store.setOrderFeeSeen(order.id, seen, {
    actorType: "system",
    action: matches ? "order.fee_checked" : "order.fee_mismatch",
    subjectType: "order",
    subjectId: order.id,
    requestId: ctx.requestId,
    details: { expectedCents: order.feeCents, seenCents: seen },
  });
  if (!matches) ctx.logger.alert("order.fee_mismatch", { requestId: ctx.requestId, orderId: order.id, expectedCents: order.feeCents, seenCents: seen });
  return matches;
}

async function handlePaymentEvent(ctx, event, paymentId, extra = {}) {
  const payment = await reread(ctx, () => ctx.whop.retrievePayment(paymentId, { pathKind: "webhook" }));
  if (!payment || payment.id !== paymentId) {
    return recordMismatch(ctx, event, ["payment_id"], null);
  }
  const orderId = payment.metadata && typeof payment.metadata.mc_order_id === "string" ? payment.metadata.mc_order_id : null;

  if (!orderId) {
    // A sale made directly in Whop: listed for the seller, never unlocks anything.
    const seller = isWhopId("biz", payment.account_id) ? await ctx.store.getSellerByWhopAccount(payment.account_id) : null;
    if (!seller || payment.currency !== "usd") {
      return ctx.store.recordProcessedEvent({ eventId: event.id, eventType: event.type, bodySha256: event.bodySha256, outcome: "ignored" });
    }
    let derived;
    try {
      derived = derivePaymentState(payment);
    } catch (err) {
      if (err instanceof MoneyError) return recordMismatch(ctx, event, ["money"], payment.id);
      throw err;
    }
    return ctx.store.recordExternalPayment({
      eventId: event.id,
      eventType: event.type,
      bodySha256: event.bodySha256,
      whopPaymentId: payment.id,
      sellerUserId: seller.userId,
      whopProductId: isWhopId("prod", payment.product_id) ? payment.product_id : null,
      totalCents: derived.totalCents || 0,
      refundedCents: derived.refundedCents,
      state: derived.orderState,
      paidAt: typeof payment.paid_at === "string" ? payment.paid_at : null,
    });
  }

  const order = isUuid(orderId) ? await ctx.store.getOrder(orderId) : null;
  if (!order) return recordMismatch(ctx, event, ["unknown_order"], null);
  const seller = await ctx.store.getSeller(order.sellerUserId);
  const problems = paymentMismatches(payment, order, seller);
  let derived = null;
  if (!problems.length) {
    try {
      derived = derivePaymentState(payment);
    } catch (err) {
      if (!(err instanceof MoneyError)) throw err;
      problems.push("money");
    }
  }
  if (problems.length) return recordMismatch(ctx, event, problems, order.id);

  const refund = extra.refund && isUuid(extra.refund.mcRefundId)
    ? { id: extra.refund.mcRefundId, state: refundStateFromWhop(extra.refund.status), whopRefundId: extra.refund.whopRefundId }
    : null;

  const result = await ctx.store.applyPaymentState({
    eventId: event.id,
    eventType: event.type,
    bodySha256: event.bodySha256,
    orderId: order.id,
    paymentId: payment.id,
    orderState: derived.orderState,
    entitlement: derived.entitlement,
    // Only a verified payment.succeeded may CREATE an entitlement. Other events can only pause,
    // revoke or restore one that exists.
    allowGrant: event.type === "payment.succeeded",
    refundedCents: derived.refundedCents,
    paidAt: typeof payment.paid_at === "string" ? payment.paid_at : null,
    refund,
    requestId: ctx.requestId,
  });

  if (result === "applied" && event.type === "payment.succeeded" && derived.entitlement === "active") {
    try {
      const fresh = await ctx.store.getOrder(order.id);
      await checkFee(ctx, fresh, seller);
    } catch (err) {
      // The buyer has paid; a failed fee read is retried by the scheduled job.
      ctx.logger.warn("order.fee_check_deferred", { requestId: ctx.requestId, orderId: order.id, err });
    }
  }
  return result;
}

async function handleAccountEvent(ctx, event) {
  const data = event.data;
  const bizId = event.type === "account.updated" && isWhopId("biz", data.id) ? data.id : event.account_id;
  const seller = isWhopId("biz", bizId) ? await ctx.store.getSellerByWhopAccount(bizId) : null;
  if (!seller) return ctx.store.recordProcessedEvent({ eventId: event.id, eventType: event.type, bodySha256: event.bodySha256, outcome: "ignored" });
  const account = await reread(ctx, () => ctx.whop.retrieveAccount(bizId, { pathKind: "webhook" }));
  if (!account || account.id !== bizId) return recordMismatch(ctx, event, ["account"], null);
  const status = deriveSellerStatus(account);
  return ctx.store.applyAccountState({
    eventId: event.id,
    eventType: event.type,
    bodySha256: event.bodySha256,
    sellerUserId: seller.userId,
    fields: {
      verification: status.verification,
      canAcceptPayments: status.canAcceptPayments,
      canWithdraw: status.canWithdraw,
      statusCheckedAt: new Date(ctx.clock.now()).toISOString(),
    },
    disconnect: false,
    requestId: ctx.requestId,
  });
}

async function handleAccountDeleted(ctx, event) {
  const bizId = isWhopId("biz", event.data.id) ? event.data.id : event.account_id;
  const seller = isWhopId("biz", bizId) ? await ctx.store.getSellerByWhopAccount(bizId) : null;
  if (!seller) return ctx.store.recordProcessedEvent({ eventId: event.id, eventType: event.type, bodySha256: event.bodySha256, outcome: "ignored" });
  // account.deleted carries no re-readable state: the account is gone. Seller -> disconnected,
  // products paused. Buyers keep their files.
  return ctx.store.applyAccountState({
    eventId: event.id,
    eventType: event.type,
    bodySha256: event.bodySha256,
    sellerUserId: seller.userId,
    fields: { canAcceptPayments: false, canWithdraw: false, statusCheckedAt: new Date(ctx.clock.now()).toISOString() },
    disconnect: true,
    requestId: ctx.requestId,
  });
}

/** POST /v1/webhooks/whop */
export async function whopWebhook(ctx) {
  const ipKey = ctx.ipKey;
  await ctx.rate.blocked("webhookBlock", ipKey);
  await ctx.rate.hit("webhookIp", ipKey);

  const raw = await readBodyBytes(ctx.request, WEBHOOK_BODY_LIMIT);
  try {
    await verifyWebhook({ headers: ctx.request.headers, body: raw, secrets: ctx.config.webhookSecrets, nowMs: ctx.clock.now() });
  } catch (err) {
    if (!(err instanceof WebhookVerificationError)) throw err;
    ctx.logger.warn("webhook.rejected", { requestId: ctx.requestId, reason: err.reason });
    const within = await ctx.rate.count("webhookBadSig", ipKey);
    if (!within) await ctx.rate.block("webhookBlock", ipKey, ctx.rate.limits.webhookBlockSeconds);
    if (await ctx.rate.count("webhookRejectAudit", ipKey)) {
      await ctx.store.appendAudit({ actorType: "system", actorId: null, action: "webhook.rejected", subjectType: "ip", subjectId: ipKey, requestId: ctx.requestId, details: { reason: err.reason } });
    }
    throw new ApiError("unauthenticated");
  }

  // Only now is the body parsed.
  let event;
  try {
    event = parseJsonStrict(new TextDecoder("utf-8", { fatal: true }).decode(raw));
  } catch {
    ctx.logger.alert("webhook.unparseable_signed_body", { requestId: ctx.requestId });
    return ok();
  }
  const headerId = ctx.request.headers.get("webhook-id");
  if (!event || typeof event !== "object" || event.id !== headerId || event.api_version !== "v1" || typeof event.type !== "string" ||
      !event.data || typeof event.data !== "object" || Array.isArray(event.data)) {
    ctx.logger.alert("webhook.bad_envelope", { requestId: ctx.requestId });
    return ok();
  }
  event.bodySha256 = await sha256Hex(raw);

  if (await ctx.store.hasProcessedEvent(event.id)) return ok();

  try {
    const type = event.type;
    if (!SUBSCRIBED_EVENTS.includes(type)) {
      await ctx.store.recordProcessedEvent({ eventId: event.id, eventType: type.slice(0, 100), bodySha256: event.bodySha256, outcome: "ignored" });
    } else if (type.startsWith("payment.")) {
      if (!isWhopId("pay", event.data.id)) await recordMismatch(ctx, event, ["payment_id"], null);
      else await handlePaymentEvent(ctx, event, event.data.id);
    } else if (type === "refund.created" || type === "refund.updated") {
      const payId = event.data.payment && event.data.payment.id;
      if (!isWhopId("pay", payId)) await recordMismatch(ctx, event, ["payment_id"], null);
      else {
        const md = event.data.metadata && typeof event.data.metadata === "object" ? event.data.metadata : {};
        await handlePaymentEvent(ctx, event, payId, {
          refund: { mcRefundId: md.mc_refund_id, status: event.data.status, whopRefundId: typeof event.data.id === "string" ? event.data.id.slice(0, 64) : null },
        });
      }
    } else if (type === "dispute.created" || type === "dispute.updated") {
      const payId = event.data.payment && event.data.payment.id;
      if (!isWhopId("pay", payId)) await recordMismatch(ctx, event, ["payment_id"], null);
      else await handlePaymentEvent(ctx, event, payId);
    } else if (type === "dispute_alert.created") {
      ctx.logger.alert("dispute_alert.received", { requestId: ctx.requestId, paymentId: isWhopId("pay", event.data.payment_id) ? event.data.payment_id : null });
      await ctx.store.recordProcessedEvent({ eventId: event.id, eventType: type, bodySha256: event.bodySha256, outcome: "applied" });
    } else if (type === "account.deleted") {
      await handleAccountDeleted(ctx, event);
    } else if (ACCOUNT_EVENTS.has(type)) {
      await handleAccountEvent(ctx, event);
    }
  } catch (err) {
    if (err instanceof Unavailable) throw new ApiError("service_unavailable", { retryAfter: 60 });
    ctx.logger.error("webhook.processing_failed", { requestId: ctx.requestId, eventType: event.type, err });
    throw new ApiError("service_unavailable", { retryAfter: 60 });
  }
  return ok();
}
