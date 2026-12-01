// Tiny Supabase client for the public website (BRIEF §1 of the dashboard
// brief). No supabase-js: plain fetch to PostgREST RPCs and the Storage REST
// API with the public (anon / publishable) key from the build env.
//
//   VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY  (see .env.example)
//
// When either is unset (static build, Artifact demo) `enabled` is false and
// every caller keeps today's behaviour (mailto / call / WhatsApp). When the
// backend is set but unreachable, rpc() throws a BackendError with
// `user === false` and callers fall back the same way.

const URL_ = String(import.meta.env?.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
const KEY = String(import.meta.env?.VITE_SUPABASE_ANON_KEY || "");

export const enabled = !!(URL_ && KEY);

// Set after the first network failure: analytics stop for the rest of the page
// (no stream of connection errors when the backend is unreachable).
let down = false;

const headers = (extra) => {
  const h = { apikey: KEY, ...extra };
  // Legacy anon keys are JWTs and go in Authorization too; new publishable keys (sb_publishable_…) are not JWTs.
  if (KEY.startsWith("eyJ")) h.Authorization = `Bearer ${KEY}`;
  return h;
};

/** `user`: the message is ready to show the customer (validation / rate limit). Otherwise: fall back. */
export class BackendError extends Error {
  constructor(message, { user = false, status = 0 } = {}) { super(message); this.user = user; this.status = status; }
}

async function request(path, init, timeout) {
  if (!enabled) throw new BackendError("backend off");
  const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const t = ctl && setTimeout(() => ctl.abort(), timeout);
  let res;
  try {
    res = await fetch(URL_ + path, { ...init, signal: ctl?.signal });
  } catch (err) {
    const timeout = err?.name === "AbortError";
    if (!timeout) down = true;
    throw new BackendError(timeout ? "timeout" : "network");
  } finally { clearTimeout(t); }
  let body = null;
  try { body = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    // Website RPCs raise customer-ready messages with SQLSTATE P0001.
    const user = res.status === 400 && body?.code === "P0001" && typeof body.message === "string";
    throw new BackendError(user ? body.message : `HTTP ${res.status}`, { user, status: res.status });
  }
  return body;
}

/** POST /rest/v1/rpc/<fn> with a JSON body; resolves to the JSON result. */
export const rpc = (fn, args = {}, { timeout = 10000, keepalive = false } = {}) =>
  request(`/rest/v1/rpc/${fn}`, {
    method: "POST", keepalive,
    headers: headers({ "Content-Type": "application/json", Accept: "application/json" }),
    body: JSON.stringify(args),
  }, timeout);

/** Random UUID (crypto.randomUUID needs a secure context; fall back to getRandomValues). */
export function uuid() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// ------------------------------------------------------------ quote photo
const EXT = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif" };
const MAX = 10 * 1024 * 1024;

/** Other image types (GIF, AVIF, BMP…) are redrawn as JPEG; the bucket takes JPEG, PNG, WebP and HEIC only. */
async function asAccepted(file) {
  if (EXT[file.type]) return file;
  const bmp = await createImageBitmap(file);
  const c = document.createElement("canvas");
  c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("encode"))), "image/jpeg", 0.9));
}

/**
 * Uploads the opening photo to the private `quote-photos` bucket as
 * incoming/<uuid>.<ext> (the website may upload there but never read or list).
 * Resolves to the stored path for submit_quote's photo_path.
 */
export async function uploadQuotePhoto(file) {
  const blob = await asAccepted(file);
  if (blob.size > MAX) throw new BackendError("Photos must be an image up to 10 MB.", { user: true });
  const path = `incoming/${uuid()}.${EXT[blob.type] || "jpg"}`;
  await request(`/storage/v1/object/quote-photos/${path}`, {
    method: "POST",
    headers: headers({ "Content-Type": blob.type || "image/jpeg", "x-upsert": "false", "cache-control": "3600" }),
    body: blob,
  }, 60000);
  return path;
}

// ------------------------------------------------------------ site events
// Anonymous, fire-and-forget, batched: ONE log_site_events request per flush
// (up to 20 events). If that RPC is missing (older database) the page falls
// back to one log_site_event call per event. Only event names and non-personal props
// (product slug, category, finish, step, branch slug, path). Never blocks UI.
let sid = "";
try { sid = sessionStorage.getItem("hs-sid") || ""; if (!sid) { sid = uuid(); sessionStorage.setItem("hs-sid", sid); } } catch { sid = sid || (enabled ? uuid() : ""); }

const queue = [];
let timer = 0, sent = 0;
const CAP = 50; // per page load; the database also rate-limits (60 / session / minute)

let batchRpc = true;
const BATCH = 20; // log_site_events stores at most 20 per call

function flush(keepalive = false) {
  clearTimeout(timer); timer = 0;
  if (down) { queue.length = 0; return; }
  while (queue.length) {
    const batch = queue.splice(0, BATCH);
    const one = () => batch.forEach(([name, props]) =>
      rpc("log_site_event", { name, props }, { timeout: 8000, keepalive }).catch(() => {}));
    if (!batchRpc) { one(); continue; }
    rpc("log_site_events", { events: batch.map(([name, props]) => ({ name, props })) }, { timeout: 8000, keepalive })
      .catch((ex) => { if (ex.status === 404) { batchRpc = false; one(); } }); // analytics never matter more than the page
  }
}

/** Queue an event; flushed after a short idle or when the page is hidden. */
export function track(name, props = {}) {
  if (!enabled || down || sent >= CAP) return;
  sent++;
  queue.push([name, { ...props, sid }]);
  if (!timer) timer = setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(() => flush(), { timeout: 2000 }) : flush()), 1500);
}

if (enabled && typeof window !== "undefined") {
  addEventListener("pagehide", () => flush(true));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(true); });
}
