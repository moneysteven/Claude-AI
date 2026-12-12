// FileStore adapter for Supabase Storage (docs/DESIGN.md section 7.5): a PRIVATE bucket, signed URLs through
// Storage's REST API with fetch. Keys are always made by the server (<sellerId>/<productId>/<32 hex>).
// The bucket's own limits (adapters/sql/schema.sql: 200 MB, an allow-list of content types) are enforced by
// Storage on upload. Before the first signed URL, the adapter reads the bucket and refuses to work unless
// Storage says it is private (public: false): a bucket made public by mistake would serve every file to
// anyone with its path. The check fails closed and is repeated until it passes.

import { supabaseBase } from "./store-supabase.js";

const KEY_RE = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f]{32}$/;
const BUCKET_RE = /^[a-z0-9][a-z0-9-]{1,62}$/;
const UPLOAD_URL_TTL_MS = 2 * 3600 * 1000; // Supabase signed upload URLs last two hours

export class FileStoreError extends Error {
  constructor(op, status) {
    super(`files_${op}_${status}`);
    this.name = "FileStoreError";
    this.status = status;
  }
}

/**
 * @param {{ url: string, serviceRoleKey: string, bucket: string, clock: { now(): number }, fetchFn?: typeof fetch }} opts
 */
export function createSupabaseFiles(opts) {
  const origin = supabaseBase(opts.url);
  if (!BUCKET_RE.test(opts.bucket || "")) throw new Error("PRODUCT_FILES_BUCKET is not a bucket name");
  const bucket = opts.bucket;
  const fetchFn = opts.fetchFn || ((...a) => fetch(...a));
  const key = opts.serviceRoleKey;
  const headers = { apikey: key, "Content-Type": "application/json" };
  if (/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key)) headers.Authorization = `Bearer ${key}`;
  const storage = `${origin}/storage/v1`;

  const path = (k) => {
    if (!KEY_RE.test(k)) throw new Error("file key");
    return k.split("/").map(encodeURIComponent).join("/");
  };

  async function call(op, url, body) {
    let res;
    try {
      res = await fetchFn(url, { method: "POST", headers, body: JSON.stringify(body), redirect: "manual", signal: AbortSignal.timeout(8000) });
    } catch {
      throw new FileStoreError(op, 0);
    }
    const text = await res.text();
    if (res.status < 200 || res.status >= 300) throw new FileStoreError(op, res.status);
    return text ? JSON.parse(text) : null;
  }

  let privateChecked = null;
  /** Reads the bucket once and requires public: false. Any failure refuses the operation. */
  function ensurePrivate() {
    if (!privateChecked) {
      privateChecked = (async () => {
        let res;
        try {
          res = await fetchFn(`${storage}/bucket/${encodeURIComponent(bucket)}`, {
            method: "GET",
            headers: Object.fromEntries(Object.entries(headers).filter(([h]) => h !== "Content-Type")),
            redirect: "manual",
            signal: AbortSignal.timeout(8000),
          });
        } catch {
          throw new FileStoreError("bucket", 0);
        }
        const text = await res.text();
        if (res.status !== 200) throw new FileStoreError("bucket", res.status);
        let info = null;
        try {
          info = JSON.parse(text);
        } catch {
          info = null;
        }
        if (!info || info.public !== false) throw new FileStoreError("bucket_not_private", 500);
      })().catch((err) => {
        privateChecked = null;
        throw err;
      });
    }
    return privateChecked;
  }

  /** Accepts only a signed path that Storage returned for this bucket and key; never an arbitrary URL. */
  function signedUrl(relative, k, kind) {
    if (typeof relative !== "string" || !relative.startsWith(`/object/${kind}/${bucket}/`)) throw new FileStoreError(kind, 502);
    const full = new URL(storage + relative);
    if (full.origin !== origin || !full.pathname.endsWith(`/${path(k)}`) || !full.searchParams.get("token")) throw new FileStoreError(kind, 502);
    return full.href;
  }

  return {
    kind: "supabase",
    async createUploadUrl(k, contentType, maxBytes) {
      void contentType;
      void maxBytes;
      path(k);
      await ensurePrivate();
      const out = await call("upload_sign", `${storage}/object/upload/sign/${bucket}/${path(k)}`, {});
      return { url: signedUrl(out && out.url, k, "upload/sign"), expiresAt: new Date(opts.clock.now() + UPLOAD_URL_TTL_MS).toISOString() };
    },
    async createDownloadUrl(k, ttlSeconds) {
      const ttl = Math.max(10, Math.min(300, Math.floor(ttlSeconds)));
      path(k);
      await ensurePrivate();
      const out = await call("sign", `${storage}/object/sign/${bucket}/${path(k)}`, { expiresIn: ttl });
      return { url: signedUrl(out && (out.signedURL || out.signedUrl), k, "sign"), expiresAt: new Date(opts.clock.now() + ttl * 1000).toISOString() };
    },
    async exists(k) {
      path(k); // validates the key
      const slash = k.lastIndexOf("/");
      const out = await call("list", `${storage}/object/list/${bucket}`, { prefix: k.slice(0, slash), search: k.slice(slash + 1), limit: 2, offset: 0 });
      return Array.isArray(out) && out.some((o) => o && o.name === k.slice(slash + 1));
    },
  };
}
