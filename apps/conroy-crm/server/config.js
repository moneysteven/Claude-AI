// Reads the environment once, checks every value, freezes the result and deletes the secrets from process.env
// (ARCHITECTURE.md §11, PHASE-1-BRIEF.md §7.10). The server refuses to start if anything is missing, weak or unsafe.
// Secrets live only inside `config.secrets` (Buffers); printing or JSON-encoding the config never shows them.
import { inspect } from 'node:util';
import { isAbsolute, resolve } from 'node:path';
import { parseKeyRing } from './crypto/keyring.js';

export class ConfigError extends Error {
  constructor(problems) {
    super(`The server cannot start. Fix these settings:\n - ${problems.join('\n - ')}`);
    this.name = 'ConfigError';
    this.problems = problems;
  }
}

// Every environment name that holds a secret. They are removed from process.env after reading.
export const SECRET_NAMES = Object.freeze([
  'DATABASE_URL', 'JOBS_DATABASE_URL', 'MIGRATION_DATABASE_URL', 'MAINT_DATABASE_URL', 'ADMIN_DATABASE_URL',
  'BACKUP_DATABASE_URL', 'BACKUP_ENCRYPTION_KEY', 'BACKUP_BUCKET_ACCESS_KEY_ID', 'BACKUP_BUCKET_SECRET_ACCESS_KEY',
  'CRM_DATA_KEYS', 'CRM_HMAC_KEY', 'CRM_DB_ASSERT_KEY',
  'MAIL_API_KEY', 'MAIL_WEBHOOK_SECRET',
  'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY',
  'ANCHOR_STORE_ACCESS_KEY_ID', 'ANCHOR_STORE_SECRET_ACCESS_KEY',
  'QBO_CLIENT_SECRET', 'QBO_WEBHOOK_VERIFIER_TOKEN', 'ANTHROPIC_API_KEY',
]);

const ENVS = ['development', 'test', 'production'];
const LOG_LEVELS = ['debug', 'info', 'warn', 'error'];
const PLACEHOLDER = /change.?me|placeholder|example|secret|password|xxxx|test.?key|dummy/i;

// A key is accepted when it decodes to enough random bytes; that alone decides. The placeholder words only choose
// the message for a value that fails (checked after, never before: a random base64 key can contain "xXxX" by chance).
function decodeSecret(name, value, problems, { min = 32 } = {}) {
  if (value === undefined || value === '') { problems.push(`${name} is missing`); return null; }
  const buf = /^[A-Za-z0-9+/_-]+={0,2}$/.test(value) ? Buffer.from(value, 'base64') : Buffer.alloc(0);
  if (buf.length >= min && !isWeak(buf)) return buf;
  if (PLACEHOLDER.test(value)) problems.push(`${name} looks like a placeholder, not a random key`);
  else if (buf.length < min) problems.push(`${name} must be at least ${min} random bytes, written in base64`);
  else problems.push(`${name} is too weak (it is not random enough)`);
  return null;
}

// A random 32-byte key has about 28 different byte values; a weak one (repeated text, counting bytes) has few.
export function isWeak(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 32) return true;
  const distinct = new Set(buf).size;
  if (distinct < Math.min(16, Math.floor(buf.length / 2))) return true;
  let steps = 0;
  for (let i = 1; i < buf.length; i++) if (((buf[i] - buf[i - 1]) & 0xff) === 1) steps++;
  return steps > buf.length / 2;
}

function checkDbUrl(name, value, env, problems, { required = true } = {}) {
  if (value === undefined || value === '') { if (required) problems.push(`${name} is missing`); return null; }
  let u;
  try { u = new URL(value); } catch { problems.push(`${name} is not a valid address`); return null; }
  if (u.protocol !== 'postgres:' && u.protocol !== 'postgresql:') { problems.push(`${name} must start with postgres://`); return null; }
  const sslmode = u.searchParams.get('sslmode');
  if (env === 'production' && sslmode !== 'verify-full') problems.push(`${name} must use sslmode=verify-full in production`);
  if (env !== 'production' && sslmode && !['disable', 'verify-full', 'verify-ca', 'require'].includes(sslmode)) {
    problems.push(`${name} has an unknown sslmode`);
  }
  if (env !== 'production' && sslmode !== 'verify-full' && !['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) {
    problems.push(`${name} must use sslmode=verify-full unless the database is on this machine`);
  }
  return value;
}

function checkOrigin(value, env, problems) {
  if (!value) { problems.push('APP_ORIGIN is missing'); return null; }
  let u;
  try { u = new URL(value); } catch { problems.push('APP_ORIGIN is not a valid address'); return null; }
  if (u.origin !== value) { problems.push('APP_ORIGIN must be an exact origin like https://crm.example.com (no path, no trailing slash)'); return null; }
  if (env === 'production' && u.protocol !== 'https:') { problems.push('APP_ORIGIN must use https in production'); return null; }
  if (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) {
    problems.push('APP_ORIGIN must use https unless it is localhost');
    return null;
  }
  return value;
}

function int(name, value, def, min, max, problems) {
  if (value === undefined || value === '') return def;
  if (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max) {
    problems.push(`${name} must be a whole number from ${min} to ${max}`);
    return def;
  }
  return Number(value);
}

function oneOf(name, value, allowed, def, problems) {
  const v = value === undefined || value === '' ? def : value;
  if (!allowed.includes(v)) { problems.push(`${name} must be one of: ${allowed.join(', ')}`); return def; }
  return v;
}

function dir(name, value, problems, root) {
  if (!value) { problems.push(`${name} is missing`); return null; }
  return isAbsolute(value) ? value : resolve(root, value);
}

function redacted(obj) {
  Object.defineProperty(obj, 'toJSON', { value: () => '[secrets redacted]', enumerable: false });
  Object.defineProperty(obj, inspect.custom, { value: () => '[secrets redacted]', enumerable: false });
  return Object.freeze(obj);
}

function deepFreeze(o) {
  for (const v of Object.values(o)) if (v && typeof v === 'object' && !Buffer.isBuffer(v) && !Object.isFrozen(v)) deepFreeze(v);
  return Object.freeze(o);
}

// env: the environment to read (process.env by default). deleteSecrets: remove them from that object afterwards.
export function loadConfig(env = process.env, { deleteSecrets = env === process.env, root = process.cwd() } = {}) {
  const problems = [];
  const nodeEnv = env.NODE_ENV;
  if (!ENVS.includes(nodeEnv)) problems.push(`NODE_ENV must be one of: ${ENVS.join(', ')}`);
  const prod = nodeEnv === 'production';

  const appName = env.APP_NAME === undefined || env.APP_NAME === '' ? 'Conroy CRM' : env.APP_NAME;
  if (appName.length > 60 || /[\u0000-\u001f\u007f<>]/.test(appName)) problems.push('APP_NAME must be up to 60 plain characters');
  if (/\bfree\b/i.test(appName)) problems.push('APP_NAME must not contain the word "free"');

  const appOrigin = checkOrigin(env.APP_ORIGIN, nodeEnv, problems);
  const port = int('PORT', env.PORT, 8080, 0, 65535, problems);
  const trustProxyHops = int('TRUST_PROXY_HOPS', env.TRUST_PROXY_HOPS, 0, 0, 5, problems);
  const logLevel = oneOf('LOG_LEVEL', env.LOG_LEVEL, LOG_LEVELS, 'info', problems);

  const databaseUrl = checkDbUrl('DATABASE_URL', env.DATABASE_URL, nodeEnv, problems);
  const jobsDatabaseUrl = checkDbUrl('JOBS_DATABASE_URL', env.JOBS_DATABASE_URL, nodeEnv, problems);
  if (prod) {
    // The deploy login, the maintenance login and the host admin never reach the web process (ARCHITECTURE.md §11).
    for (const n of ['MIGRATION_DATABASE_URL', 'MAINT_DATABASE_URL', 'ADMIN_DATABASE_URL', 'BACKUP_DATABASE_URL']) {
      if (env[n]) problems.push(`${n} must not be set for the web server`);
    }
  }

  let dataKeys = null;
  const dataKeyId = env.CRM_DATA_KEY_ID;
  try {
    if (!env.CRM_DATA_KEYS) throw new Error('CRM_DATA_KEYS is missing');
    try {
      dataKeys = parseKeyRing(env.CRM_DATA_KEYS);
      for (const [id, k] of dataKeys) if (isWeak(k)) throw new Error(`CRM_DATA_KEYS: key ${id} is too weak`);
    } catch (e) {
      if (PLACEHOLDER.test(env.CRM_DATA_KEYS)) throw new Error('CRM_DATA_KEYS looks like a placeholder');
      throw e;
    }
    if (!dataKeyId || !dataKeys.has(dataKeyId)) throw new Error('CRM_DATA_KEY_ID must name one of the keys in CRM_DATA_KEYS');
  } catch (e) {
    problems.push(e.message);
    dataKeys = null;
  }
  const hmacKey = decodeSecret('CRM_HMAC_KEY', env.CRM_HMAC_KEY, problems);
  const assertKey = decodeSecret('CRM_DB_ASSERT_KEY', env.CRM_DB_ASSERT_KEY, problems);
  const all = [hmacKey, assertKey, ...(dataKeys ? dataKeys.values() : [])].filter(Boolean);
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) if (all[i].equals(all[j])) problems.push('CRM_HMAC_KEY, CRM_DB_ASSERT_KEY and the data keys must all be different');
  }

  const mailer = oneOf('MAILER', env.MAILER, ['outbox', 'postmark'], prod ? 'postmark' : 'outbox', problems);
  if (prod && mailer === 'outbox') problems.push('MAILER=outbox is for development and tests only; it is refused in production');
  const mailOutboxDir = mailer === 'outbox' ? dir('MAIL_OUTBOX_DIR', env.MAIL_OUTBOX_DIR, problems, root) : null;
  const mailFromDomain = env.MAIL_FROM_DOMAIN || (prod ? '' : 'mail.localhost');
  if (!/^[a-z0-9.-]{3,253}$/i.test(mailFromDomain)) problems.push('MAIL_FROM_DOMAIN must be a domain name');
  let mailApiKey = null, mailWebhookSecret = null;
  if (mailer === 'postmark') {
    if (!env.MAIL_API_KEY) problems.push('MAIL_API_KEY is missing'); else mailApiKey = env.MAIL_API_KEY;
  }
  // The bounce and complaint webhook's secret: required with a real provider; optional otherwise (without it the
  // webhook answers the identical 404).
  if (mailer === 'postmark' || env.MAIL_WEBHOOK_SECRET) {
    if (!env.MAIL_WEBHOOK_SECRET || env.MAIL_WEBHOOK_SECRET.length < 24) problems.push('MAIL_WEBHOOK_SECRET must be at least 24 characters');
    else mailWebhookSecret = env.MAIL_WEBHOOK_SECRET;
  }

  const fileStore = oneOf('FILE_STORE', env.FILE_STORE, ['disk', 's3'], prod ? 's3' : 'disk', problems);
  const fileStoreDir = fileStore === 'disk' ? dir('FILE_STORE_DIR', env.FILE_STORE_DIR, problems, root) : null;
  const s3 = fileStore === 's3' ? {
    endpoint: env.S3_ENDPOINT, region: env.S3_REGION, bucket: env.S3_BUCKET,
  } : null;
  if (s3) for (const [k, v] of Object.entries({ S3_ENDPOINT: s3.endpoint, S3_REGION: s3.region, S3_BUCKET: s3.bucket, S3_ACCESS_KEY_ID: env.S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY: env.S3_SECRET_ACCESS_KEY })) {
    if (!v) problems.push(`${k} is missing`);
  }

  const anchorStore = oneOf('ANCHOR_STORE', env.ANCHOR_STORE, ['disk', 's3-object-lock'], prod ? 's3-object-lock' : 'disk', problems);
  if (prod && anchorStore === 'disk') problems.push('ANCHOR_STORE=disk is for development and tests only; it is refused in production');
  const anchorStoreDir = anchorStore === 'disk' ? dir('ANCHOR_STORE_DIR', env.ANCHOR_STORE_DIR, problems, root) : null;

  const breachCheck = oneOf('BREACH_CHECK', env.BREACH_CHECK, ['on', 'off', 'fake'], 'on', problems);
  if (breachCheck === 'fake' && nodeEnv !== 'test') problems.push('BREACH_CHECK=fake is for tests only');

  const signupAllow = (env.STAGING_SIGNUP_ALLOWLIST || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const mailAllow = (env.MAIL_RECIPIENT_ALLOWLIST || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (prod && (signupAllow.length || mailAllow.length)) {
    problems.push('STAGING_SIGNUP_ALLOWLIST and MAIL_RECIPIENT_ALLOWLIST are for staging only; they are refused in production');
  }

  if (deleteSecrets) for (const n of SECRET_NAMES) delete env[n];
  if (problems.length) throw new ConfigError(problems);

  return deepFreeze({
    env: nodeEnv,
    isProduction: prod,
    isTest: nodeEnv === 'test',
    appName,
    appOrigin,
    port,
    trustProxyHops,
    logLevel,
    mailer,
    mailOutboxDir,
    mailFromDomain,
    fileStore,
    fileStoreDir,
    s3,
    anchorStore,
    anchorStoreDir,
    breachCheck,
    stagingSignupAllowlist: signupAllow,
    mailRecipientAllowlist: mailAllow,
    secrets: redacted({
      databaseUrl,
      jobsDatabaseUrl,
      dataKeys,
      dataKeyId,
      hmacKey,
      assertKey,
      mailApiKey,
      mailWebhookSecret,
      s3AccessKeyId: s3 ? env.S3_ACCESS_KEY_ID : null,
      s3SecretAccessKey: s3 ? env.S3_SECRET_ACCESS_KEY : null,
    }),
  });
}
