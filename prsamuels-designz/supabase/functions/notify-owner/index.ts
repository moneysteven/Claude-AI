// Emails the owner about each new order or request, and sends the customer their
// reference when they gave an email. Called by two Supabase Database Webhooks.
// Setup: supabase/README.md, "Order emails". Every secret stays in Supabase.
const env = (k) => Deno.env.get(k) || "";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info" };
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const site = () => env("SITE_URL").replace(/\/*$/, "/");

async function send(to, subject, text) {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env("BREVO_API_KEY"), "Content-Type": "application/json" },
    body: JSON.stringify({ sender: { name: "PRSamuels Designz", email: env("SENDER_EMAIL") }, replyTo: { email: env("OWNER_EMAIL") }, to: [{ email: to }], subject, textContent: text }),
  });
  if (!res.ok) console.error("Email refused:", res.status); // never logs who it was for
  return res.ok;
}

// The dashboard's "Send a test email" button: only the signed-in owner may use it.
async function isOwner(req) {
  const auth = req.headers.get("authorization") || "", apikey = req.headers.get("apikey") || "";
  if (!auth || !apikey) return false;
  const res = await fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/is_owner`, { method: "POST", headers: { authorization: auth, apikey, "Content-Type": "application/json" }, body: "{}" });
  return res.ok && (await res.json()) === true;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const ready = ["BREVO_API_KEY", "SENDER_EMAIL", "OWNER_EMAIL", "SITE_URL", "WEBHOOK_SECRET"].every(env);
  if (!ready) return reply({ ok: false, why: "not set up" }, 503);
  const body = await req.json().catch(() => null);

  if (body?.test) {
    if (!await isOwner(req)) return reply({ ok: false }, 401);
    return reply({ ok: await send(env("OWNER_EMAIL"), "Order emails are working", `This is a test from your shop. You will get an email like this for every new order and request.\n\nDashboard: ${site()}owner/`) });
  }

  if (req.headers.get("x-webhook-secret") !== env("WEBHOOK_SECRET")) return reply({ ok: false }, 401);
  const r = body?.record;
  if (body?.type !== "INSERT" || !["orders", "requests"].includes(body.table) || !/^PRS-[0-9A-Z]{4,12}$/.test(r?.reference || "")) return reply({ ok: true, skipped: true });
  const order = body.table === "orders", what = order ? "order" : r.kind === "school" ? "school order" : "custom chart request";

  // What happens next, for the way this customer chose to pay.
  const paying = (way?: string) => way === "person"
    ? "We will confirm your order and the full total, prepare your charts and agree a time and place to meet. You pay in person when you collect. There is nothing to pay before then."
    : "We will confirm your order and the full total, then give you the bank details for your transfer. We prepare your charts once your payment is received. There is nothing to pay until we confirm.";
  // Customers' details stay in the dashboard: the email only says that something arrived.
  const told = await send(env("OWNER_EMAIL"), `New ${what}: ${r.reference}`, `A new ${what} has arrived.\n\nReference: ${r.reference}\n${order ? `Payment: ${r.payment === "person" ? "in person, at pickup" : "bank transfer"}\n` : ""}\nOpen it: ${site()}owner/#/${body.table}/${r.reference}`);
  const email = r.customer?.email || "";
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    await send(email, `We received your ${what}: ${r.reference}`, order
      ? `Thank you for your order request to PRSamuels Designz.\n\nYour reference is ${r.reference}. ${paying(r.payment)}\n\nTrack your order with this reference and your phone number or email:\n${site()}order.html?ref=${r.reference}\n\nTerms of sale: ${site()}terms.html`
      : `Thank you for writing to PRSamuels Designz.\n\nYour reference is ${r.reference}. We will contact you about it.\n\nPrivacy policy: ${site()}privacy.html`);
  }
  return reply({ ok: told }, told ? 200 : 502);
});
