// Fygaro (https://fygaro.com): Jamaican payment platform, payouts to local JMD/USD bank accounts.
//
// CONFIRM BEFORE GOING LIVE. This adapter follows the usual hosted-checkout pattern
// (create a payment link on the server, customer pays on Fygaro's page, Fygaro calls
// our webhook). Once the shop's Fygaro merchant account is approved, open Fygaro's
// developer documentation and check these four places against it:
//   [1] the endpoint and body for creating a payment link        -> start()
//   [2] the field in the response that holds the checkout URL    -> start()
//   [3] the webhook signature header and algorithm               -> verifyWebhook()
//   [4] the webhook fields for reference, status, id and amount  -> parseWebhook()
// Nothing else in the app depends on Fygaro's exact format.
const crypto = require('node:crypto');

module.exports = {
  name: 'fygaro',
  label: 'Card payment via Fygaro',

  async start(cfg, order) {
    const f = cfg.fygaro;
    if (!f.apiBase || !f.apiKey) throw new Error('Fygaro is not configured (FYGARO_API_BASE_URL, FYGARO_API_KEY).');
    const res = await fetch(`${f.apiBase}/payment-links`, { // [1]
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${f.apiKey}` },
      body: JSON.stringify({
        amount: (order.total_cents / 100).toFixed(2),
        currency: order.currency,
        reference: order.id,
        description: `Order #${order.number} — ${cfg.shop.name}`,
        customer_name: order.customer_name,
        customer_email: order.customer_email || undefined,
        redirect_url: `${cfg.siteUrl}/order/${order.id}?t=${order.token}`,
        webhook_url: `${cfg.siteUrl}/webhooks/fygaro`,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`Fygaro payment link failed (${res.status}): ${(await res.text().catch(() => '')).slice(0, 300)}`);
    const data = await res.json();
    const url = data.url || data.checkout_url || data.link; // [2]
    if (!url || !/^https:\/\//.test(url)) throw new Error('Fygaro did not return a checkout link.');
    return { redirect: url };
  },

  verifyWebhook(raw, headers, cfg) {
    const secret = cfg.fygaro.webhookSecret;
    const sig = String(headers['x-fygaro-signature'] || ''); // [3]
    if (!secret || !sig) return false;
    const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex');
    return sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  },

  parseWebhook(raw) {
    const p = JSON.parse(raw.toString('utf8')); // [4]
    const status = String(p.status || '').toLowerCase();
    const amount = p.amount != null ? Math.round(Number(p.amount) * 100) : null;
    return {
      orderId: p.reference || p.order_id,
      status: ['paid', 'completed', 'succeeded', 'success'].includes(status) ? 'paid' : ['failed', 'cancelled', 'canceled', 'declined', 'expired'].includes(status) ? 'failed' : 'other',
      providerRef: p.transaction_id || p.id || '',
      amountCents: Number.isFinite(amount) ? amount : null,
    };
  },
};
