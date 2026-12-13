// Starts the real server in-process against a migrated test database, with the fakes the brief names (outbox mailer,
// disk store, disk anchors, fake breach check) and fresh random keys for this run only.
//   const t = await startApp();   t.url, t.request(method, path, opts), t.outboxDir, t.db, t.close()
import http from 'node:http';
import { createServer } from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { testDatabase } from './cluster.js';
import { boot } from '../../server/index.js';
import { createLogger } from '../../server/log.js';

export function freePort() {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
  });
}

// Random keys made for this run: nothing real, nothing kept.
export function testKeys(assertKey = randomBytes(32)) {
  return {
    CRM_DATA_KEYS: `k1:${randomBytes(32).toString('base64')}`,
    CRM_DATA_KEY_ID: 'k1',
    CRM_HMAC_KEY: randomBytes(32).toString('base64'),
    CRM_DB_ASSERT_KEY: assertKey.toString('base64'),
  };
}

// A logger that keeps lines in memory so tests can read them (and nothing reaches the terminal).
export function memoryLogger() {
  const lines = [];
  const logger = createLogger({ level: 'debug', sink: (l) => lines.push(JSON.parse(l)) });
  return { logger, lines };
}

export async function testEnv({ db, port, dir, extra = {} }) {
  return {
    NODE_ENV: 'test',
    APP_ORIGIN: `http://localhost:${port}`,
    PORT: String(port),
    DATABASE_URL: db.url('crm_app'),
    JOBS_DATABASE_URL: db.url('crm_jobs'),
    MAILER: 'outbox',
    MAIL_OUTBOX_DIR: join(dir, 'outbox'),
    FILE_STORE: 'disk',
    FILE_STORE_DIR: join(dir, 'files'),
    ANCHOR_STORE: 'disk',
    ANCHOR_STORE_DIR: join(dir, 'anchors'),
    BREACH_CHECK: 'fake',
    ...testKeys(db.key),
    ...extra,
  };
}

// A raw HTTP request (node:http, so tests control every header, Content-Length included).
// A path that starts with "/" is sent exactly as written (no normalising of "..", "//" or escapes).
export function rawRequest(base, method, path, { headers = {}, body, timeout = 10_000 } = {}) {
  const b = new URL(base);
  const u = path.startsWith('/') ? null : new URL(path, base);
  const host = (u || b).hostname;
  return new Promise((resolve, reject) => {
    const req = http.request({ host: host === 'localhost' ? '127.0.0.1' : host, port: (u || b).port, method, path: u ? u.pathname + u.search : path, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        const text = buf.toString('utf8');
        let json;
        try { json = JSON.parse(text); } catch { json = undefined; }
        resolve({ status: res.statusCode, headers: res.headers, body: buf, text, json });
      });
      res.on('error', reject);
    });
    req.setTimeout(timeout, () => req.destroy(new Error('request timed out')));
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

export async function startApp({ ownCluster = false, env: extraEnv = {}, overrides = {}, db: givenDb } = {}) {
  const db = givenDb || await testDatabase({ ownCluster });
  const dir = await mkdtemp(join(tmpdir(), 'crm-app-'));
  const port = await freePort();
  const env = await testEnv({ db, port, dir, extra: extraEnv });
  const mem = memoryLogger();
  let app;
  try {
    app = await boot({ env, deleteSecrets: false, overrides: { logger: mem.logger, ...overrides } });
  } catch (e) {
    await rm(dir, { recursive: true, force: true });
    if (!givenDb) await db.close();
    throw e;
  }
  const origin = env.APP_ORIGIN;
  const t = {
    db, env, dir, url: app.url, origin, app, logs: mem.lines,
    outboxDir: env.MAIL_OUTBOX_DIR, storeDir: env.FILE_STORE_DIR, anchorDir: env.ANCHOR_STORE_DIR,
    // request(method, path, { json, body, headers, cookie, site }) — /api calls look same-origin unless site says
    // otherwise; json is sent as application/json.
    request(method, path, { json, body, headers = {}, cookie, site = 'same-origin', csrf } = {}) {
      const h = { ...headers };
      if (site) h['Sec-Fetch-Site'] = site;
      if (cookie) h.Cookie = cookie;
      if (csrf) h['X-CRM-CSRF'] = csrf;
      let b = body;
      if (json !== undefined) { b = JSON.stringify(json); h['Content-Type'] = 'application/json'; }
      if (b !== undefined && h['Content-Length'] === undefined) h['Content-Length'] = Buffer.byteLength(b);
      return rawRequest(app.url, method, path, { headers: h, body: b });
    },
    async close() {
      await app.close();
      await rm(dir, { recursive: true, force: true });
      if (!givenDb) await db.close();
    },
  };
  return t;
}
