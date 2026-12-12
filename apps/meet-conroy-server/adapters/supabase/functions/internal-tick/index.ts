// Supabase Edge Function "internal-tick": only POST /v1/internal/tick (the 10-minute job).
// Deployed with --no-verify-jwt, because the scheduler sends `Authorization: Bearer <CRON_SECRET>` instead of a
// Supabase session; the app compares that secret in constant time before doing anything.
// The code it imports is copied into ../_shared/mc by `npm run supabase:sync` before each deploy.
//
// URL for Supabase Cron: https://<project>.supabase.co/functions/v1/internal-tick/v1/internal/tick

import { buildApp } from "../_shared/mc/adapters/bootstrap.js";

const { app, clientIp } = buildApp({ ...Deno.env.toObject(), BASE_PATH: "/internal-tick" }, { runtime: "supabase", mode: "tick" });

Deno.serve((request: Request) => app.fetch(request, { clientIp: clientIp(request) }));
