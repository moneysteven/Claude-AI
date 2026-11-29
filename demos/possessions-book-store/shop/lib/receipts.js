// Receipts: a PDF the customer can keep, plus a QR code for fast pickup.
const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const { money, when } = require('./util');

// The QR opens the staff pickup screen with this order's code filled in.
const pickupUrl = (cfg, order) => `${cfg.siteUrl}/staff/pickup?code=${encodeURIComponent(order.code)}`;
const qrSvg = (cfg, order) => QRCode.toString(pickupUrl(cfg, order), { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0c2219', light: '#ffffff' } });
const qrPng = (cfg, order) => QRCode.toBuffer(pickupUrl(cfg, order), { type: 'png', margin: 1, width: 360, errorCorrectionLevel: 'M', color: { dark: '#0c2219', light: '#ffffff' } });

const STATUS_LINE = {
  pending: 'Awaiting payment',
  paid: 'Paid — being prepared for pickup',
  ready: 'Paid — ready for pickup',
  collected: 'Paid — collected',
  refunded: 'Refunded',
  cancelled: 'Cancelled — not paid',
  expired: 'Expired — not paid',
};

async function receiptPdf(cfg, order, items) {
  const qr = ['paid', 'ready'].includes(order.status) ? await qrPng(cfg, order) : null;
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A5', margin: 36, info: { Title: `Receipt #${order.number} — ${cfg.shop.name}` } });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    const green = '#0c2219', gold = '#9a7428', grey = '#5a5048';
    const W = doc.page.width - 72;

    doc.fillColor(green).font('Times-Bold').fontSize(20).text('POSSESSIONS', { characterSpacing: 2 });
    doc.font('Times-Italic').fontSize(13).fillColor(gold).text('Book Store');
    doc.moveDown(0.3).font('Helvetica').fontSize(8).fillColor(grey)
      .text(cfg.shop.address).text(`${cfg.shop.phone} · WhatsApp ${cfg.shop.whatsapp} · ${cfg.shop.email}`);
    doc.moveDown(0.8).strokeColor('#d9cbb0').lineWidth(1).moveTo(36, doc.y).lineTo(36 + W, doc.y).stroke();

    doc.moveDown(0.8).fillColor(green).font('Helvetica-Bold').fontSize(13).text(`Receipt · Order #${order.number}`);
    doc.font('Helvetica').fontSize(9).fillColor(grey)
      .text(`Status: ${STATUS_LINE[order.status] || order.status}`)
      .text(`Paid: ${when(order.paid_at) || '—'}${order.provider_ref ? `   ·   Payment ref: ${order.provider_ref}` : ''}`)
      .text(`Customer: ${order.customer_name}`);
    if (order.collected_at) doc.text(`Collected: ${when(order.collected_at)}${order.collected_by ? ` (handed over by ${order.collected_by})` : ''}`);

    if (qr) {
      const y = doc.y + 10;
      doc.roundedRect(36, y, W, 92, 6).fillAndStroke('#f6efdf', '#d9cbb0');
      doc.image(qr, 36 + 10, y + 8, { width: 76 });
      doc.fillColor(grey).font('Helvetica').fontSize(8).text('PICKUP CODE', 36 + 100, y + 16, { characterSpacing: 1.5 });
      doc.fillColor(green).font('Courier-Bold').fontSize(26).text(order.code, 36 + 100, y + 30);
      doc.fillColor(grey).font('Helvetica').fontSize(8).text('Show this code (or the QR) at the counter to collect your order.', 36 + 100, y + 64, { width: W - 110 });
      doc.y = y + 104;
      doc.x = 36;
    } else {
      doc.moveDown(0.8);
    }

    // items
    doc.moveDown(0.4).fillColor(green).font('Helvetica-Bold').fontSize(9);
    const col = { qty: 36, name: 64, line: 36 + W - 90 };
    let y = doc.y;
    doc.text('QTY', col.qty, y).text('ITEM', col.name, y).text('AMOUNT', col.line, y, { width: 90, align: 'right' });
    y = doc.y + 4;
    doc.strokeColor('#d9cbb0').moveTo(36, y).lineTo(36 + W, y).stroke();
    doc.font('Helvetica').fontSize(9).fillColor('#1f1712');
    for (const i of items) {
      y += 6;
      doc.text(String(i.qty), col.qty, y);
      doc.text(`${i.name}`, col.name, y, { width: col.line - col.name - 8 });
      const after = doc.y;
      doc.fillColor(grey).fontSize(7.5).text(`${i.level} · ${money(i.unit_cents, order.currency)} each`, col.name, after, { width: col.line - col.name - 8 });
      doc.fillColor('#1f1712').fontSize(9).text(money(i.line_cents, order.currency), col.line, y, { width: 90, align: 'right' });
      y = doc.y + 2;
    }
    y += 6;
    doc.strokeColor('#d9cbb0').moveTo(36, y).lineTo(36 + W, y).stroke();
    doc.font('Helvetica-Bold').fontSize(12).fillColor(green).text('Total paid', 36, y + 8).text(money(order.total_cents, order.currency), col.line - 40, y + 8, { width: 130, align: 'right' });

    doc.moveDown(2).font('Helvetica').fontSize(8).fillColor(grey).text(`Collect upstairs in In-Thing Plaza, across from the Texaco beside KFC. Questions? Call ${cfg.shop.phone} or WhatsApp ${cfg.shop.whatsapp}.`, 36, doc.y, { width: W });
    doc.end();
  });
}

module.exports = { receiptPdf, qrSvg, pickupUrl, STATUS_LINE };
