// Optional email: receipt to the customer, copy to the shop, "ready for pickup" notice.
// If SMTP isn't configured, nothing is sent and nothing breaks: the customer still
// gets their receipt page and PDF, and staff see every order on the dashboard.
const nodemailer = require('nodemailer');
const { money } = require('./util');
const { receiptPdf } = require('./receipts');

let transporter = null;
function getTransport(cfg) {
  if (!cfg.mail.host) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: cfg.mail.host,
      port: cfg.mail.port,
      secure: cfg.mail.port === 465,
      auth: cfg.mail.user ? { user: cfg.mail.user, pass: cfg.mail.pass } : undefined,
    });
  }
  return transporter;
}

const receiptLink = (cfg, order) => `${cfg.siteUrl}/order/${order.id}?t=${order.token}`;

async function sendPaid(cfg, order, items) {
  const t = getTransport(cfg);
  if (!t) return false;
  const pdf = await receiptPdf(cfg, order, items);
  const from = cfg.mail.from || cfg.mail.user;
  const att = [{ filename: `receipt-${order.number}.pdf`, content: pdf }];
  const list = items.map((i) => `  ${i.qty} × ${i.name} (${i.level}) — ${money(i.line_cents, order.currency)}`).join('\n');
  if (order.customer_email) {
    await t.sendMail({
      from, to: order.customer_email, replyTo: cfg.shop.email,
      subject: `Your order #${order.number} — pickup code ${order.code}`,
      text: `Hello ${order.customer_name},\n\nThank you! We received your payment of ${money(order.total_cents, order.currency)}.\n\n${list}\n\nYour pickup code: ${order.code}\nShow this code at the counter to collect your order.\nWe will let you know when it is ready.\n\nReceipt: ${receiptLink(cfg, order)}\n\n${cfg.shop.name}\n${cfg.shop.directions}\n${cfg.shop.phone} · WhatsApp ${cfg.shop.whatsapp}`,
      attachments: att,
    });
  }
  if (cfg.mail.ordersTo) {
    await t.sendMail({
      from, to: cfg.mail.ordersTo,
      subject: `New paid order #${order.number} — ${money(order.total_cents, order.currency)}`,
      text: `New online order from ${order.customer_name} (${order.customer_phone}${order.customer_email ? `, ${order.customer_email}` : ''}).\n\n${list}\n\nOpen it on the staff dashboard: ${cfg.siteUrl}/staff/orders/${order.id}`,
      attachments: att,
    });
  }
  return true;
}

async function sendReady(cfg, order) {
  const t = getTransport(cfg);
  if (!t || !order.customer_email) return false;
  await t.sendMail({
    from: cfg.mail.from || cfg.mail.user, to: order.customer_email, replyTo: cfg.shop.email,
    subject: `Order #${order.number} is ready for pickup`,
    text: `Hello ${order.customer_name},\n\nYour order #${order.number} is ready. Bring your pickup code ${order.code} to the counter.\n\n${cfg.shop.directions}\nReceipt: ${receiptLink(cfg, order)}\n\n${cfg.shop.name}`,
  });
  return true;
}

module.exports = { sendPaid, sendReady, receiptLink };
