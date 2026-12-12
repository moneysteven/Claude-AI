// Opaque list cursors: base64url of [createdAt, id]. Decoding is strict; anything else is a 400.

import { ApiError } from "./http/errors.js";
import { bytesToBase64Url, base64UrlToBytes, utf8 } from "./crypto.js";

const ID_RE = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|pay_[A-Za-z0-9]{4,64})$/;

export function encodeCursor(createdAt, id) {
  return bytesToBase64Url(utf8(JSON.stringify([createdAt, id])));
}

export function decodeCursor(cursor) {
  if (cursor === null || cursor === undefined) return null;
  const bad = () => new ApiError("invalid_request", { fields: [{ field: "cursor", rule: "cursor" }] });
  const bytes = base64UrlToBytes(cursor);
  if (!bytes) throw bad();
  let value;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw bad();
  }
  if (!Array.isArray(value) || value.length !== 2) throw bad();
  const [createdAt, id] = value;
  if (typeof createdAt !== "string" || createdAt.length > 40 || !Number.isFinite(Date.parse(createdAt))) throw bad();
  if (typeof id !== "string" || !ID_RE.test(id)) throw bad();
  return { createdAt, id };
}

/** Builds { items, nextCursor } from a store page ({ items, hasMore }) and a key getter. */
export function page(result, keyOf) {
  const last = result.items[result.items.length - 1];
  return { items: result.items, nextCursor: result.hasMore && last ? encodeCursor(...keyOf(last)) : null };
}
