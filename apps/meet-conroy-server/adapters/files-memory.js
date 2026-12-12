// In-memory FileStore for tests and local runs. Refused in production.
// createUploadUrl / createDownloadUrl / exists, like adapters/files-supabase.js.

import { randomHex } from "../src/crypto.js";

export function createMemoryFiles({ clock, whopEnv } = {}) {
  if (whopEnv === "production") throw new Error("The memory file store is refused in production.");
  const objects = new Map(); // key -> { contentType, size }
  const uploads = new Map(); // token -> { key, contentType, maxBytes, expiresAt }
  return {
    kind: "memory",
    async createUploadUrl(key, contentType, maxBytes) {
      const token = randomHex(16);
      const expiresAt = clock.now() + 2 * 3600 * 1000;
      uploads.set(token, { key, contentType, maxBytes, expiresAt });
      return { url: `https://files.invalid/upload/${encodeURI(key)}?token=${token}`, expiresAt: new Date(expiresAt).toISOString() };
    },
    async createDownloadUrl(key, ttlSeconds) {
      if (!objects.has(key)) throw new Error("object missing");
      const expiresAt = clock.now() + ttlSeconds * 1000;
      return { url: `https://files.invalid/download/${encodeURI(key)}?token=${randomHex(16)}`, expiresAt: new Date(expiresAt).toISOString() };
    },
    async exists(key) {
      return objects.has(key);
    },
    /** test/local helper: simulates the browser's PUT to an upload URL */
    putFromUploadUrl(url, size = 1) {
      const token = new URL(url).searchParams.get("token");
      const u = uploads.get(token);
      if (!u || u.expiresAt < clock.now() || size > u.maxBytes) throw new Error("upload refused");
      objects.set(u.key, { contentType: u.contentType, size });
      uploads.delete(token);
      return u.key;
    },
  };
}
