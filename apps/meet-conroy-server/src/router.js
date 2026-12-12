// Exact routes, methods and query allow-lists (docs/API.md section 2).
// A path parameter that does not match its pattern is "not found", exactly like a missing record.

import { ApiError } from "./http/errors.js";
import { UUID_RE, WHOP_ID_RE } from "./validate.js";

const PARAM = {
  productId: UUID_RE,
  orderId: UUID_RE,
  saleId: { test: (v) => UUID_RE.test(v) || WHOP_ID_RE.pay.test(v) },
};

/**
 * Route kinds:
 *  - "public": no sign-in (health)
 *  - "user": verified user token required
 *  - "webhook": Standard Webhooks signature
 *  - "cron": CRON_SECRET
 * Every "user" route also needs a live session (not signed out, user not banned). Routes marked `stepUp`
 * open payouts or move money: they also need MFA (aal2) or a sign-in within the last 10 minutes.
 */
export const ROUTES = [
  { method: "GET", path: "/v1/health", name: "health", kind: "public" },
  { method: "POST", path: "/v1/seller", name: "sellerCreate", kind: "user", idempotent: true },
  { method: "GET", path: "/v1/seller", name: "sellerGet", kind: "user" },
  { method: "POST", path: "/v1/seller/onboarding-link", name: "sellerOnboardingLink", kind: "user", stepUp: true },
  { method: "POST", path: "/v1/seller/payouts-link", name: "sellerPayoutsLink", kind: "user", stepUp: true },
  { method: "GET", path: "/v1/products", name: "productsList", kind: "user", query: ["status", "limit", "cursor"] },
  { method: "POST", path: "/v1/products", name: "productsCreate", kind: "user", idempotent: true },
  { method: "PATCH", path: "/v1/products/:productId", name: "productsUpdate", kind: "user" },
  { method: "POST", path: "/v1/products/:productId/pause", name: "productsPause", kind: "user" },
  { method: "POST", path: "/v1/products/:productId/resume", name: "productsResume", kind: "user" },
  { method: "POST", path: "/v1/products/:productId/file-upload-url", name: "productsFileUploadUrl", kind: "user" },
  { method: "POST", path: "/v1/products/:productId/file-confirm", name: "productsFileConfirm", kind: "user" },
  { method: "POST", path: "/v1/products/:productId/file-download", name: "productsFileDownload", kind: "user" },
  { method: "POST", path: "/v1/checkouts", name: "checkoutsCreate", kind: "user", idempotent: true },
  { method: "GET", path: "/v1/orders/:orderId", name: "ordersGet", kind: "user" },
  { method: "POST", path: "/v1/orders/:orderId/download", name: "ordersDownload", kind: "user" },
  { method: "GET", path: "/v1/sales", name: "salesList", kind: "user", query: ["status", "limit", "cursor"] },
  { method: "POST", path: "/v1/sales/:saleId/refund", name: "salesRefund", kind: "user", idempotent: true, stepUp: true },
  { method: "POST", path: "/v1/webhooks/whop", name: "whopWebhook", kind: "webhook" },
  { method: "POST", path: "/v1/internal/tick", name: "tick", kind: "cron" },
];

const compiled = ROUTES.map((r) => ({ ...r, segments: r.path.split("/").slice(1) }));

function matchSegments(segments, parts) {
  if (segments.length !== parts.length) return null;
  const params = {};
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.startsWith(":")) {
      const name = seg.slice(1);
      const value = parts[i];
      if (!PARAM[name].test(value)) return { invalidParam: true };
      params[name] = value;
    } else if (seg !== parts[i]) {
      return null;
    }
  }
  return { params };
}

/** Throws 400 for unsafe paths. Returns the path below BASE_PATH, or null when it is outside it. */
export function normalisePath(url, basePath) {
  const raw = url.pathname;
  if (raw.length > 512 || raw.includes("..") || raw.includes("//") || raw.includes("\\") || /%2f|%5c|%2e/i.test(raw)) {
    throw new ApiError("invalid_request");
  }
  if (!basePath) return raw;
  if (raw === basePath) return "/";
  if (!raw.startsWith(basePath + "/")) return null;
  return raw.slice(basePath.length);
}

/**
 * @param {string} method
 * @param {string} path
 * @param {URLSearchParams} query
 * @param {{ tickRoute?: boolean, only?: string[] }} options
 */
export function matchRoute(method, path, query, options = {}) {
  const parts = path.split("/").slice(1);
  const allowed = [];
  let hitInvalidParam = false;
  for (const route of compiled) {
    if (route.name === "tick" && options.tickRoute === false) continue;
    if (options.only && !options.only.includes(route.kind)) continue;
    const m = matchSegments(route.segments, parts);
    if (!m) continue;
    if (m.invalidParam) {
      hitInvalidParam = true;
      continue;
    }
    if (route.method !== method) {
      allowed.push(route.method);
      continue;
    }
    // Query allow-list: unknown or repeated parameters are refused.
    const seen = new Set();
    for (const key of query.keys()) {
      if (!(route.query || []).includes(key) || seen.has(key)) {
        throw new ApiError("invalid_request", { fields: [{ field: key.slice(0, 32), rule: "unknown_query_parameter" }] });
      }
      seen.add(key);
    }
    return { route, params: m.params };
  }
  if (allowed.length) throw new ApiError("method_not_allowed", { allow: [...new Set(allowed)].join(", ") });
  if (hitInvalidParam) throw new ApiError("not_found");
  throw new ApiError("not_found");
}

/** Whether any route exists for this path (any method), for CORS preflight decisions. */
export function pathExists(path, options = {}) {
  const parts = path.split("/").slice(1);
  return compiled.some((r) => {
    if (r.name === "tick" && options.tickRoute === false) return false;
    if (options.only && !options.only.includes(r.kind)) return false;
    const m = matchSegments(r.segments, parts);
    return m && !m.invalidParam;
  });
}
