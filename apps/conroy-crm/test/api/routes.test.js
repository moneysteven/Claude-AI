// routes.inventory_complete (PHASE-1-BRIEF.md §9.2): every route in the brief's §5 tables has exactly one declaration
// in server/http/routes.js, nothing else is declared, and every declaration is complete and agrees with the brief's
// auth, permission, step-up and audit columns. The brief is read as it stands, so a route added there without a
// declaration (or the other way round) fails here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROUTES, AUTH_VALUES, STEP_UP_VALUES, KINDS } from '../../server/http/routes.js';
import { BUCKETS } from '../../server/http/ratelimit.js';
import { createRouter } from '../../server/http/router.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const brief = readFileSync(join(root, 'docs', 'PHASE-1-BRIEF.md'), 'utf8');
const phase1Sql = readFileSync(join(root, 'server', 'db', 'migrations', '0001_phase1.sql'), 'utf8');

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const EVENT = /^[a-z_]+\.[a-z_]+$/;

// The rows of a markdown table that follows a heading, as arrays of cells.
function tableAfter(heading) {
  const start = brief.indexOf(heading);
  assert.ok(start >= 0, `the brief has no heading ${heading}`);
  const lines = brief.slice(start).split('\n').slice(1);
  const rows = [];
  let inTable = false;
  for (const line of lines) {
    if (line.startsWith('|')) {
      inTable = true;
      const cells = line.slice(1, -1).split(/(?<!\\)\|/).map((c) => c.trim());
      if (/^-+$/.test(cells[0]) || cells[0] === 'Method') continue;
      rows.push(cells);
    } else if (inTable) break;
  }
  return rows;
}

const ticks = (cell) => [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1]);

// Every method + path the brief lists, with its row.
function briefRoutes() {
  const out = [];
  for (const heading of ['### 5.1 Pages and public files', '### 5.2 API']) {
    for (const cells of tableAfter(heading)) {
      const method = cells[0];
      assert.ok(METHODS.includes(method), `unexpected method cell ${method}`);
      for (const p of ticks(cells[1])) out.push({ method, path: p.replace(/\?.*$/, ''), cells, section: heading });
    }
  }
  return out;
}

// The brief's auth column in route-table terms.
function expectedAuth(cell) {
  if (/^public/.test(cell)) return { auth: 'public', decoy: false };
  if (/^sign-up cookie/.test(cell)) return { auth: 'restricted:verify_email', decoy: true };
  if (/^session or restricted/.test(cell)) return { auth: 'restricted:any', decoy: false };
  if (/^session, passive/.test(cell)) return { auth: 'passive', decoy: false };
  if (/^session/.test(cell)) return { auth: 'session', decoy: false }; // "(or restricted setup_two_step, phase 3)"
  throw new Error(`unknown auth cell: ${cell}`);
}

// The security-log events in the audit column (events after "platform" go to the platform log instead).
function expectedAudit(cell) {
  const own = cell.split(/\bplatform\b/)[0];
  return ticks(own).filter((x) => EVENT.test(x)).sort();
}

// The phase-1 event list under the §5.2 table.
function phase1Events() {
  const at = brief.indexOf('Phase-1 security-log events');
  assert.ok(at >= 0);
  const para = brief.slice(at, brief.indexOf('Never logged', at));
  return new Set(ticks(para).filter((x) => EVENT.test(x)));
}

// The permission keys 0001 creates (crm.permission_catalogue's VALUES list).
function phase1Permissions() {
  return new Set([...phase1Sql.matchAll(/\('([a-z_]+\.[a-z_]+)', '(?:base|team_view|adjustable|full_only)'\)/g)].map((m) => m[1]));
}

// Limits the brief names for each bucket (§5.2 rate-limit column, §7.5).
const BRIEF_LIMITS = {
  ip_global: [120, 60], session_global: [600, 60], signup_ip: [5, 3600], signup_email: [3, 3600], verify_ip: [10, 900],
  resend_session: [3, 900], signin_ip: [30, 900], signin_ip_emails: [10, 3600], stepup_send: [3, 900],
  forgot_account: [3, 3600], forgot_ip: [10, 3600], reset_ip: [10, 3600], email_confirm_ip: [10, 3600],
  public_brand_ip: [60, 60], logo_session: [20, 3600], rotate_session: [5, 3600], password_session: [5, 3600],
  email_session: [3, 3600], csp_ip: [20, 60],
};

test('routes.inventory_complete', async (t) => {
  const listed = briefRoutes();
  const key = (r) => `${r.method} ${r.path}`;

  await t.test('the brief lists every declared route, and every route in the brief is declared exactly once', () => {
    assert.ok(listed.length >= 45, `only ${listed.length} routes read from the brief`);
    const declared = new Map();
    for (const r of ROUTES) {
      assert.ok(!declared.has(key(r)), `declared twice: ${key(r)}`);
      declared.set(key(r), r);
    }
    const inBrief = new Set(listed.map(key));
    const missing = [...inBrief].filter((k) => !declared.has(k));
    const extra = [...declared.keys()].filter((k) => !inBrief.has(k));
    assert.deepEqual(missing, [], 'routes in the brief without a declaration');
    assert.deepEqual(extra, [], 'declared routes the brief does not list');
    assert.equal(declared.size, inBrief.size);
  });

  await t.test('every declaration is complete and uses only known values', () => {
    const names = new Set();
    const perms = phase1Permissions();
    assert.ok(perms.has('settings.business') && perms.has('security.manage'), 'permission keys read from 0001');
    for (const r of ROUTES) {
      const where = `${r.name} (${key(r)})`;
      assert.match(r.name, /^[a-z0-9_]+(\.[a-z0-9_]+)*$/, where);
      assert.ok(!names.has(r.name), `name used twice: ${r.name}`);
      names.add(r.name);
      for (const field of ['name', 'kind', 'method', 'path', 'auth', 'perm', 'stepUp', 'body', 'query', 'input', 'output', 'rate', 'audit', 'handler']) {
        assert.ok(field in r, `${where} has no ${field}`);
      }
      assert.ok(KINDS.includes(r.kind), where);
      assert.ok(METHODS.includes(r.method), where);
      assert.match(r.path, /^\/[a-z0-9/:.*_-]*$/i, where);
      assert.equal(r.kind === 'api', r.path.startsWith('/api/'), `${where}: api routes and only api routes live under /api/`);
      assert.match(r.auth, AUTH_VALUES, where);
      assert.ok(STEP_UP_VALUES.includes(r.stepUp), where);
      assert.ok(r.perm === null || perms.has(r.perm), `${where}: permission ${r.perm} is not in 0001`);
      if (r.stepUp !== 'none' || r.perm) assert.notEqual(r.auth, 'public', `${where}: a permission or step-up needs a session`);
      assert.ok(['none', 'json', 'png', 'csp-report', 'raw'].includes(r.body.type), where);
      assert.ok(Number.isInteger(r.body.cap) && r.body.cap >= 0 && r.body.cap <= 6 * 1024 * 1024, where);
      assert.equal(r.body.type === 'none', r.body.cap === 0, `${where}: a body cap goes with a body type`);
      if (r.method === 'GET') assert.equal(r.body.type, 'none', `${where}: GET takes no body`);
      if (r.body.type === 'json') assert.ok(r.input && r.input.type === 'object', `${where}: a JSON body needs an input schema`);
      if (r.input) assert.equal(r.input.additionalProperties, false, `${where}: unknown fields must be refused`);
      if (r.method !== 'GET' && r.kind === 'api') assert.notEqual(r.body.type, 'none', `${where}: state changes declare a body`);
      if (r.query) assert.equal(r.query.additionalProperties, false, where);
      if (r.output) assert.equal(r.output.type, 'object', where);
      assert.ok(Array.isArray(r.rate), where);
      for (const b of r.rate) assert.ok(BUCKETS[b], `${where}: unknown rate bucket ${b}`);
      assert.ok(Array.isArray(r.audit), where);
      assert.match(r.handler, /^[a-z]+\.[A-Za-z]+$/, where);
      if (r.decoy) assert.equal(r.auth, 'restricted:verify_email', `${where}: only sign-up's routes take the decoy cookie`);
      // Nothing chooses a business: no field named like a business or person id, anywhere in an input or query.
      const fields = JSON.stringify([r.input, r.query]);
      assert.ok(!/"(tenantId|businessId|userId|tenant_id)"/.test(fields), `${where}: takes an id that picks a business or person`);
    }
  });

  await t.test('auth, permission, step-up and audit agree with the brief', () => {
    const events = phase1Events();
    assert.ok(events.size >= 25, 'phase-1 events read from the brief');
    const byKey = new Map(ROUTES.map((r) => [key(r), r]));
    for (const row of listed.filter((x) => x.section === '### 5.2 API')) {
      const r = byKey.get(key(row));
      const where = `${r.name} (${key(r)})`;
      const [, , authCell, permCell, , , auditCell] = row.cells;
      const want = expectedAuth(authCell);
      assert.equal(r.auth, want.auth, `${where}: auth (brief: ${authCell})`);
      assert.equal(Boolean(r.decoy), want.decoy, `${where}: decoy cookie (brief: ${authCell})`);
      const perm = ticks(permCell).find((x) => EVENT.test(x)) || null;
      assert.equal(r.perm, perm, `${where}: permission (brief: ${permCell})`);
      assert.equal(r.stepUp, /settings step-up/.test(permCell) ? 'settings' : 'none', `${where}: step-up (brief: ${permCell})`);
      assert.deepEqual([...r.audit].sort(), expectedAudit(auditCell), `${where}: audit events (brief: ${auditCell})`);
      for (const e of r.audit) assert.ok(events.has(e), `${where}: ${e} is not in the brief's phase-1 event list`);
    }
    for (const row of listed.filter((x) => x.section === '### 5.1 Pages and public files')) {
      const r = byKey.get(key(row));
      assert.equal(r.auth, 'public', `${r.name}: pages and public files need no session`);
      assert.deepEqual(r.audit, [], r.name);
    }
  });

  await t.test('rate buckets carry the brief\'s limits; pages, public calls and signed-in calls each have their bucket', () => {
    for (const [name, [limit, windowSec]] of Object.entries(BRIEF_LIMITS)) {
      assert.ok(BUCKETS[name], `no bucket ${name}`);
      assert.equal(BUCKETS[name].limit, limit, `${name} limit`);
      assert.equal(BUCKETS[name].windowSec, windowSec, `${name} window`);
    }
    for (const r of ROUTES) {
      if (r.kind === 'api' && r.auth === 'public') {
        assert.ok(r.rate.some((b) => BUCKETS[b].key === 'ip'), `${r.name}: a public call needs an address bucket`);
      }
      if (r.kind === 'api' && r.auth !== 'public' && r.name !== 'auth.sign_out' && !r.decoy) {
        assert.ok(r.rate.some((b) => BUCKETS[b].key === 'session'), `${r.name}: a signed-in call needs a session bucket`);
      }
    }
    assert.deepEqual(ROUTES.find((r) => r.path === '/s/:link').rate, ['signin_page_ip'], 'the branded sign-in page is rate-limited');
  });

  await t.test('every declared path matches only itself: no route shadows another', () => {
    const router = createRouter(ROUTES);
    const sample = { link: 'acme-0123456789', hash: '0123456789abcdef', size: '192', id: '0123456789abcdef', build: '0123456789ab' };
    for (const r of ROUTES) {
      const path = r.path.replace(/:([a-z]+)/g, (_, p) => sample[p]).replace('*', 'css/base.css');
      const m = router.match(r.method, path);
      assert.ok(m, `${r.name}: ${path} does not match`);
      assert.equal(m.route.name, r.name, `${path} matched ${m.route.name}, not ${r.name}`);
    }
  });
});
