// Pure functions that turn a re-read Whop object into our state (docs/DESIGN.md section 6.4,
// docs/API.md section 4). They never trust a webhook body: callers pass what Whop returned on a re-read.

import { MoneyError, parseWhopMoney } from "./money.js";

// Whop's FriendlyReceiptStatus (pinned spec) has 30 values. Access is an ALLOW-list: only these give it.
export const ACTIVE_SUBSTATUSES = Object.freeze(["succeeded", "partially_refunded", "dispute_won", "dispute_warning_closed", "resolution_won"]);
// These end access for good (the entitlement becomes "revoked", which is final).
export const REVOKE_SUBSTATUSES = Object.freeze(["refunded", "auto_refunded", "dispute_lost", "resolution_lost"]);
// An open case: access is paused until Whop says how it ended.
export const CASE_OPEN_SUBSTATUSES = Object.freeze([
  "dispute_warning", "dispute_needs_response", "dispute_warning_needs_response", "dispute_under_review",
  "dispute_warning_under_review", "open_dispute", "dispute_closed", "resolution_needs_response", "resolution_under_review",
  "open_resolution",
]);
// Every value the pinned spec lists. Anything else is new to us: access is paused and the owner alerted.
export const KNOWN_SUBSTATUSES = Object.freeze([
  ...ACTIVE_SUBSTATUSES, ...REVOKE_SUBSTATUSES, ...CASE_OPEN_SUBSTATUSES,
  "requires_capture", "pending", "failed", "blocked", "past_due", "canceled", "price_too_low", "uncollectible",
  "drafted", "incomplete", "unresolved",
]);

const ACTIVE = new Set(ACTIVE_SUBSTATUSES);
const REVOKE = new Set(REVOKE_SUBSTATUSES);
const CASE_OPEN = new Set(CASE_OPEN_SUBSTATUSES);
const KNOWN = new Set(KNOWN_SUBSTATUSES);
const FAILED_STATUS = new Set(["void", "uncollectible"]);
const FAILED_SUBSTATUS = new Set(["failed", "canceled", "blocked", "price_too_low", "uncollectible"]);

/**
 * Payment -> { orderState, entitlement, refundedCents, totalCents, known }.
 * entitlement: "none" | "active" | "paused" | "revoked"
 *  - not paid: "waiting" or "failed", no entitlement
 *  - paid: active ONLY for an allow-listed substatus with less than the total refunded; revoked for a full
 *    refund, a lost dispute or a lost case; paused for everything else, including values not seen before
 *    (known: false, so the caller alerts the owner).
 * Throws MoneyError on money it cannot read exactly (the caller treats that as a mismatch).
 */
export function derivePaymentState(payment) {
  const status = payment.status;
  const substatus = payment.substatus;
  const totalCents = parseWhopMoney(payment.total, { currency: payment.currency });
  const refundedCents = parseWhopMoney(payment.refunded_amount, { currency: payment.currency }) || 0;
  const known = KNOWN.has(substatus);
  const out = (orderState, entitlement) => ({ orderState, entitlement, refundedCents, totalCents, known });
  if (status !== "paid") {
    if (FAILED_STATUS.has(status) || FAILED_SUBSTATUS.has(substatus)) return out("failed", "none");
    return out("waiting", "none");
  }
  if (substatus === "dispute_lost" || substatus === "resolution_lost") return out("dispute_lost", "revoked");
  if (REVOKE.has(substatus)) return out("refunded", "revoked");
  if (totalCents !== null && totalCents > 0 && refundedCents >= totalCents) return out("refunded", "revoked");
  if (ACTIVE.has(substatus)) return out(refundedCents > 0 ? "partly_refunded" : "paid", "active");
  if (CASE_OPEN.has(substatus)) return out("disputed", "paused");
  return out("waiting", "paused");
}

/** True while a dispute or case is open, or after one was lost: no refund through the app then. */
export function isDisputed(payment) {
  return CASE_OPEN.has(payment.substatus) || payment.substatus === "dispute_lost" || payment.substatus === "resolution_lost";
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
