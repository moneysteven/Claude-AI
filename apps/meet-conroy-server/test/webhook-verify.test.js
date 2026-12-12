import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyWebhook, WebhookVerificationError, TOLERANCE_SECONDS } from "../src/webhooks/verify.js";
import { TEST_WEBHOOK_SECRET, TEST_WEBHOOK_SECRET_NEXT, signWebhook } from "./helpers/harness.js";

const NOW = Date.parse("2026-12-12T18:00:00.000Z");
const TS = Math.floor(NOW / 1000);
const enc = (s) => new TextEncoder().encode(s);

function headers(id, ts, sig) {
  const h = new Headers();
  if (id !== undefined) h.set("webhook-id", id);
  if (ts !== undefined) h.set("webhook-timestamp", String(ts));
  if (sig !== undefined) h.set("webhook-signature", sig);
  return h;
}

async function expectReject(args, reason) {
  await assert.rejects(verifyWebhook(args), (e) => e instanceof WebhookVerificationError && e.reason === reason, reason);
}

const body = '{"id":"msg_abc","api_version":"v1","type":"payment.succeeded","data":{"id":"pay_1234"}}';
const id = "msg_abc";

test("webhook.known_answer: the key is the UTF-8 bytes of the whole ws_ secret (SDK 2.8.1 rule)", async () => {
  // Independent computation with node:crypto, prefix included and no base64 decode.
  const expected = createHmac("sha256", Buffer.from(TEST_WEBHOOK_SECRET, "utf8")).update(`${id}.${TS}.${body}`).digest("base64");
  assert.equal(signWebhook(TEST_WEBHOOK_SECRET, id, TS, body), expected);
  const out = await verifyWebhook({ headers: headers(id, TS, `v1,${expected}`), body: enc(body), secrets: [TEST_WEBHOOK_SECRET], nowMs: NOW });
  assert.deepEqual(out, { id, timestamp: TS });
  // The Svix convention (base64-decode the part after the prefix) gives a different key and must NOT verify.
  const svixKey = Buffer.from(TEST_WEBHOOK_SECRET.split("_").slice(1).join("_"), "base64");
  const svixSig = createHmac("sha256", svixKey).update(`${id}.${TS}.${body}`).digest("base64");
  await expectReject({ headers: headers(id, TS, `v1,${svixSig}`), body: enc(body), secrets: [TEST_WEBHOOK_SECRET], nowMs: NOW }, "signature_mismatch");
});

test("webhook.rejects: tampered body, wrong secret, missing headers, old and future timestamps", async () => {
  const good = `v1,${signWebhook(TEST_WEBHOOK_SECRET, id, TS, body)}`;
  const base = { body: enc(body), secrets: [TEST_WEBHOOK_SECRET], nowMs: NOW };

  await expectReject({ ...base, headers: headers(id, TS, good), body: enc(body.replace("pay_1234", "pay_9999")) }, "signature_mismatch");
  await expectReject({ ...base, headers: headers(id, TS, good), body: enc(body + " ") }, "signature_mismatch");
  await expectReject({ ...base, headers: headers(id, TS, `v1,${signWebhook("ws_some_other_secret_value", id, TS, body)}`) }, "signature_mismatch");
  await expectReject({ ...base, headers: headers("msg_other", TS, good) }, "signature_mismatch");
  await expectReject({ ...base, headers: headers(id, TS + 1, good) }, "signature_mismatch");
  await expectReject({ ...base, headers: headers(undefined, TS, good) }, "missing_headers");
  await expectReject({ ...base, headers: headers(id, undefined, good) }, "missing_headers");
  await expectReject({ ...base, headers: headers(id, TS, undefined) }, "missing_headers");
  await expectReject({ ...base, headers: headers(id, "12.5", good) }, "bad_timestamp");
  await expectReject({ ...base, headers: headers(id, "-1", good) }, "bad_timestamp");
  await expectReject({ ...base, headers: headers("bad id with spaces", TS, good) }, "bad_id");

  const old = TS - TOLERANCE_SECONDS - 1;
  await expectReject({ ...base, headers: headers(id, old, `v1,${signWebhook(TEST_WEBHOOK_SECRET, id, old, body)}`) }, "timestamp_out_of_range");
  const future = TS + TOLERANCE_SECONDS + 1;
  await expectReject({ ...base, headers: headers(id, future, `v1,${signWebhook(TEST_WEBHOOK_SECRET, id, future, body)}`) }, "timestamp_out_of_range");
  // The edges of the window pass.
  for (const edge of [TS - TOLERANCE_SECONDS, TS + TOLERANCE_SECONDS]) {
    await verifyWebhook({ ...base, headers: headers(id, edge, `v1,${signWebhook(TEST_WEBHOOK_SECRET, id, edge, body)}`) });
  }
  // Only v1 entries count; other versions, bad base64 and short digests are ignored.
  await expectReject({ ...base, headers: headers(id, TS, good.replace("v1,", "v2,")) }, "no_v1_signature");
  await expectReject({ ...base, headers: headers(id, TS, "v1a,abc v1,@@@@ v1,AAAA") }, "no_v1_signature");
  await expectReject({ ...base, headers: headers(id, TS, `v1,${"A".repeat(3000)}`) }, "bad_signature_header");
  // A valid entry among several passes (Whop may send more than one during rotation).
  await verifyWebhook({ ...base, headers: headers(id, TS, `v1,${Buffer.alloc(32).toString("base64")} v1a,xyz ${good}`) });
  // No secrets configured: nothing verifies.
  await expectReject({ ...base, secrets: [], headers: headers(id, TS, good) }, "signature_mismatch");
});

test("webhook.rotation: the NEXT secret is accepted alongside the current one", async () => {
  const sigNext = `v1,${signWebhook(TEST_WEBHOOK_SECRET_NEXT, id, TS, body)}`;
  await verifyWebhook({ headers: headers(id, TS, sigNext), body: enc(body), secrets: [TEST_WEBHOOK_SECRET, TEST_WEBHOOK_SECRET_NEXT], nowMs: NOW });
  await expectReject({ headers: headers(id, TS, sigNext), body: enc(body), secrets: [TEST_WEBHOOK_SECRET], nowMs: NOW }, "signature_mismatch");
});
