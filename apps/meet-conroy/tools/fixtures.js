// Test fixtures for tools/*.js: realistic NON-sample business profiles, as the Welcome flow would store them
// (localStorage 'mc-businesses'). They exist only inside test browsers (screenshots, string extraction, QA) and are
// never shown to a real person. Shapes follow js/business.js (normalise()).
const STARTERS = {
  running: {
    id: 'b-fixture-running', name: "Marcia's Patty Corner", owner: 'Marcia', stage: 'running',
    does: 'Beef and callaloo patties, coco bread and lunch boxes', industry: 'Food and catering', area: 'Spanish Town',
    about: 'A small patty shop by the bus park. Busy at lunch, quiet after three.', currency: 'JMD', country: 'JM',
    ai: { summary: 'A lunch-time patty shop with a loyal weekday crowd.', focus: ['Sell more after 3pm', 'Take lunch-box orders on WhatsApp', 'Show prices in every post'], firstSteps: [], matches: [] },
    colors: { brand: '#C8452B' }, contact: { whatsapp: '' }, createdAt: '2026-12-01T10:00:00.000Z',
  },
  starting: {
    id: 'b-fixture-starting', name: 'Island Glow Candles', owner: 'Devon', stage: 'starting',
    does: 'Hand-poured soy candles with island scents', industry: 'Home goods', area: 'Montego Bay',
    about: 'Making candles at home and ready to start selling.', currency: 'JMD', country: 'JM',
    ai: { summary: 'A new candle brand getting ready for its first sales.', focus: ['Price the first three candles', 'Take photos that sell', 'Open a storefront'],
      firstSteps: ['Write down what each candle costs to make', 'Pick a name for each scent', 'Post the first photo'], matches: [] },
    colors: { brand: '#2F7D6D' }, contact: {}, createdAt: '2026-12-02T10:00:00.000Z',
  },
  exploring: {
    id: 'b-fixture-exploring', name: "Andre's next business", nameFrom: 'default', owner: 'Andre', stage: 'exploring',
    does: '', industry: '', area: 'Mandeville', about: 'Good with cars and people. Has open weekends and a small budget.', currency: 'JMD', country: 'JM',
    ai: { summary: 'Looking for a business that fits weekends and a small budget.', focus: [], firstSteps: [],
      matches: [
        { name: 'Mobile car wash', why: 'Uses what you already know, small start-up cost', firstStep: 'Wash three cars for neighbours this Saturday' },
        { name: 'Car detailing', why: 'Higher price per job, repeat clients', firstStep: 'Price a full detail against two local shops' },
        { name: 'Tyre and battery runs', why: 'People pay for help when stuck', firstStep: 'Ask five drivers what they would pay' },
      ] },
    colors: { brand: '#4F6BD8' }, contact: {}, createdAt: '2026-12-03T10:00:00.000Z',
  },
};
/** localStorage value for 'mc-businesses' with that starter active (sample kept in the list) */
function bizStore(kind) {
  if (!kind || kind === 'sample') return null;
  const p = STARTERS[kind]; if (!p) throw new Error(`--biz=${kind}: use sample, running, starting or exploring`);
  return JSON.stringify({ list: [p], active: p.id, sampleRemoved: false, samplePatch: {} });
}
/**
 * localStorage value for 'mc-pin' (js/pin.js): the app PIN switched on, hashed exactly like the app does it
 * (PBKDF2-SHA-256, 210,000 rounds, a random 16-byte salt). Test browsers only: the PIN itself is never stored.
 *   pinRecord('246813', { email: 'owner@example.com', lockAfter: 60000, fails: 0, waitUntil: 0 })
 */
function pinRecord(pin, { email = '', lockAfter = 60000, fails = 0, waitUntil = 0 } = {}) {
  const crypto = require('crypto');
  const salt = crypto.randomBytes(16);
  const hash = crypto.pbkdf2Sync(Buffer.from(String(pin), 'utf8'), salt, 210000, 32, 'sha256');
  return JSON.stringify({ v: 1, kdf: 'PBKDF2-SHA-256', iter: 210000, salt: salt.toString('base64'), hash: hash.toString('base64'),
    lockAfter, fails, waitUntil, email, setAt: new Date().toISOString() });
}
module.exports = { STARTERS, bizStore, pinRecord };
