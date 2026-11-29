// Payment providers share one small interface:
//   start(cfg, order)             -> { redirect }   send the customer to pay
//   verifyWebhook(raw, headers)   -> boolean        is this notification genuine?
//   parseWebhook(raw, headers)    -> { orderId, status: 'paid'|'failed', providerRef, amountCents }
// Switch with PAYMENT_PROVIDER=test|fygaro. Adding WiPay or a bank gateway later means
// adding one file here; nothing else changes.
const test = require('./test');
const fygaro = require('./fygaro');

const providers = { test, fygaro };
function getProvider(name) {
  const p = providers[name];
  if (!p) throw new Error(`Unknown PAYMENT_PROVIDER "${name}". Use "test" or "fygaro".`);
  return p;
}

module.exports = { getProvider };
