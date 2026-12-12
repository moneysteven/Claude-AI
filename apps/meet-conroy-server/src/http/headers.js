// Security headers on every response, errors and 404s included (docs/DESIGN.md section 9.5),
// and strict CORS: exactly APP_ORIGIN, no credentials (section 9.4).

import { errorBody } from "./errors.js";

export const SECURITY_HEADERS = Object.freeze({
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Cache-Control": "no-store",
});

export const CORS_METHODS = ["GET", "POST", "PATCH", "OPTIONS"];
export const CORS_HEADERS = ["authorization", "content-type", "idempotency-key"];

/** Applies security headers (and removes anything that names the server) to a Response's headers. */
export function withSecurityHeaders(headers, requestId) {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
  headers.set("X-Request-Id", requestId);
  headers.delete("Server");
  headers.delete("X-Powered-By");
  return headers;
}

export function corsHeaders(headers, origin) {
  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Access-Control-Expose-Headers", "X-Request-Id, Retry-After");
  headers.append("Vary", "Origin");
  return headers;
}

export function preflightHeaders(headers, origin) {
  corsHeaders(headers, origin);
  headers.set("Access-Control-Allow-Methods", CORS_METHODS.join(", "));
  headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key");
  headers.set("Access-Control-Max-Age", "600");
  return headers;
}

/** True when a preflight asks only for methods and headers we allow. */
export function preflightAllowed(request) {
  const method = (request.headers.get("access-control-request-method") || "").toUpperCase();
  if (!CORS_METHODS.includes(method) || method === "OPTIONS") return false;
  const raw = request.headers.get("access-control-request-headers");
  if (!raw) return true;
  return raw
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean)
    .every((h) => CORS_HEADERS.includes(h));
}

export function jsonResponse(status, body, extraHeaders = {}) {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8" });
  for (const [k, v] of Object.entries(extraHeaders)) if (v !== undefined && v !== null) headers.set(k, String(v));
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
}

export function errorResponse(err, requestId) {
  const extra = {};
  if (err.retryAfter) extra["Retry-After"] = String(Math.max(1, Math.ceil(err.retryAfter)));
  if (err.allow) extra.Allow = err.allow;
  return jsonResponse(err.status, errorBody(err.code, requestId, err.fields), extra);
}
