// In-memory Store for tests and local runs (docs/DESIGN.md section 7.1). Refused in production.
// Every method that changes money state does all of its work synchronously before returning, so it
// is atomic on JavaScript's single thread, mirroring the one-transaction SQL functions in
// adapters/sql/schema.sql. Rows are cloned on the way in and out so callers cannot alias state.

import { sha256Hex } from "../src/crypto.js";

const clone = (v) => (v === undefined || v === null ? v : structuredClone(v));

const OPEN_UNPAID = new Set(["created", "failed"]);
const SALES_FILTER = {
  all: null,
  paid: new Set(["paid", "partly_refunded"]),
  waiting: new Set(["waiting"]),
  refunded: new Set(["refunded"]),
  disputed: new Set(["disputed", "dispute_lost"]),
};
const NOT_A_SALE = new Set(["created", "expired", "failed"]);
const ORDER_AUDIT = {
  waiting: "order.waiting",
  paid: "order.paid",
  partly_refunded: "order.refunded",
  refunded: "order.refunded",
  disputed: "order.disputed",
  dispute_lost: "order.disputed",
  failed: "order.failed",
};
const ENT_AUDIT = { active: "entitlement.granted", paused: "entitlement.paused", revoked: "entitlement.revoked" };

function fee(price) {
  return Math.floor((price * 3 + 50) / 100); // the database's fee_is_3_percent check (3%, half up)
}

function canonical(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value === undefined ? null : value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(",")}}`;
}

export function auditRowCanonical(row) {
  return canonical([row.id, row.at, row.actorType, row.actorId, row.action, row.subjectType, row.subjectId, row.requestId, row.details]);
}

function cmpDesc(a, b) {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  return a.key < b.key ? 1 : a.key > b.key ? -1 : 0;
}

function afterCursor(item, after) {
  if (!after) return true;
  return item.createdAt < after.createdAt || (item.createdAt === after.createdAt && item.key < after.id);
}

/**
 * @param {{ clock: { now(): number }, whopEnv?: string }} opts
 */
export function createMemoryStore({ clock, whopEnv } = {}) {
  if (whopEnv === "production") throw new Error("The memory store is refused in production.");
  const nowIso = () => new Date(clock.now()).toISOString();

  const users = new Map(); // userId -> { email, emailConfirmed, bannedUntilMs, deleted }
  const sessions = new Map(); // sessionId -> { userId, notAfterMs, revoked }
  const sellers = new Map(); // userId -> seller
  const products = new Map(); // id -> product
  const orders = new Map(); // id -> order
  const external = new Map(); // whopPaymentId -> external payment
  const entitlements = new Map(); // orderId -> entitlement
  const refunds = new Map(); // id -> refund
  const processed = new Map(); // eventId -> { eventType, bodySha256, outcome, receivedAt }
  const idem = new Map(); // `${userId}\n${scope}\n${key}` -> record
  const rates = new Map(); // `${bucket}\n${windowStart}` -> hits
  const blocks = new Map(); // key -> untilMs
  const audit = []; // append-only
  let auditChain = Promise.resolve();
  let auditSeq = 0;

  function appendAuditSync(entry) {
    const row = {
      id: ++auditSeq,
      at: nowIso(),
      actorType: entry.actorType,
      actorId: entry.actorId ?? null,
      action: entry.action,
      subjectType: entry.subjectType ?? null,
      subjectId: entry.subjectId ?? null,
      requestId: entry.requestId ?? null,
      details: clone(entry.details || {}),
      prevHash: null,
      rowHash: null,
    };
    if (!["user", "whop", "system", "owner"].includes(row.actorType)) throw new Error("audit actor_type");
    audit.push(row);
    // Hash chain: row_hash = sha256(prev_hash || canonical row). Order is fixed at push time.
    const index = audit.length - 1;
    auditChain = auditChain.then(async () => {
      const prev = index > 0 ? audit[index - 1].rowHash : "";
      row.prevHash = prev || null;
      row.rowHash = await sha256Hex(prev + auditRowCanonical(row));
    });
    return auditChain.then(() => clone(row));
  }

  // The lease fields are internal to the store, as in the SQL seller_json.
  function sellerOut(s) {
    if (!s) return null;
    const { leaseId, claimedAtMs, ...rest } = s;
    return clone(rest);
  }

  function touch(row) {
    row.updatedAt = nowIso();
    return row;
  }

  function seen(eventId) {
    return processed.has(eventId);
  }

  function markProcessed({ eventId, eventType, bodySha256, outcome }) {
    processed.set(eventId, { eventType, bodySha256, outcome, receivedAt: nowIso() });
  }

  const store = {
    kind: "memory",

    // ---- test/local helpers (not part of the Store interface) -----------------------------------
    seedUser(userId, { email, emailConfirmed = true }) {
      users.set(userId, { email, emailConfirmed, bannedUntilMs: null, deleted: false });
    },
    /** A live sign-in session (Supabase auth.sessions). Without one, every user route is refused. */
    seedSession(userId, sessionId, { notAfterMs = null } = {}) {
      sessions.set(sessionId, { userId, notAfterMs, revoked: false });
    },
    _revokeSession(sessionId) {
      const s = sessions.get(sessionId);
      if (s) s.revoked = true;
    },
    _banUser(userId, untilMs) {
      const u = users.get(userId);
      if (u) u.bannedUntilMs = untilMs;
    },
    _deleteUser(userId) {
      const u = users.get(userId);
      if (u) u.deleted = true;
    },
    _audit: () => audit.map(clone),
    _tamperAudit(index, details) {
      audit[index].details = details; // test hook: simulates an edit made behind the code's back
    },
    _orders: () => [...orders.values()].map(clone),
    _entitlements: () => [...entitlements.values()].map(clone),
    _processed: () => new Map(processed),

    // ---- users -----------------------------------------------------------------------------------
    async getUserContact(userId) {
      const u = users.get(userId);
      return u ? { email: u.email, emailConfirmed: u.emailConfirmed } : null;
    },
    /** "active" only when the session exists for this user, has not ended, and the user is not banned or deleted. */
    async getSessionStatus(userId, sessionId) {
      const u = users.get(userId);
      const s = sessions.get(sessionId);
      const now = clock.now();
      if (!u || u.deleted || (u.bannedUntilMs !== null && u.bannedUntilMs > now)) return "inactive";
      if (!s || s.userId !== userId || s.revoked || (s.notAfterMs !== null && s.notAfterMs <= now)) return "inactive";
      return "active";
    },

    // ---- sellers ---------------------------------------------------------------------------------
    async getSeller(userId) {
      return sellerOut(sellers.get(userId));
    },
    async getSellerByWhopAccount(bizId) {
      for (const s of sellers.values()) if (s.whopAccountId === bizId) return sellerOut(s);
      return null;
    },
    /**
     * Claims the right to call Whop's createAccount for this user (a lease of `leaseSeconds`).
     * "claimed": go ahead. "in_progress": another request holds a live lease. "exists": already linked.
     */
    async beginSellerCreate(userId, { country, leaseId, nowMs, leaseSeconds = 120 } = {}) {
      const s = sellers.get(userId);
      const now = nowMs ?? clock.now();
      if (!s) {
        const t = nowIso();
        sellers.set(userId, {
          userId, whopAccountId: null, state: "creating", country: country || null, verification: "not_started",
          canAcceptPayments: false, canWithdraw: false, statusCheckedAt: null, createdAt: t, updatedAt: t,
          leaseId: leaseId || null, claimedAtMs: now,
        });
        return "claimed";
      }
      if (s.whopAccountId) return "exists";
      if (s.leaseId && s.claimedAtMs !== null && now - s.claimedAtMs < leaseSeconds * 1000) return "in_progress";
      s.leaseId = leaseId || null;
      s.claimedAtMs = now;
      if (country && !s.country) s.country = country;
      touch(s);
      return "claimed";
    },
    async releaseSellerLease(userId, leaseId) {
      const s = sellers.get(userId);
      if (s && !s.whopAccountId && s.leaseId === leaseId) {
        s.leaseId = null;
        s.claimedAtMs = null;
        touch(s);
      }
    },
    /** Links the Whop account. Never re-points a seller that is already linked to a different account. */
    async setSellerAccount(userId, bizId) {
      const s = sellers.get(userId);
      if (!s) throw new Error("seller missing");
      if (s.whopAccountId && s.whopAccountId !== bizId) return null;
      for (const other of sellers.values()) if (other !== s && other.whopAccountId === bizId) throw new Error("whop_account_id unique");
      s.whopAccountId = bizId;
      if (s.state !== "disconnected") s.state = "active";
      s.leaseId = null;
      s.claimedAtMs = null;
      touch(s);
      return sellerOut(s);
    },
    /** Marks a real email conflict, only while this request still holds the lease. */
    async markSellerConflict(userId, leaseId) {
      const s = sellers.get(userId);
      if (s && !s.whopAccountId && s.leaseId === leaseId) {
        s.state = "conflict";
        s.leaseId = null;
        s.claimedAtMs = null;
        touch(s);
        return true;
      }
      return false;
    },
    async updateSellerStatus(userId, fields) {
      const s = sellers.get(userId);
      if (!s) return null;
      for (const k of ["verification", "canAcceptPayments", "canWithdraw", "statusCheckedAt"]) if (fields[k] !== undefined) s[k] = fields[k];
      touch(s);
      return sellerOut(s);
    },

    // ---- products --------------------------------------------------------------------------------
    async createProduct({ id, sellerUserId, title, description, priceCents }) {
      const existing = products.get(id);
      if (existing) return existing.sellerUserId === sellerUserId ? clone(existing) : null;
      if (!sellers.has(sellerUserId)) throw new Error("seller missing");
      if (!Number.isSafeInteger(priceCents) || priceCents < 900 || priceCents > 1_000_000) throw new Error("price_cents check");
      const t = nowIso();
      const p = {
        id, sellerUserId, whopProductId: null, title, description: description || "", priceCents, status: "active",
        fileKey: null, pendingFileKey: null, createdAt: t, updatedAt: t,
      };
      products.set(id, p);
      return clone(p);
    },
    async setWhopProductId(productId, prodId) {
      const p = products.get(productId);
      if (!p) throw new Error("product missing");
      if (!p.whopProductId) p.whopProductId = prodId;
      touch(p);
      return clone(p);
    },
    async getProductForSeller(sellerUserId, productId) {
      const p = products.get(productId);
      return p && p.sellerUserId === sellerUserId ? clone(p) : null;
    },
    async getProduct(productId) {
      return clone(products.get(productId) || null);
    },
    async listProductsForSeller(sellerUserId, { status = "all", limit = 20, after = null }) {
      const rows = [...products.values()]
        .filter((p) => p.sellerUserId === sellerUserId && (status === "all" || p.status === status))
        .map((p) => ({ createdAt: p.createdAt, key: p.id, p }))
        .sort(cmpDesc)
        .filter((x) => afterCursor(x, after));
      return { items: rows.slice(0, limit).map((x) => clone(x.p)), hasMore: rows.length > limit };
    },
    async updateProduct(sellerUserId, productId, patch) {
      const p = products.get(productId);
      if (!p || p.sellerUserId !== sellerUserId) return null;
      if (patch.priceCents !== undefined && (!Number.isSafeInteger(patch.priceCents) || patch.priceCents < 900 || patch.priceCents > 1_000_000)) {
        throw new Error("price_cents check");
      }
      for (const k of ["title", "description", "priceCents"]) if (patch[k] !== undefined) p[k] = patch[k];
      touch(p);
      return clone(p);
    },
    async setProductStatus(sellerUserId, productId, status) {
      const p = products.get(productId);
      if (!p || p.sellerUserId !== sellerUserId) return null;
      p.status = status;
      touch(p);
      return clone(p);
    },
    async setPendingFileKey(sellerUserId, productId, key) {
      const p = products.get(productId);
      if (!p || p.sellerUserId !== sellerUserId) return null;
      if (!key.startsWith(`${sellerUserId}/${productId}/`)) throw new Error("file_key check");
      p.pendingFileKey = key;
      touch(p);
      return clone(p);
    },
    async confirmProductFile(sellerUserId, productId, key) {
      const p = products.get(productId);
      if (!p || p.sellerUserId !== sellerUserId || p.pendingFileKey !== key) return null;
      p.fileKey = key;
      p.pendingFileKey = null;
      touch(p);
      return clone(p);
    },

    // ---- orders ----------------------------------------------------------------------------------
    async createOrder(row) {
      if (orders.has(row.id)) return clone(orders.get(row.id));
      if (row.feeCents !== fee(row.priceCents)) throw new Error("fee_is_3_percent");
      if (row.buyerUserId === row.sellerUserId) throw new Error("buyer_is_not_seller");
      const t = nowIso();
      const o = {
        id: row.id, productId: row.productId, sellerUserId: row.sellerUserId, buyerUserId: row.buyerUserId,
        priceCents: row.priceCents, feeCents: row.feeCents, currency: "usd", status: "created",
        whopCheckoutId: null, whopVariantId: null, whopPaymentId: null, purchaseUrl: null,
        refundedCents: 0, feeSeenCents: null, createdAt: t, expiresAt: row.expiresAt, paidAt: null, updatedAt: t,
        whopTotalCents: null, whopRefundedCents: 0, whopUpdatedAt: null, feeHold: false,
      };
      orders.set(o.id, o);
      return clone(o);
    },
    async getOrder(orderId) {
      return clone(orders.get(orderId) || null);
    },
    async getOrderForBuyer(buyerUserId, orderId) {
      const o = orders.get(orderId);
      return o && o.buyerUserId === buyerUserId ? clone(o) : null;
    },
    async getSaleForSeller(sellerUserId, orderId) {
      const o = orders.get(orderId);
      return o && o.sellerUserId === sellerUserId ? clone(o) : null;
    },
    async findOpenOrder(buyerUserId, productId, priceCents, sinceIso, nowIsoValue) {
      let best = null;
      for (const o of orders.values()) {
        if (o.buyerUserId !== buyerUserId || o.productId !== productId || o.priceCents !== priceCents) continue;
        if (!OPEN_UNPAID.has(o.status) || o.createdAt < sinceIso || o.expiresAt <= nowIsoValue) continue;
        if (!best || o.createdAt > best.createdAt) best = o;
      }
      return clone(best);
    },
    async setOrderCheckout(orderId, chId, planId, purchaseUrl) {
      const o = orders.get(orderId);
      if (!o) throw new Error("order missing");
      for (const other of orders.values()) if (other !== o && other.whopCheckoutId === chId) throw new Error("whop_checkout_id unique");
      o.whopCheckoutId = chId;
      o.whopVariantId = planId;
      o.purchaseUrl = purchaseUrl;
      touch(o);
      return clone(o);
    },
    async listOpenOrdersForProduct(productId) {
      return [...orders.values()].filter((o) => o.productId === productId && OPEN_UNPAID.has(o.status)).map(clone);
    },
    async expireOrder(orderId) {
      const o = orders.get(orderId);
      if (!o || !OPEN_UNPAID.has(o.status)) return false;
      o.status = "expired";
      touch(o);
      return true;
    },
    async listExpirableOrders(nowIsoValue, limit) {
      return [...orders.values()].filter((o) => OPEN_UNPAID.has(o.status) && o.expiresAt < nowIsoValue).slice(0, limit).map(clone);
    },
    async listStaleOpenOrders(beforeIso, limit) {
      return [...orders.values()]
        .filter((o) => (o.status === "created" || o.status === "waiting") && o.whopCheckoutId && o.createdAt < beforeIso)
        .slice(0, limit)
        .map(clone);
    },
    async setOrderDisplayState(orderId, state) {
      const o = orders.get(orderId);
      if (!o || !["created", "waiting", "failed"].includes(o.status) || !["waiting", "failed"].includes(state)) return false;
      if (o.status === state) return false;
      o.status = state;
      touch(o);
      return true;
    },
    async listOrdersNeedingFeeCheck(limit) {
      return [...orders.values()]
        .filter((o) => (o.status === "paid" || o.status === "partly_refunded") && o.whopPaymentId && o.feeSeenCents === null)
        .slice(0, limit)
        .map(clone);
    },
    /** Records the fee Whop reports. With hold, access is paused until the owner has looked (docs/DESIGN.md 4). */
    async setOrderFeeSeen(orderId, cents, auditEntry, { hold = false } = {}) {
      const o = orders.get(orderId);
      if (!o) return;
      o.feeSeenCents = cents;
      if (hold) o.feeHold = true;
      touch(o);
      if (auditEntry) appendAuditSync(auditEntry);
      const ent = entitlements.get(orderId);
      if (hold && ent && ent.state === "active") {
        ent.state = "paused";
        ent.changedAt = nowIso();
        ent.reason = "fee_hold";
        appendAuditSync({ actorType: "system", action: "entitlement.paused", subjectType: "order", subjectId: o.id, requestId: auditEntry ? auditEntry.requestId : null, details: { reason: "fee_hold" } });
      }
      await auditChain;
    },

    // ---- sales -----------------------------------------------------------------------------------
    async listSalesForSeller(sellerUserId, { status = "all", limit = 20, after = null }) {
      const filter = SALES_FILTER[status];
      const rows = [];
      for (const o of orders.values()) {
        if (o.sellerUserId !== sellerUserId || NOT_A_SALE.has(o.status)) continue;
        if (filter && !filter.has(o.status)) continue;
        const product = products.get(o.productId);
        rows.push({ createdAt: o.createdAt, key: o.id, item: { source: "app", order: clone(o), productTitle: product ? product.title : null } });
      }
      for (const e of external.values()) {
        if (e.sellerUserId !== sellerUserId || NOT_A_SALE.has(e.state)) continue;
        if (filter && !filter.has(e.state)) continue;
        rows.push({ createdAt: e.createdAt, key: e.whopPaymentId, item: { source: "whop", external: clone(e) } });
      }
      rows.sort(cmpDesc);
      const visible = rows.filter((x) => afterCursor(x, after));
      return { items: visible.slice(0, limit).map((x) => x.item), hasMore: visible.length > limit };
    },
    async getExternalPaymentForSeller(sellerUserId, payId) {
      const e = external.get(payId);
      return e && e.sellerUserId === sellerUserId ? clone(e) : null;
    },

    // ---- money events (one transaction each) ------------------------------------------------------
    async hasProcessedEvent(eventId) {
      return seen(eventId);
    },
    async recordProcessedEvent({ eventId, eventType, bodySha256, outcome, audit: auditEntry }) {
      if (seen(eventId)) return "duplicate";
      markProcessed({ eventId, eventType, bodySha256, outcome });
      if (auditEntry) await appendAuditSync(auditEntry);
      return "applied";
    },
    /**
     * Applies one re-read of a Whop payment to an order, in one step (adapters/sql/schema.sql
     * apply_payment_state is the same logic). Results:
     *  "duplicate"      the event id was already processed
     *  "applied"        state changed (or confirmed) and the event id recorded
     *  "stale"          an older read than the one already applied (Whop's updated_at is older, or less is
     *                   refunded): nothing changed, the event is NOT recorded, the caller re-reads
     *  "second_payment" another payment is already the paid one for this order: nothing changed, NOT recorded
     *  "ignored"        an unpaid attempt on an order that is already paid by another payment: recorded only
     * Rules: the order is pinned to a payment only once Whop says that payment is paid; "revoked" is final;
     * refunded and dispute_lost orders stay so; a fee hold keeps the entitlement paused.
     */
    async applyPaymentState(input) {
      const {
        eventId, eventType, bodySha256, orderId, paymentId, paymentStatus, orderState, entitlement, allowGrant,
        refundedCents, totalCents, whopUpdatedAt, paidAt, refund, requestId,
      } = input;
      if (seen(eventId)) return "duplicate";
      const o = orders.get(orderId);
      if (!o) throw new Error("order missing");
      const isPaid = paymentStatus === "paid";
      if (o.whopPaymentId && o.whopPaymentId !== paymentId) {
        if (isPaid) return "second_payment";
        markProcessed({ eventId, eventType, bodySha256, outcome: "ignored" });
        return "ignored";
      }
      const pinned = o.whopPaymentId === paymentId;
      const newRefunded = Number.isSafeInteger(refundedCents) && refundedCents > 0 ? refundedCents : 0;
      if (pinned) {
        const newAt = whopUpdatedAt ? Date.parse(whopUpdatedAt) : NaN;
        const oldAt = o.whopUpdatedAt ? Date.parse(o.whopUpdatedAt) : NaN;
        if ((Number.isFinite(newAt) && Number.isFinite(oldAt) && newAt < oldAt) || newRefunded < o.whopRefundedCents) return "stale";
      }
      const pending = [];
      const prev = o.status;
      const terminal = prev === "refunded" || prev === "dispute_lost";
      const next = terminal ? prev : orderState;
      o.status = next;
      if (isPaid || pinned) {
        o.whopPaymentId = paymentId;
        o.whopRefundedCents = Math.max(o.whopRefundedCents, newRefunded);
        if (Number.isSafeInteger(totalCents)) o.whopTotalCents = totalCents;
        if (whopUpdatedAt && (!o.whopUpdatedAt || Date.parse(whopUpdatedAt) >= Date.parse(o.whopUpdatedAt))) o.whopUpdatedAt = whopUpdatedAt;
        // What we show: never more than the price (tax or a surcharge on top is Whop's to handle).
        o.refundedCents = Math.min(o.whopRefundedCents, o.priceCents);
      }
      if (!o.paidAt && paidAt && entitlement !== "none") o.paidAt = paidAt;
      touch(o);
      if (prev !== next && ORDER_AUDIT[next]) {
        pending.push({ actorType: "whop", action: ORDER_AUDIT[next], subjectType: "order", subjectId: o.id, requestId, details: { from: prev, to: next, eventType } });
      }
      // A fee hold (the 3% did not arrive) keeps access paused until the owner has looked.
      const want = entitlement === "active" && o.feeHold ? "paused" : entitlement;
      const ent = entitlements.get(orderId);
      const t = nowIso();
      if (!ent) {
        if (allowGrant && (want === "active" || want === "paused")) {
          entitlements.set(orderId, { orderId, buyerUserId: o.buyerUserId, productId: o.productId, state: want, grantedAt: t, changedAt: t, reason: eventType });
          pending.push({ actorType: "whop", action: ENT_AUDIT[want], subjectType: "order", subjectId: o.id, requestId, details: { eventType } });
        }
      } else if (want !== "none" && ent.state !== want && ent.state !== "revoked") {
        ent.state = want;
        ent.changedAt = t;
        ent.reason = eventType;
        pending.push({ actorType: "whop", action: ENT_AUDIT[want], subjectType: "order", subjectId: o.id, requestId, details: { eventType } });
      }
      if (refund) {
        const r = refunds.get(refund.id);
        if (r && r.orderId === o.id) {
          r.state = refund.state;
          const taken = refund.whopRefundId && [...refunds.values()].some((x) => x !== r && x.whopRefundId === refund.whopRefundId);
          if (refund.whopRefundId && !r.whopRefundId && !taken) r.whopRefundId = refund.whopRefundId;
          touch(r);
          pending.push({ actorType: "whop", action: "refund.updated", subjectType: "refund", subjectId: r.id, requestId, details: { state: r.state } });
        }
      }
      markProcessed({ eventId, eventType, bodySha256, outcome: "applied" });
      for (const a of pending) appendAuditSync(a);
      await auditChain;
      return "applied";
    },
    async recordExternalPayment({ eventId, eventType, bodySha256, whopPaymentId, sellerUserId, whopProductId, totalCents, refundedCents, state, paidAt }) {
      if (seen(eventId)) return "duplicate";
      const existing = external.get(whopPaymentId);
      if (existing && existing.sellerUserId !== sellerUserId) throw new Error("external payment seller mismatch");
      const t = nowIso();
      const e = existing || { whopPaymentId, sellerUserId, createdAt: t };
      Object.assign(e, { whopProductId, totalCents, refundedCents, state, paidAt: paidAt || e.paidAt || null, updatedAt: t });
      external.set(whopPaymentId, e);
      markProcessed({ eventId, eventType, bodySha256, outcome: "applied" });
      return "applied";
    },
    async applyAccountState({ eventId, eventType, bodySha256, sellerUserId, fields, disconnect, requestId }) {
      if (seen(eventId)) return "duplicate";
      const s = sellers.get(sellerUserId);
      if (!s) throw new Error("seller missing");
      for (const k of ["verification", "canAcceptPayments", "canWithdraw", "statusCheckedAt"]) if (fields[k] !== undefined) s[k] = fields[k];
      const pending = [];
      if (disconnect && s.state !== "disconnected") {
        s.state = "disconnected";
        pending.push({ actorType: "whop", action: "seller.disconnected", subjectType: "seller", subjectId: sellerUserId, requestId, details: { eventType } });
        for (const p of products.values()) {
          if (p.sellerUserId === sellerUserId && p.status !== "paused") {
            p.status = "paused";
            touch(p);
            pending.push({ actorType: "whop", action: "product.paused", subjectType: "product", subjectId: p.id, requestId, details: { reason: "account.deleted" } });
          }
        }
      }
      touch(s);
      markProcessed({ eventId, eventType, bodySha256, outcome: "applied" });
      for (const a of pending) appendAuditSync(a);
      await auditChain;
      return "applied";
    },

    // ---- entitlements ----------------------------------------------------------------------------
    async getEntitlement(buyerUserId, orderId) {
      const e = entitlements.get(orderId);
      return e && e.buyerUserId === buyerUserId ? clone(e) : null;
    },
    async getEntitlementForProduct(buyerUserId, productId) {
      const rank = { active: 3, paused: 2, revoked: 1 };
      let best = null;
      for (const e of entitlements.values()) {
        if (e.buyerUserId !== buyerUserId || e.productId !== productId) continue;
        if (!best || rank[e.state] > rank[best.state]) best = e;
      }
      return clone(best);
    },

    // ---- refunds ---------------------------------------------------------------------------------
    /**
     * Creates a refund row. Returns { outcome, refund }:
     *  "created"     a new row
     *  "existing"    this id already exists (a replay of the same request)
     *  "in_progress" another refund for this order is still requested or pending and was touched within
     *                `openWindowMs`: one open refund per order, so a double tap cannot refund twice
     */
    async createRefund({ id, orderId, requestedBy, amountCents, openWindowMs = 15 * 60 * 1000 }) {
      const existing = refunds.get(id);
      if (existing) return { outcome: "existing", refund: clone(existing) };
      if (amountCents !== null && amountCents !== undefined && !(Number.isSafeInteger(amountCents) && amountCents > 0)) throw new Error("amount_cents check");
      const cutoff = new Date(clock.now() - openWindowMs).toISOString();
      for (const r of refunds.values()) {
        if (r.orderId === orderId && (r.state === "requested" || r.state === "pending") && r.updatedAt >= cutoff) {
          return { outcome: "in_progress", refund: null };
        }
      }
      const t = nowIso();
      const r = { id, orderId, requestedBy, amountCents: amountCents ?? null, whopRefundId: null, state: "requested", createdAt: t, updatedAt: t };
      refunds.set(id, r);
      return { outcome: "created", refund: clone(r) };
    },
    async updateRefundState(refundId, { state, whopRefundId }) {
      const r = refunds.get(refundId);
      if (!r) return null;
      r.state = state;
      const taken = whopRefundId && [...refunds.values()].some((x) => x !== r && x.whopRefundId === whopRefundId);
      if (whopRefundId && !taken) r.whopRefundId = whopRefundId;
      touch(r);
      return clone(r);
    },
    async getRefund(refundId) {
      return clone(refunds.get(refundId) || null);
    },

    // ---- idempotency -----------------------------------------------------------------------------
    async idemBegin(userId, scope, key, requestHash, nowMs, ttlMs, staleMs) {
      const id = `${userId}\n${scope}\n${key}`;
      const rec = idem.get(id);
      if (rec && rec.expiresAt > nowMs) {
        if (rec.requestHash !== requestHash) return { state: "mismatch" };
        if (rec.state === "done") return { state: "replay", status: rec.status, body: clone(rec.body) };
        if (rec.state === "in_progress" && nowMs - rec.startedAt < staleMs) return { state: "in_progress" };
      }
      idem.set(id, { requestHash, state: "in_progress", startedAt: nowMs, expiresAt: rec && rec.expiresAt > nowMs ? rec.expiresAt : nowMs + ttlMs });
      return { state: "new" };
    },
    async idemFinish(userId, scope, key, status, body) {
      const rec = idem.get(`${userId}\n${scope}\n${key}`);
      if (rec) Object.assign(rec, { state: "done", status, body: clone(body) });
    },
    async idemRelease(userId, scope, key) {
      const rec = idem.get(`${userId}\n${scope}\n${key}`);
      if (rec && rec.state === "in_progress") rec.state = "failed";
    },

    // ---- rate limits -----------------------------------------------------------------------------
    async rateHit(bucket, windowSeconds, limit, nowMs) {
      const windowMs = windowSeconds * 1000;
      const start = Math.floor(nowMs / windowMs) * windowMs;
      const id = `${bucket}\n${start}`;
      const hits = (rates.get(id) || 0) + 1;
      rates.set(id, hits);
      return { allowed: hits <= limit, retryAfterSeconds: Math.max(1, Math.ceil((start + windowMs - nowMs) / 1000)) };
    },
    async blockGet(key, nowMs) {
      const until = blocks.get(key);
      return until && until > nowMs ? Math.ceil((until - nowMs) / 1000) : 0;
    },
    async blockSet(key, untilMs) {
      blocks.set(key, Math.max(untilMs, blocks.get(key) || 0));
    },

    // ---- audit -----------------------------------------------------------------------------------
    async appendAudit(entry) {
      return appendAuditSync(entry);
    },
    /** Walks the hash chain and reports the first broken link. */
    async verifyAuditChain() {
      await auditChain;
      let prev = "";
      for (let i = 0; i < audit.length; i++) {
        const row = audit[i];
        const expected = await sha256Hex(prev + auditRowCanonical(row));
        if ((row.prevHash || "") !== prev || row.rowHash !== expected) return { ok: false, brokenAt: row.id };
        prev = row.rowHash;
      }
      return { ok: true, brokenAt: null, rows: audit.length };
    },
  };
  return store;
}
