// Store adapter for Supabase (docs/DESIGN.md section 7.1): every Store method is one SQL function in schema
// mc_api (adapters/sql/schema.sql), called through PostgREST's RPC endpoint with fetch. No database driver,
// so the server keeps zero dependencies. Each function runs in one transaction.
//
// Security
// - The service-role key is sent only to SUPABASE_URL (https, checked at start), never logged.
// - Errors carry the function name, HTTP status and Postgres error code only (server logs; never clients).

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

export class StoreError extends Error {
  constructor(fn, status, code) {
    super(`store_${fn}_${status}${code ? `_${code}` : ""}`);
    this.name = "StoreError";
    this.fn = fn;
    this.status = status;
    this.code = code || null;
  }
}

function authHeaders(serviceKey) {
  // Legacy service_role keys are JWTs and go in both headers. New secret keys (sb_secret_...) go in
  // apikey only; Supabase's gateway rejects a non-JWT Authorization value.
  const h = { apikey: serviceKey };
  if (/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(serviceKey)) h.Authorization = `Bearer ${serviceKey}`;
  return h;
}

export function supabaseBase(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    throw new Error("SUPABASE_URL is not a URL");
  }
  if (u.protocol !== "https:" || u.username || u.password || (u.pathname !== "/" && u.pathname !== "")) throw new Error("SUPABASE_URL must be an https origin");
  return u.origin;
}

async function readText(res) {
  const text = await res.text();
  if (text.length > MAX_RESPONSE_BYTES) throw new Error("store response too large");
  return text;
}

/**
 * @param {{ url: string, serviceRoleKey: string, fetchFn?: typeof fetch, timeoutMs?: number }} opts
 */
export function createSupabaseStore(opts) {
  const origin = supabaseBase(opts.url);
  if (typeof opts.serviceRoleKey !== "string" || opts.serviceRoleKey.length < 20) throw new Error("SUPABASE_SERVICE_ROLE_KEY missing");
  const headers = {
    ...authHeaders(opts.serviceRoleKey),
    "Content-Type": "application/json",
    Accept: "application/json",
    "Content-Profile": "mc_api",
    "Accept-Profile": "mc_api",
  };
  const fetchFn = opts.fetchFn || ((...a) => fetch(...a));
  const timeoutMs = opts.timeoutMs || 8000;

  async function rpc(fn, p) {
    let res;
    try {
      res = await fetchFn(`${origin}/rest/v1/rpc/${fn}`, {
        method: "POST",
        headers,
        body: JSON.stringify({ p }),
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new StoreError(fn, 0, "network");
    }
    const text = await readText(res);
    if (res.status < 200 || res.status >= 300) {
      let code = null;
      try {
        const body = JSON.parse(text);
        code = body && typeof body.code === "string" ? body.code.slice(0, 16) : null;
      } catch {
        // ignore
      }
      throw new StoreError(fn, res.status, code);
    }
    return text ? JSON.parse(text) : null;
  }

  return {
    kind: "supabase",
    rpc,

    getUserContact: (userId) => rpc("get_user_contact", { userId }),
    getSessionStatus: (userId, sessionId) => rpc("get_session_status", { userId, sessionId }),

    getSeller: (userId) => rpc("get_seller", { userId }),
    getSellerByWhopAccount: (bizId) => rpc("get_seller_by_whop_account", { bizId }),
    beginSellerCreate: (userId, { country, leaseId, leaseSeconds } = {}) =>
      rpc("begin_seller_create", { userId, country: country || null, leaseId: leaseId || null, leaseSeconds: leaseSeconds || null }),
    releaseSellerLease: (userId, leaseId) => rpc("release_seller_lease", { userId, leaseId }),
    setSellerAccount: (userId, bizId) => rpc("set_seller_account", { userId, bizId }),
    markSellerConflict: (userId, leaseId) => rpc("mark_seller_conflict", { userId, leaseId }),
    updateSellerStatus: (userId, fields) => rpc("update_seller_status", { userId, fields }),

    createProduct: (row) => rpc("create_product", row),
    setWhopProductId: (productId, prodId) => rpc("set_whop_product_id", { productId, prodId }),
    getProductForSeller: (sellerUserId, productId) => rpc("get_product_for_seller", { sellerUserId, productId }),
    getProduct: (productId) => rpc("get_product", { productId }),
    listProductsForSeller: (sellerUserId, { status = "all", limit = 20, after = null } = {}) =>
      rpc("list_products_for_seller", { sellerUserId, status, limit, after }),
    updateProduct: (sellerUserId, productId, patch) => rpc("update_product", { sellerUserId, productId, patch }),
    setProductStatus: (sellerUserId, productId, status) => rpc("set_product_status", { sellerUserId, productId, status }),
    setPendingFileKey: (sellerUserId, productId, key) => rpc("set_pending_file_key", { sellerUserId, productId, key }),
    confirmProductFile: (sellerUserId, productId, key) => rpc("confirm_product_file", { sellerUserId, productId, key }),

    createOrder: (row) => rpc("create_order", { row }),
    getOrder: (orderId) => rpc("get_order", { orderId }),
    getOrderForBuyer: (buyerUserId, orderId) => rpc("get_order_for_buyer", { buyerUserId, orderId }),
    getSaleForSeller: (sellerUserId, orderId) => rpc("get_sale_for_seller", { sellerUserId, orderId }),
    findOpenOrder: (buyerUserId, productId, priceCents, sinceIso, nowIso) =>
      rpc("find_open_order", { buyerUserId, productId, priceCents, sinceIso, nowIso }),
    setOrderCheckout: (orderId, chId, planId, purchaseUrl) => rpc("set_order_checkout", { orderId, chId, planId, purchaseUrl }),
    listOpenOrdersForProduct: (productId) => rpc("list_open_orders_for_product", { productId }),
    expireOrder: (orderId) => rpc("expire_order", { orderId }),
    listExpirableOrders: (nowIso, limit) => rpc("list_expirable_orders", { nowIso, limit }),
    listStaleOpenOrders: (beforeIso, limit) => rpc("list_stale_open_orders", { beforeIso, limit }),
    setOrderDisplayState: (orderId, state) => rpc("set_order_display_state", { orderId, state }),
    listOrdersNeedingFeeCheck: (limit) => rpc("list_orders_needing_fee_check", { limit }),
    setOrderFeeSeen: (orderId, cents, audit, { hold = false } = {}) => rpc("set_order_fee_seen", { orderId, cents, audit: audit || null, hold }),

    listSalesForSeller: (sellerUserId, { status = "all", limit = 20, after = null } = {}) =>
      rpc("list_sales_for_seller", { sellerUserId, status, limit, after }),
    getExternalPaymentForSeller: (sellerUserId, payId) => rpc("get_external_payment_for_seller", { sellerUserId, payId }),

    hasProcessedEvent: (eventId) => rpc("has_processed_event", { eventId }),
    recordProcessedEvent: (input) => rpc("record_processed_event", input),
    applyPaymentState: (input) => rpc("apply_payment_state", input),
    recordExternalPayment: (input) => rpc("record_external_payment", input),
    applyAccountState: (input) => rpc("apply_account_state", input),

    getEntitlement: (buyerUserId, orderId) => rpc("get_entitlement", { buyerUserId, orderId }),
    getEntitlementForProduct: (buyerUserId, productId) => rpc("get_entitlement_for_product", { buyerUserId, productId }),

    createRefund: (row) => rpc("create_refund", { ...row, amountCents: row.amountCents ?? null }),  // -> { outcome, refund }
    updateRefundState: (refundId, { state, whopRefundId } = {}) => rpc("update_refund_state", { refundId, state, whopRefundId: whopRefundId || null }),
    getRefund: (refundId) => rpc("get_refund", { refundId }),

    idemBegin: (userId, scope, key, requestHash, nowMs, ttlMs, staleMs) =>
      rpc("idem_begin", { userId, scope, key, requestHash, nowMs, ttlMs, staleMs }),
    idemFinish: (userId, scope, key, status, body) => rpc("idem_finish", { userId, scope, key, status, body }),
    idemRelease: (userId, scope, key) => rpc("idem_release", { userId, scope, key }),

    rateHit: (bucket, windowSeconds, limit, nowMs) => rpc("rate_hit", { bucket, windowSeconds, limit, nowMs }),
    blockGet: (key, nowMs) => rpc("block_get", { key, nowMs }),
    blockSet: (key, untilMs) => rpc("block_set", { key, untilMs }),

    appendAudit: (entry) => rpc("append_audit", { entry }),
    verifyAuditChain: () => rpc("verify_audit_chain", {}),
  };
}
