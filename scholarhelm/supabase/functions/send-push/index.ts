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
// Tested end to end against a fake push service (tests/push.test.ts);
// not yet with real keys on a deployed project.
import { makeHandler } from './handler.ts';

Deno.serve(makeHandler({ env: (k) => Deno.env.get(k) ?? '', fetch }));
