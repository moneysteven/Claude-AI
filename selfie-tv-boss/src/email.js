// Emails the owner about website bookings and phone calls (any SMTP account,
// e.g. Gmail with an app password). Never throws: a failed email must never
// break a booking or a call. Everything is also saved in /admin either way.
const nodemailer = require('nodemailer');
const config = require('./config');

let transport = null;
function isEmailConfigured() {
  const e = config.email;
  return Boolean(e.to && e.host && e.user && e.pass);
}

function getTransport() {
  if (!transport) {
    const e = config.email;
    transport = nodemailer.createTransport({ host: e.host, port: e.port, secure: e.port === 465, auth: { user: e.user, pass: e.pass } });
  }
  return transport;
}

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// rows: [[label, value], ...] shown as a simple table; link: where to see it in the dashboard.
function layout(title, rows, link) {
  const body = rows.filter(([, v]) => v).map(([k, v]) =>
    `<tr><td style="padding:6px 12px 6px 0;color:#8e6c2c;font-weight:600;vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:6px 0">${esc(v).replace(/\n/g, '<br>')}</td></tr>`).join('');
  return `<div style="font-family:Arial,sans-serif;max-width:560px;color:#1d1530">
  <h2 style="margin:0 0 4px;color:#140b2a">${esc(title)}</h2>
  <p style="margin:0 0 16px;color:#6b6280;font-size:13px">Selfie TV Boss Entertainment</p>
  <table style="border-collapse:collapse;font-size:15px">${body}</table>
  <p style="margin:22px 0 0"><a href="${esc(link)}" style="background:#d4af5f;color:#140b2a;padding:10px 16px;border-radius:4px;text-decoration:none;font-weight:700">Open your dashboard</a></p>
</div>`;
}

async function emailOwner({ subject, title, rows, replyTo, hash = '' }) {
  if (!isEmailConfigured()) return false;
  const link = `${config.publicUrl}/admin${hash}`;
  const text = `${title}\n\n${rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nDashboard: ${link}`;
  try {
    await getTransport().sendMail({
      from: config.email.from || config.email.user,
      to: config.email.to,
      subject,
      text,
      html: layout(title, rows, link),
      ...(replyTo ? { replyTo } : {}),
    });
    return true;
  } catch (err) {
    console.error('Could not email owner:', err.message);
    return false;
  }
}

module.exports = { emailOwner, isEmailConfigured };
