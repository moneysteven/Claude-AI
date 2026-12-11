// Aurévia Hair Growth — owner alert (Supabase Edge Function, Deno)
// Sends the OWNER a private email (via Resend) when an order is placed or a customer says they've paid.
// It never emails customers. Called by the database trigger in setup.sql with a shared secret.
//
// Secrets (Supabase → Edge Functions → Secrets):
//   ALERT_SECRET    – any long random string; the same value goes in private.config.alert_secret
//   RESEND_API_KEY  – from resend.com
//   ALERT_FROM      – a sender on a domain you verified in Resend, e.g. "Aurévia <orders@yourdomain.com>"
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.
// Deploy:  supabase functions deploy owner-alert --no-verify-jwt

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ALERT_SECRET = Deno.env.get("ALERT_SECRET") ?? "";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const ALERT_FROM = Deno.env.get("ALERT_FROM") ?? "";

const rest = (path: string, init: RequestInit = {}) =>
  fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

function safeEqual(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function log(kind: string, ref: string, ok: boolean, detail: string) {
  // No customer details in logs — only the kind, the order reference and the outcome.
  await rest("alert_log", { method: "POST", body: JSON.stringify({ kind, order_ref: ref, ok, detail: detail.slice(0, 200) }) });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!safeEqual(req.headers.get("x-alert-secret") ?? "", ALERT_SECRET)) return new Response("Forbidden", { status: 403 });

  let body: { kind?: string; reference?: string };
  try { body = await req.json(); } catch { return new Response("Bad request", { status: 400 }); }
  const kind = body.kind === "payment_sent" ? "payment_sent" : "order_placed";
  const ref = String(body.reference ?? "").toUpperCase();
  if (!/^AUR-[A-Z0-9]{6}$/.test(ref)) return new Response("Bad reference", { status: 400 });

  const [settingsRes, orderRes] = await Promise.all([
    rest("settings?id=eq.1&select=alert_email_enabled,alert_email,currency"),
    rest(`orders?reference=eq.${ref}&select=*,order_items(name,size,qty,line_total)`),
  ]);
  const [settings] = await settingsRes.json();
  const [order] = await orderRes.json();
  if (!order) { await log(kind, ref, false, "order not found"); return new Response("Not found", { status: 404 }); }
  if (!settings?.alert_email_enabled || !settings?.alert_email) { await log(kind, ref, false, "email alerts off"); return new Response("Alerts off"); }
  if (!RESEND_API_KEY || !ALERT_FROM) { await log(kind, ref, false, "Resend not configured"); return new Response("Not configured", { status: 500 }); }

  const money = (n: number) => `${order.currency} ${Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const items = (order.order_items ?? []).map((i: { name: string; size: string; qty: number; line_total: number }) =>
    `<tr><td style="padding:4px 0">${esc(i.qty)} × ${esc(i.name)}${i.size ? ` (${esc(i.size)})` : ""}</td><td style="padding:4px 0;text-align:right">${esc(money(i.line_total))}</td></tr>`).join("");
  const title = kind === "payment_sent" ? `Payment to check — ${ref}` : `New order — ${ref}`;
  const lead = kind === "payment_sent"
    ? `The customer says they have sent the payment${order.payment_method ? ` by ${esc(order.payment_method)}` : ""}${order.payment_bank ? ` (${esc(order.payment_bank)})` : ""}. Check your bank or PayPal, then tap “Payment received” in the dashboard.`
    : `A new order is waiting for payment. Nothing is confirmed until you check the payment.`;
  const html = `<div style="font-family:Arial,sans-serif;color:#3B2A20;max-width:520px">
    <h2 style="font-weight:600">${esc(title)}</h2><p>${lead}</p>
    <p><b>${esc(order.customer_name)}</b><br>${esc(order.phone)}<br>${esc(order.email)}<br>Confirm by: ${esc(order.confirm_via)}</p>
    <table style="width:100%;border-collapse:collapse">${items}
      <tr><td style="padding:4px 0">${esc(order.delivery_label)}</td><td style="padding:4px 0;text-align:right">${esc(money(order.delivery_fee))}</td></tr>
      <tr><td style="padding:8px 0;border-top:1px solid #ddd"><b>Total</b></td><td style="padding:8px 0;border-top:1px solid #ddd;text-align:right"><b>${esc(money(order.total))}</b></td></tr></table>
    ${order.delivery_kind !== "pickup" ? `<p>${esc(order.address_street)}<br>${esc(order.address_town)}${order.address_region ? `, ${esc(order.address_region)}` : ""}${order.delivery_notes ? `<br><i>${esc(order.delivery_notes)}</i>` : ""}</p>` : "<p>Pickup</p>"}
    <p style="color:#6E5646;font-size:12px">Sent only to you. Open your owner dashboard to update this order.</p></div>`;

  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: ALERT_FROM, to: [settings.alert_email], subject: title, html }),
  });
  await log(kind, ref, r.ok, r.ok ? "sent" : `resend ${r.status}`);
  return new Response(r.ok ? "ok" : "send failed", { status: r.ok ? 200 : 502 });
});
