// ScholarHelm JA - send-push, the part that can be tested on its own.
// index.ts wires it to the real settings; tests/push.test.ts runs it
// against a fake push service and a fake database API.
import webpush from 'npm:web-push@3.6.7';

export interface PushDeps {
  env: (k: string) => string;
  fetch: typeof fetch;
  /** Tests only: allow http:// push addresses (the fake push service). Real push services are https. */
  allowHttp?: boolean;
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const PUSH_TEXT = 'You have a new alert. Open the app to read it.';

export function makeHandler(deps: PushDeps) {
  const { env } = deps;
  return async (req: Request): Promise<Response> => {
    if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    const secret = env('PUSH_WEBHOOK_SECRET');
    if (!secret || !sameText(req.headers.get('x-webhook-secret') ?? '', secret)) {
      return new Response('Not allowed', { status: 401 });
    }
    const pub = env('VAPID_PUBLIC_KEY');
    const priv = env('VAPID_PRIVATE_KEY');
    const subject = env('VAPID_SUBJECT');
    if (!pub || !priv || !subject) return Response.json({ sent: 0, note: 'Push is not set up.' });

    let body: { type?: string; table?: string; record?: { user_id?: string; link?: string | null } };
    try {
      body = await req.json();
    } catch {
      return new Response('Bad request', { status: 400 });
    }
    const userId = body.record?.user_id;
    if (body.type !== 'INSERT' || body.table !== 'notifications' || !userId || !/^[0-9a-f-]{36}$/.test(userId)) {
      return Response.json({ sent: 0 });
    }

    const service = env('SUPABASE_SERVICE_ROLE_KEY');
    const api = `${env('SUPABASE_URL')}/rest/v1/push_subscriptions`;
    const headers = { apikey: service, Authorization: `Bearer ${service}` };
    const list = await deps.fetch(`${api}?select=id,endpoint,p256dh,auth_secret&user_id=eq.${userId}&limit=10`, { headers });
    if (!list.ok) return new Response('Could not read devices', { status: 500 });
    const subs = await list.json() as { id: string; endpoint: string; p256dh: string; auth_secret: string }[];

    const link = typeof body.record?.link === 'string' && body.record.link.startsWith('/') ? body.record.link : '/notifications';
    const payload = JSON.stringify({ title: 'ScholarHelm JA', body: PUSH_TEXT, link });
    let sent = 0;
    for (const s of subs) {
      if (!s.endpoint.startsWith('https://') && !(deps.allowHttp && s.endpoint.startsWith('http://'))) continue;
      try {
        // web-push builds the encrypted message and the signed VAPID header;
        // it is sent with fetch so it runs the same everywhere.
        const d = webpush.generateRequestDetails(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_secret } }, payload,
          { TTL: 60 * 60 * 24, vapidDetails: { subject, publicKey: pub, privateKey: priv } },
        );
        const res = await deps.fetch(d.endpoint, { method: d.method, headers: d.headers as Record<string, string>, body: d.body as Uint8Array });
        await res.body?.cancel();
        if (res.ok) sent++;
        else if (res.status === 404 || res.status === 410) {
          // The device is gone: forget it.
          const del = await deps.fetch(`${api}?id=eq.${s.id}`, { method: 'DELETE', headers });
          await del.body?.cancel();
        }
      } catch {
        // one bad device must not stop the others
      }
    }
    return Response.json({ sent });
  };
}
