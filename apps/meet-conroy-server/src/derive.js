// Pure functions that turn a re-read Whop object into our state (docs/DESIGN.md section 6.4,
// docs/API.md section 4). They never trust a webhook body: callers pass what Whop returned on a re-read.

import { MoneyError, parseWhopMoney } from "./money.js";

const WAITING = new Set(["open", "draft", "pending", "authorized", "unresolved"]);
const FAILED = new Set(["void", "uncollectible"]);
const FAILED_SUBSTATUS = new Set(["failed", "canceled", "blocked"]);
const DISPUTE_OPEN = new Set(["dispute_needs_response", "dispute_under_review", "open_dispute"]);

/**
 * Payment -> { orderState, entitlement, refundedCents, totalCents }.
 * entitlement: "none" | "active" | "paused" | "revoked"
 * Throws MoneyError on money it cannot read exactly (the caller treats that as a mismatch).
 */
export function derivePaymentState(payment) {
  const status = payment.status;
  const substatus = payment.substatus;
  const totalCents = parseWhopMoney(payment.total, { currency: payment.currency });
  const refundedCents = parseWhopMoney(payment.refunded_amount, { currency: payment.currency }) || 0;
  if (WAITING.has(status)) {
    if (FAILED_SUBSTATUS.has(substatus)) return { orderState: "failed", entitlement: "none", refundedCents, totalCents };
    return { orderState: "waiting", entitlement: "none", refundedCents, totalCents };
  }
  if (FAILED.has(status)) return { orderState: "failed", entitlement: "none", refundedCents, totalCents };
  if (status !== "paid") return { orderState: "waiting", entitlement: "none", refundedCents, totalCents };
  if (DISPUTE_OPEN.has(substatus)) return { orderState: "disputed", entitlement: "paused", refundedCents, totalCents };
  if (substatus === "dispute_lost") return { orderState: "dispute_lost", entitlement: "revoked", refundedCents, totalCents };
  if (totalCents !== null && refundedCents >= totalCents && totalCents > 0) {
    return { orderState: "refunded", entitlement: "revoked", refundedCents, totalCents };
  }
  if (refundedCents > 0) return { orderState: "partly_refunded", entitlement: "active", refundedCents, totalCents };
  return { orderState: "paid", entitlement: "active", refundedCents, totalCents };
}

export function isDisputed(payment) {
  return DISPUTE_OPEN.has(payment.substatus) || payment.substatus === "dispute_lost";
}

const KNOWN_ACTIONS = new Set([
  "deposit_funds", "review_held_payments", "submit_information_request", "update_automatic_withdrawal_method",
  "reauthorize_payout_methods", "update_payout_method", "update_payout_profile", "card_usage_review", "verify_identity",
  "scale_account_setup", "sign_formation_documents", "configure_tax_remitter", "add_vat_registration", "confirm_tax_details",
  "accept_payout_terms", "enable_two_factor_authentication", "respond_to_abuse_report",
]);

function verificationStatus(v) {
  if (!v) return null;
  if (typeof v === "string") return v;
  if (typeof v === "object" && typeof v.status === "string") return v.status;
  return null;
}

function cleanText(v, max) {
  return typeof v === "string" ? v.slice(0, max) : "";
}

/**
 * Account (retrieveAccount) -> the seller fields we cache and return.
 * Whop's `cta` links are deliberately not passed on.
 */
export function deriveSellerStatus(account) {
  const ver = account && typeof account.verification === "object" && account.verification ? account.verification : {};
  const statuses = [verificationStatus(ver.individual), verificationStatus(ver.business)];
  const actions = Array.isArray(account?.required_actions) ? account.required_actions.slice(0, 20) : [];
  let verification = "not_started";
  if (statuses.includes("approved")) verification = "verified";
  else if (statuses.includes("rejected")) verification = "rejected";
  else if (actions.some((a) => a && a.status === "required")) verification = "needs_action";
  else if (statuses.includes("pending") || statuses.includes("manual_review")) verification = "in_progress";
  const caps = account && typeof account.capabilities === "object" && account.capabilities ? account.capabilities : {};
  return {
    verification,
    canAcceptPayments: caps.accept_card_payments === "active" && account.status !== "suspended",
    canWithdraw: caps.standard_payout === "active",
    requiredActions: actions
      .filter((a) => a && typeof a === "object")
      .map((a) => ({
        action: KNOWN_ACTIONS.has(a.action) ? a.action : "other",
        status: a.status === "pending" ? "pending" : "required",
        title: cleanText(a.title, 200),
        description: cleanText(a.description, 500),
      })),
  };
}

export { MoneyError };
