// Standard Webhooks verification with Whop's key rule (docs/DESIGN.md section 6.2).
// - headers webhook-id, webhook-timestamp, webhook-signature (case-insensitive)
// - |now - timestamp| <= 300 s, both directions
// - signed content: "<id>.<timestamp>." + raw body bytes
// - key: the UTF-8 bytes of the WHOLE secret string, "ws_" prefix included, no base64 decoding
//   (@whop/sdk 2.8.1 helpers/verifyWebhook: "Whop's backend HMACs with the *literal bytes* of the secret")
// - signature header may hold several space-separated "v1,<base64>" entries; one constant-time match passes
// - during rotation, every configured secret is tried

import { base64ToBytes, hmacSha256, timingSafeEqual, utf8 } from "../crypto.js";

export const TOLERANCE_SECONDS = 300;
const ID_RE = /^[A-Za-z0-9_-]{1,255}$/;
const TS_RE = /^\d{1,12}$/;
const MAX_SIGNATURE_HEADER = 2048;
const MAX_ENTRIES = 10;

export class WebhookVerificationError extends Error {
  constructor(reason) {
    super(reason);
    this.name = "WebhookVerificationError";
    this.reason = reason;
  }
}

function concat(a, b) {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

/**
 * @param {{ headers: Headers, body: Uint8Array, secrets: readonly string[], nowMs: number }} input
 * @returns {Promise<{ id: string, timestamp: number }>}
 */
export async function verifyWebhook({ headers, body, secrets, nowMs }) {
  const id = headers.get("webhook-id");
  const ts = headers.get("webhook-timestamp");
  const sigHeader = headers.get("webhook-signature");
  if (!id || !ts || !sigHeader) throw new WebhookVerificationError("missing_headers");
  if (!ID_RE.test(id)) throw new WebhookVerificationError("bad_id");
  if (!TS_RE.test(ts)) throw new WebhookVerificationError("bad_timestamp");
  if (sigHeader.length > MAX_SIGNATURE_HEADER) throw new WebhookVerificationError("bad_signature_header");
  const timestamp = Number(ts);
  const now = Math.floor(nowMs / 1000);
  if (Math.abs(now - timestamp) > TOLERANCE_SECONDS) throw new WebhookVerificationError("timestamp_out_of_range");

  const candidates = [];
  for (const entry of sigHeader.split(" ").filter(Boolean).slice(0, MAX_ENTRIES)) {
    const comma = entry.indexOf(",");
    if (comma < 0) continue;
    if (entry.slice(0, comma) !== "v1") continue;
    const bytes = base64ToBytes(entry.slice(comma + 1));
    if (bytes && bytes.length === 32) candidates.push(bytes);
  }
  if (candidates.length === 0) throw new WebhookVerificationError("no_v1_signature");

  const signed = concat(utf8(`${id}.${ts}.`), body);
  let matched = false;
  for (const secret of secrets) {
    if (!secret) continue;
    const expected = await hmacSha256(utf8(secret), signed);
    for (const c of candidates) {
      // Evaluate every candidate (no early exit) so timing does not reveal which one matched.
      if (timingSafeEqual(expected, c)) matched = true;
    }
  }
  if (!matched) throw new WebhookVerificationError("signature_mismatch");
  return { id, timestamp };
}
