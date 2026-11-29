// Payment notifications from the payment provider (server to server).
// Only genuine, signed notifications can mark an order paid.
const express = require('express');
const orders = require('../lib/orders');
const { getProvider } = require('../lib/payments');
const mail = require('../lib/mail');

const router = express.Router();

router.post('/:provider', async (req, res) => {
  const { db, cfg } = req.app.locals;
  if (req.params.provider !== cfg.paymentProvider || cfg.paymentProvider === 'test') return res.status(404).send('Not found');
  const provider = getProvider(cfg.paymentProvider);
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
  if (!provider.verifyWebhook(raw, req.headers, cfg)) {
    console.warn('[webhook] rejected: bad or missing signature');
    return res.status(401).send('Invalid signature');
  }
  let event;
  try { event = provider.parseWebhook(raw, req.headers); } catch { return res.status(400).send('Bad payload'); }
  const order = event && event.orderId ? orders.getOrder(db, event.orderId) : null;
  if (!order) return res.status(404).send('Unknown order');

  if (event.status === 'paid') {
    const result = orders.markPaid(db, order.id, { providerRef: event.providerRef, amountCents: event.amountCents, source: provider.name });
    if (result.first) {
      try { await mail.sendPaid(cfg, result.order, orders.getItems(db, order.id)); } catch (e) { console.error('[mail] paid:', e.message); }
    }
  } else if (event.status === 'failed') {
    orders.cancelUnpaid(db, order.id, { reason: `Payment ${event.status} at ${provider.name}` });
  }
  res.status(200).send('OK');
});

module.exports = router;
