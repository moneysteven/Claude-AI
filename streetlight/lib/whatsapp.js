"use strict";
/*
  Optional: the server sends a WhatsApp message to the restaurant for every order.
  The customer stays on the website the whole time; nothing opens WhatsApp on their phone.
  The message goes to the "WhatsApp for orders" number set in the dashboard (Settings).

  Turn it on with ONE of these in .env (or the host's environment settings):

  1. CallMeBot, free and quick to set up. It can only message the number that signed up for the key,
     so get the key from the phone that has the orders WhatsApp.
       CALLMEBOT_APIKEY=123456

  2. WhatsApp Cloud API, Meta's official service. Needs a Meta business account and a second number to send from.
       WHATSAPP_TOKEN=...              a permanent access token
       WHATSAPP_PHONE_NUMBER_ID=...    the ID of the number that sends the messages
       WHATSAPP_TEMPLATE=new_order     optional: an approved template with one {{1}} in its body.
       WHATSAPP_TEMPLATE_LANG=en_US    optional, the template's language (default en_US)
       WHATSAPP_API_VERSION=v23.0      optional
     Without a template, WhatsApp only delivers if the orders phone has messaged the sending number in the last 24 hours.

  Without either, orders still appear in the dashboard straight away (and by email, if that is set up).
*/
const H = require("../public/js/hours");

function provider() {
  if (process.env.CALLMEBOT_APIKEY) return "callmebot";
  if (process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) return "cloud";
  return "";
}

const money = (n) => "$" + Math.round(n).toLocaleString("en-US");

// The order written out the way the restaurant reads it.
function orderText(o) {
  const when = H.longDate(o.date) + " at " + H.hm(H.toMin(o.time));
  const out = o.how === "take-out";
  const priced = o.items.length && o.items.every((i) => i.price > 0);
  const sum = o.items.reduce((a, i) => a + (i.price || 0) * i.plates, 0);
  return [
    "New order from the website",
    "",
    o.items.map((i) => i.plates + " x " + i.dish + (i.price ? " (" + money(i.price * i.plates) + ")" : "")).join("\n"),
    priced ? "Total: " + money(sum) + " JMD" : null,
    "",
    (out ? "Take out, pick up: " : "Dine in, arriving: ") + when,
    "Name: " + o.name,
    "Phone: " + o.phone,
    o.email ? "Email: " + o.email : null,
    o.notes ? "Notes: " + o.notes : null,
    "",
    "Confirm it in the dashboard."
  ].filter((l) => l !== null).join("\n");
}

async function post(url, init) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(url, Object.assign({ signal: ctl.signal }, init));
    const body = await r.text();
    if (!r.ok) throw new Error("HTTP " + r.status + " " + body.slice(0, 200));
    return body;
  } finally {
    clearTimeout(timer);
  }
}

async function callmebot(to, text) {
  const url = "https://api.callmebot.com/whatsapp.php?phone=%2B" + to +
    "&text=" + encodeURIComponent(text) + "&apikey=" + encodeURIComponent(process.env.CALLMEBOT_APIKEY);
  const body = await post(url, { method: "GET" });
  if (/error|invalid|not\s+(?:active|allowed|registered)/i.test(body) && !/queued|sent/i.test(body)) {
    throw new Error("CallMeBot said: " + body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 200));
  }
}

async function cloud(to, text) {
  const v = process.env.WHATSAPP_API_VERSION || "v23.0";
  const url = "https://graph.facebook.com/" + v + "/" + encodeURIComponent(process.env.WHATSAPP_PHONE_NUMBER_ID) + "/messages";
  const tpl = process.env.WHATSAPP_TEMPLATE;
  const msg = tpl
    ? {
        type: "template",
        template: {
          name: tpl,
          language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en_US" },
          // Template values can't hold line breaks, so the lines are joined with a dot.
          components: [{ type: "body", parameters: [{ type: "text", text: text.split("\n").filter(Boolean).join(" · ").slice(0, 1000) }] }]
        }
      }
    : { type: "text", text: { body: text.slice(0, 4000) } };
  await post(url, {
    method: "POST",
    headers: { Authorization: "Bearer " + process.env.WHATSAPP_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify(Object.assign({ messaging_product: "whatsapp", to }, msg))
  });
}

// Sends the order to the orders WhatsApp. Resolves quietly when alerts aren't set up.
async function newOrder(o, site) {
  const p = provider();
  const to = String((site && site.order && site.order.whatsapp) || "").replace(/\D/g, "");
  if (!p || to.length < 8) return false;
  const text = orderText(o);
  if (p === "callmebot") await callmebot(to, text);
  else await cloud(to, text);
  return true;
}

module.exports = { newOrder, orderText, enabled: () => !!provider(), provider };
