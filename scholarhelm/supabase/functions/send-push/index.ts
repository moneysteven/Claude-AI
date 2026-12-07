// ScholarHelm JA - send-push Edge Function.
// Sends a lock-screen alert to each saved device of the person a new
// in-app alert is for. Called by a Supabase Database Webhook on INSERT
// into public.notifications (see docs/stage-6/OWNER-ANSWERS.md).
//
// SWITCHED OFF until the owner sets these Edge Function secrets in the
// Supabase dashboard (never in the app, never in git):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto: address),
//   PUSH_WEBHOOK_SECRET (any long random text; also put in the webhook's
//   "x-webhook-secret" header).
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase to
// the function automatically; the service key never leaves the server.
//
// Privacy: the alert says only "You have a new alert", never a name,
// child or detail, because lock screens are visible to anyone nearby.
// Attorney to confirm.
//
// NOT TESTED END TO END: it needs real keys and a deployed project.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const env = (k: string) => Deno.env.get(k) ?? '';

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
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
  if (body.type !== 'INSERT' || body.table !== 'notifications' || !userId) return Response.json({ sent: 0 });

  webpush.setVapidDetails(subject, pub, priv);
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  const { data: subs, error } = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth_secret').eq('user_id', userId).limit(10);
  if (error) return new Response('Could not read devices', { status: 500 });

  const link = typeof body.record?.link === 'string' && body.record.link.startsWith('/') ? body.record.link : '/notifications';
  const payload = JSON.stringify({ title: 'ScholarHelm JA', body: 'You have a new alert. Open the app to read it.', link });
  let sent = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_secret } }, payload, { TTL: 60 * 60 * 24 });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from('push_subscriptions').delete().eq('id', s.id); // device gone
    }
  }
  return Response.json({ sent });
});
