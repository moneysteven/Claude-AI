// All settings come from environment variables (or a .env file next to server.js).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const envFile = path.join(root, '.env');
if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') process.loadEnvFile(envFile);

const env = process.env;
const production = env.NODE_ENV === 'production';
const int = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v != null ? Math.trunc(Number(v)) : d);

let sessionSecret = env.SESSION_SECRET || '';
if (!sessionSecret) {
  if (production) throw new Error('SESSION_SECRET must be set in production (a long random string).');
  sessionSecret = crypto.randomBytes(32).toString('hex');
  console.warn('[config] SESSION_SECRET not set: using a temporary one (logins reset when the server restarts).');
}

const config = {
  root,
  production,
  port: int(env.PORT, 3000),
  siteUrl: (env.SITE_URL || `http://localhost:${int(env.PORT, 3000)}`).replace(/\/+$/, ''),
  siteDir: path.resolve(root, env.SITE_DIR || '../dist'),
  dbPath: path.resolve(root, env.DB_PATH || 'data/shop.db'),
  sessionSecret,
  trustProxy: env.TRUST_PROXY === '1' || env.TRUST_PROXY === 'true',

  currency: env.CURRENCY || 'JMD',
  paymentProvider: (env.PAYMENT_PROVIDER || 'test').toLowerCase(),
  reservationMinutes: int(env.RESERVATION_MINUTES, 30),
  lowStockThreshold: int(env.LOW_STOCK_THRESHOLD, 3),
  maxQtyPerItem: int(env.MAX_QTY_PER_ITEM, 20),
  // [Owner to fill in: shift length] in hours, for the "today" ring on My shift (0 = not set)
  shiftHours: Number(env.SHIFT_HOURS) > 0 ? Number(env.SHIFT_HOURS) : 0,
  // [Owner to fill in: closing time] as HH:MM, 24-hour Jamaica time (blank: no closing-time reminder)
  closingTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(env.CLOSING_TIME || '') ? env.CLOSING_TIME : '',
  // [Owner to fill in: the ways customers can pay at the counter] (comma separated)
  storePaymentMethods: (env.STORE_PAYMENT_METHODS || 'Cash,Card').split(',').map((m) => m.trim()).filter(Boolean),

  owner: { username: env.OWNER_USERNAME || '', password: env.OWNER_PASSWORD || '', name: env.OWNER_NAME || 'Owner' },
  // [Owner to fill in: bookstore email] the one shop email every staff member signs in with
  // (not automatically the public contact email). The owner can change it later under More > Staff.
  staffSigninEmail: String(env.STAFF_SIGNIN_EMAIL || '').trim().toLowerCase(),

  shop: {
    name: 'Possessions Book Store',
    address: 'In-Thing Plaza, 44 Beckford Street, Savanna-la-Mar, Westmoreland, Jamaica',
    directions: 'Upstairs in In-Thing Plaza, across from the Texaco beside KFC',
    phone: '(876) 918-1433',
    phoneTel: '+18769181433',
    whatsapp: '(658) 213-0349',
    whatsappLink: 'https://wa.me/16582130349',
    email: 'possessionsbookshop@gmail.com',
  },

  mail: {
    host: env.SMTP_HOST || '',
    port: int(env.SMTP_PORT, 587),
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    from: env.MAIL_FROM || '',
    ordersTo: env.ORDERS_EMAIL || '',
  },

  fygaro: {
    apiBase: (env.FYGARO_API_BASE_URL || '').replace(/\/+$/, ''),
    apiKey: env.FYGARO_API_KEY || '',
    webhookSecret: env.FYGARO_WEBHOOK_SECRET || '',
  },
};

if (production && config.paymentProvider === 'test') {
  console.warn('[config] PAYMENT_PROVIDER=test in production: orders are NOT charged. Every page shows a test-mode banner.');
}

module.exports = config;
