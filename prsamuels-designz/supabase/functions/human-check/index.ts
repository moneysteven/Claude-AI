// Optional spam check. Asks Cloudflare whether a Turnstile answer is real, then
// gives the visitor a pass that the database accepts once, within 10 minutes.
// Setup: supabase/README.md, "Extra spam check".
const env = (k) => Deno.env.get(k) || "";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info" };
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Supabase gives every function its own server key. It never leaves Supabase.
function serverKey() {
  try { const all = JSON.parse(env("SUPABASE_SECRET_KEYS")); const k = all.default || Object.values(all)[0]; if (k) return k; } catch { /* older projects use the next one */ }
  return env("SUPABASE_SERVICE_ROLE_KEY");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (!env("TURNSTILE_SECRET")) return reply({ ready: false }, 503);
  const body = await req.json().catch(() => null);
  if (body?.ready) return reply({ ready: true });
  if (typeof body?.token !== "string" || body.token.length > 2048) return reply({}, 400);

  const check = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret: env("TURNSTILE_SECRET"), response: body.token }),
  }).then((r) => r.json()).catch(() => null);
  if (!check?.success) return reply({}, 403);

  const key = serverKey();
  const made = await fetch(`${env("SUPABASE_URL")}/rest/v1/human_passes`, {
    method: "POST", headers: { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}), "Content-Type": "application/json", Prefer: "return=representation" }, body: "{}",
  });
  if (!made.ok) { console.error("Pass not saved:", made.status); return reply({}, 500); }
  return reply({ pass: (await made.json())[0].id });
});
