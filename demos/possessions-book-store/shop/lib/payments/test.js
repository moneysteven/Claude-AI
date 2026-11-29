// TEST MODE: no money moves. The customer lands on our own "test payment" page
// (routes/public.js) and chooses Pay or Cancel, which runs exactly the same
// paid/cancelled code as a real payment notification would.
module.exports = {
  name: 'test',
  label: 'Test payment (no real money)',
  async start(cfg, order) {
    return { redirect: `/pay/test/${order.id}?t=${order.token}` };
  },
  verifyWebhook() { return false; },
  parseWebhook() { return null; },
};
