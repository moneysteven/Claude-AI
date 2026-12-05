"use strict";
/*
  Optional: email the restaurant when a booking request, an order or an event request comes in.
  Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and NOTIFY_EMAIL in .env to turn it on.
  Without them, bookings still appear in the dashboard straight away.
*/
const H = require("../public/js/hours");

let transport = null;
if (process.env.SMTP_HOST && process.env.NOTIFY_EMAIL) {
  try {
    const nodemailer = require("nodemailer");
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
    });
  } catch (e) {
    console.warn("Booking emails are off: nodemailer is not installed.");
  }
}

async function newBooking(b, site) {
  if (!transport) return;
  const when = H.longDate(b.date) + " at " + H.hm(H.toMin(b.time));
  await transport.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER || process.env.NOTIFY_EMAIL,
    to: process.env.NOTIFY_EMAIL,
    subject: "Booking request: " + when + ", " + b.guests + " guests",
    text: [
      "A new booking request is waiting in your dashboard.",
      "",
      "Name: " + b.name,
      "When: " + when,
      "Guests: " + b.guests,
      "Phone: " + b.phone,
      b.email ? "Email: " + b.email : "",
      b.occasion ? "Occasion: " + b.occasion : "",
      b.notes ? "Notes: " + b.notes : "",
      "",
      (site && site.name) || "StreetLight"
    ].filter((l) => l !== null).join("\n")
  });
}

async function send(subject, lines, site) {
  if (!transport) return;
  await transport.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER || process.env.NOTIFY_EMAIL,
    to: process.env.NOTIFY_EMAIL,
    subject,
    text: lines.filter(Boolean).concat(["", (site && site.name) || "StreetLight"]).join("\n")
  });
}

function newOrder(o, site) {
  const when = H.longDate(o.date) + " at " + H.hm(H.toMin(o.time));
  const out = o.how === "take-out";
  const n = o.plates + (out ? (o.plates === 1 ? " box" : " boxes") : (o.plates === 1 ? " plate" : " plates"));
  return send("Order: " + n + (out ? " to take out, " : " to eat in, ") + when, [
    "A new order is waiting in your dashboard.",
    "",
    o.items.map((i) => i.plates + " x " + i.dish).join("\n"),
    "",
    (out ? "Take out, pick up: " : "Dine in, arriving: ") + when,
    "Name: " + o.name,
    "Phone: " + o.phone,
    o.email ? "Email: " + o.email : "",
    o.notes ? "Notes: " + o.notes : ""
  ], site);
}

function newEventRequest(e, site) {
  return send("Event request: " + e.type + ", " + e.guests + " guests", [
    "A new event request is waiting in your dashboard.",
    "",
    "Event: " + e.type,
    "Guests: " + e.guests,
    "Date: " + (e.date ? H.longDate(e.date) : "Not set yet"),
    "Name: " + e.name,
    "Phone: " + e.phone,
    e.email ? "Email: " + e.email : "",
    e.message ? "Message: " + e.message : ""
  ], site);
}

module.exports = { newBooking, newOrder, newEventRequest };
