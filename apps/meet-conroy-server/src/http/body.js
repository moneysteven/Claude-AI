// Request body reading with a hard byte cap, enforced while streaming (not only from Content-Length),
// and JSON parsing that refuses __proto__ / constructor / prototype keys at any depth.

import { ApiError } from "./errors.js";

export const API_BODY_LIMIT = 16 * 1024;
export const WEBHOOK_BODY_LIMIT = 256 * 1024;

/**
 * Reads the raw body bytes, stopping as soon as `limit` is exceeded (413).
 * @param {Request} request
 * @param {number} limit
 * @returns {Promise<Uint8Array>}
 */
export async function readBodyBytes(request, limit) {
  const declared = request.headers.get("content-length");
  if (declared !== null) {
    if (!/^\d{1,12}$/.test(declared)) throw new ApiError("invalid_request");
    if (Number(declared) > limit) throw new ApiError("payload_too_large");
  }
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        try {
          await reader.cancel();
        } catch {
          // ignore
        }
        throw new ApiError("payload_too_large");
      }
      chunks.push(value);
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // ignore
    }
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

class ForbiddenKey extends Error {}

/** JSON.parse that refuses dangerous keys at any depth. Throws ApiError(invalid_request). */
export function parseJsonStrict(text) {
  try {
    return JSON.parse(text, (key, value) => {
      if (FORBIDDEN_KEYS.has(key)) throw new ForbiddenKey();
      return value;
    });
  } catch (err) {
    if (err instanceof ForbiddenKey) throw new ApiError("invalid_request", { fields: [{ field: "(body)", rule: "forbidden_key" }] });
    throw new ApiError("invalid_request", { fields: [{ field: "(body)", rule: "json" }] });
  }
}

/**
 * Reads a JSON request body for our own endpoints.
 * - empty body -> {}
 * - non-empty body requires Content-Type application/json (415 otherwise)
 * - 16 KB cap (413)
 */
export async function readJsonBody(request, limit = API_BODY_LIMIT) {
  const bytes = await readBodyBytes(request, limit);
  if (bytes.length === 0) return {};
  const type = (request.headers.get("content-type") || "").toLowerCase();
  if (!/^application\/json\s*(;\s*charset=utf-8\s*)?$/.test(type)) throw new ApiError("unsupported_media_type");
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new ApiError("invalid_request", { fields: [{ field: "(body)", rule: "utf8" }] });
  }
  if (text.trim() === "") return {};
  return parseJsonStrict(text);
}
