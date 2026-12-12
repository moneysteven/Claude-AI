// Supabase Edge Function "api": every user /v1 route and /v1/health (not the Whop webhook, not the tick).
// Deployed with JWT verification ON (Supabase checks the session token first; the app checks it again).
// The code it imports is copied into ../_shared/mc by `npm run supabase:sync` before each deploy.
//
// URL: https://<project>.supabase.co/functions/v1/api/v1/...

import { buildApp, firstForwardedFor } from "../_shared/mc/adapters/bootstrap.js";

// Supabase passes the function name as the first path segment, so this function's base path is /api.
const { app } = buildApp({ ...Deno.env.toObject(), BASE_PATH: "/api" }, { mode: "api" });

Deno.serve((request: Request) => app.fetch(request, { clientIp: firstForwardedFor(request) }));
