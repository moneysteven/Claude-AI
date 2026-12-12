// Supabase Edge Function "whop-webhooks": only POST /v1/webhooks/whop.
// Deployed with --no-verify-jwt, because Whop signs its requests with the webhook secret instead of a
// Supabase session; the app verifies that signature before reading anything.
// The code it imports is copied into ../_shared/mc by `npm run supabase:sync` before each deploy.
//
// URL to register in Whop: https://<project>.supabase.co/functions/v1/whop-webhooks/v1/webhooks/whop

import { buildApp } from "../_shared/mc/adapters/bootstrap.js";

const { app, clientIp } = buildApp({ ...Deno.env.toObject(), BASE_PATH: "/whop-webhooks" }, { runtime: "supabase", mode: "webhook" });

Deno.serve((request: Request) => app.fetch(request, { clientIp: clientIp(request) }));
