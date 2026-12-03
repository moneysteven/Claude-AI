"use strict";
/*
  Optional: email the restaurant when a booking request comes in.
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

module.exports = { newBooking };
