// push › send-push delivers to a fake push service (Deno).
// A fake push service and a fake database API run on this computer. The
// real web-push code builds and encrypts the message; the fake service
// decrypts it with the phone's keys (RFC 8291) to check what a lock screen
// would show.
import { assert, assertEquals } from 'jsr:@std/assert@1.0.13';
import webpush from 'npm:web-push@3.6.7';
import { createDecipheriv, createECDH, createHmac, randomBytes } from 'node:crypto';
import { makeHandler, PUSH_TEXT } from '../send-push/handler.ts';

const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), (c) => c.charCodeAt(0));
const hmac = (key: Uint8Array, data: Uint8Array) => new Uint8Array(createHmac('sha256', key).update(data).digest());
const concat = (...p: Uint8Array[]) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
const enc = (s: string) => new TextEncoder().encode(s);
const expand = (prk: Uint8Array, info: Uint8Array, len: number) => hmac(prk, concat(info, new Uint8Array([1]))).subarray(0, len);

/** RFC 8291 / RFC 8188 (aes128gcm) decryption, as a phone's browser does it. */
function decrypt(body: Uint8Array, uaPrivate: ReturnType<typeof createECDH>, uaPublic: Uint8Array, authSecret: Uint8Array): string {
  const salt = body.subarray(0, 16);
  const idlen = body[20];
  const asPublic = body.subarray(21, 21 + idlen);
  const ciphertext = body.subarray(21 + idlen);
  const ecdh = new Uint8Array(uaPrivate.computeSecret(asPublic));
  const prkKey = hmac(authSecret, ecdh);
  const ikm = expand(prkKey, concat(enc('WebPush: info\0'), uaPublic, asPublic), 32);
  const prk = hmac(salt, ikm);
  const cek = expand(prk, enc('Content-Encoding: aes128gcm\0'), 16);
  const nonce = expand(prk, enc('Content-Encoding: nonce\0'), 12);
  const d = createDecipheriv('aes-128-gcm', cek, nonce);
  d.setAuthTag(ciphertext.subarray(ciphertext.length - 16));
  const plain = concat(new Uint8Array(d.update(ciphertext.subarray(0, ciphertext.length - 16))), new Uint8Array(d.final()));
  let end = plain.length - 1;
  while (end > 0 && plain[end] === 0) end--;
  assertEquals(plain[end], 2, 'last record ends with the 0x02 delimiter');
  return new TextDecoder().decode(plain.subarray(0, end));
}

async function withFakes(pushStatus: number, run: (ctx: { base: string; got: { headers: Headers }[]; bodies: Uint8Array[]; deleted: string[] }) => Promise<void>) {
  const got: { headers: Headers }[] = []; const bodies: Uint8Array[] = []; const deleted: string[] = [];
  const ua = createECDH('prime256v1'); ua.generateKeys();
  const uaPublic = new Uint8Array(ua.getPublicKey());
  const auth = new Uint8Array(randomBytes(16));
  let base = '';
  const server = Deno.serve({ port: 0, hostname: '127.0.0.1', onListen() {} }, async (req) => {
    const url = new URL(req.url);
    if (url.pathname === '/rest/v1/push_subscriptions' && req.method === 'GET') {
      assertEquals(req.headers.get('apikey'), 'fake-service-key');
      return Response.json([{ id: 'sub-1', endpoint: `${base}/push/device-1`, p256dh: b64u(uaPublic), auth_secret: b64u(auth) }]);
    }
    if (url.pathname === '/rest/v1/push_subscriptions' && req.method === 'DELETE') {
      deleted.push(url.searchParams.get('id') ?? '');
      return new Response(null, { status: 204 });
    }
    if (url.pathname.startsWith('/push/')) {
      got.push({ headers: new Headers(req.headers) });
      bodies.push(new Uint8Array(await req.arrayBuffer()));
      return new Response(null, { status: pushStatus });
    }
    return new Response('no', { status: 404 });
  });
  base = `http://127.0.0.1:${server.addr.port}`;
  (globalThis as Record<string, unknown>).__keys = { ua, uaPublic, auth };
  try {
    await run({ base, got, bodies, deleted });
  } finally {
    await server.shutdown();
  }
}

function handlerFor(base: string) {
  const vapid = webpush.generateVAPIDKeys();
  const settings: Record<string, string> = {
    PUSH_WEBHOOK_SECRET: 'test-webhook-secret', VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_KEY: vapid.privateKey,
    VAPID_SUBJECT: 'mailto:test@example.test', SUPABASE_URL: base, SUPABASE_SERVICE_ROLE_KEY: 'fake-service-key',
  };
  return { handler: makeHandler({ env: (k) => settings[k] ?? '', fetch, allowHttp: true }), vapid };
}

const webhook = (secret: string) => new Request('http://localhost/send-push', {
  method: 'POST', headers: { 'x-webhook-secret': secret, 'content-type': 'application/json' },
  body: JSON.stringify({ type: 'INSERT', table: 'notifications', record: { user_id: '0b7c6f3e-1d2a-4c5b-8e9f-0a1b2c3d4e5f', link: '/marks' } }),
});

Deno.test('push › send-push delivers to a fake push service', async () => {
  await withFakes(201, async ({ base, got, bodies }) => {
    const { handler, vapid } = handlerFor(base);
    const res = await handler(webhook('test-webhook-secret'));
    assertEquals(res.status, 200);
    assertEquals((await res.json()).sent, 1);
    assertEquals(got.length, 1, 'the push service got one message');
    const req = got[0];
    assertEquals(req.headers.get('content-encoding'), 'aes128gcm');
    assertEquals(req.headers.get('ttl'), '86400');
    assert((req.headers.get('authorization') ?? '').startsWith(`vapid t=`), 'signed with the VAPID key');
    assert((req.headers.get('authorization') ?? '').includes(`k=${vapid.publicKey}`));
    const { ua, uaPublic, auth } = (globalThis as Record<string, never>).__keys as { ua: ReturnType<typeof createECDH>; uaPublic: Uint8Array; auth: Uint8Array };
    const text = decrypt(bodies[0], ua, uaPublic, auth);
    const msg = JSON.parse(text);
    assertEquals(msg.body, PUSH_TEXT, 'the lock screen shows only the generic text');
    assertEquals(msg.link, '/marks');
    assert(!/Sasha|Parent|mark of|score/i.test(text), 'no names or details');
  });
});

Deno.test('push: a device the push service no longer knows is forgotten', async () => {
  await withFakes(410, async ({ base, deleted }) => {
    const { handler } = handlerFor(base);
    const res = await handler(webhook('test-webhook-secret'));
    assertEquals((await res.json()).sent, 0);
    assertEquals(deleted, ['eq.sub-1']);
  });
});

Deno.test('push: a call without the webhook secret is refused', async () => {
  await withFakes(201, async ({ base, got }) => {
    const { handler } = handlerFor(base);
    assertEquals((await handler(webhook('wrong'))).status, 401);
    assertEquals(got.length, 0);
  });
});

Deno.test('push: http push addresses are not used outside tests', async () => {
  await withFakes(201, async ({ base, got }) => {
    const vapid = webpush.generateVAPIDKeys();
    const s: Record<string, string> = { PUSH_WEBHOOK_SECRET: 'x', VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_KEY: vapid.privateKey,
      VAPID_SUBJECT: 'mailto:t@example.test', SUPABASE_URL: base, SUPABASE_SERVICE_ROLE_KEY: 'fake-service-key' };
    const res = await makeHandler({ env: (k) => s[k] ?? '', fetch })(webhook('x'));
    assertEquals((await res.json()).sent, 0);
    assertEquals(got.length, 0);
  });
});
