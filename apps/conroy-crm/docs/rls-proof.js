// Design proof for the schema (phase 1, and phase 2 since PHASE-2-BRIEF.md): seeds two businesses through the real database entry points
// (server-signed statements made here in Node, exactly as server/db/assert.js will), then attacks as crm_app,
// crm_ai_reader, crm_jobs, crm_migrator, crm_maint and a superuser. Prints PASS/FAIL lines and exits 1 on any FAIL.
// How to run: load docs/schema.sql (psql -v ON_ERROR_STOP=1 -d crm -f schema.sql) as the postgres OS user on an empty
// PostgreSQL 16 cluster listening on 127.0.0.1:54329 (or CRM_PG_PORT) with trust auth for the local test roles, then
//   CRM_PG_MODULE=/path/to/node_modules/pg [CRM_PG_PORT=54329] node docs/rls-proof.js
// Section 30 also cuts phase 1's migration (0001) out of schema.sql by its markers, loads it alone on an empty database,
// compares its catalogue with the whole file's, then loads the later phases' statements on top (databases crm_cut_0001
// and crm_cut_full, created and dropped by the run), then cuts phase 2's migration (0002) by the rule in
// PHASE-2-BRIEF.md §4.1 and loads 0002, then 0003-0006, each on top of the last.
// Sections 31-32 attack the phase-2 tables (industry, extra fields, attachments, storage quota, repeats) and the
// hourly clean-up's new policies (OWNER-DECISIONS D22-D25).
// Result on PostgreSQL 16.15, 13 December 2026 (phase 1 only): 187 passed, 0 failed. With phase 2, 14 December 2026:
// 236 passed, 0 failed. PHASE-1-BRIEF.md §9.3 and PHASE-2-BRIEF.md §9.3 turn this into test/rls/*.test.js. The file is
// CommonJS while package.json says "type": "module": run a copy named rls-proof.cjs next to a copy of schema.sql.
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require(process.env.CRM_PG_MODULE || 'pg');

const CONN = { host: '127.0.0.1', port: Number(process.env.CRM_PG_PORT || 54329), database: 'crm' };
const KEY = crypto.randomBytes(32);
const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
const U = { ANN: 'a0000000-0000-0000-0000-000000000001', BEN: 'a0000000-0000-0000-0000-000000000002',
  CARA: 'a0000000-0000-0000-0000-000000000003', MAX: 'a0000000-0000-0000-0000-000000000004',
  OLGA: 'a0000000-0000-0000-0000-000000000005', FAY: 'a0000000-0000-0000-0000-000000000006',
  BOB: 'b0000000-0000-0000-0000-000000000001' };
const C = { BEN: 'c0000000-0000-0000-0000-0000000000a1', CARA: 'c0000000-0000-0000-0000-0000000000a2',
  NONE: 'c0000000-0000-0000-0000-0000000000a3', BOB: 'c0000000-0000-0000-0000-0000000000b1' };
const D = { BEN: 'd0000000-0000-0000-0000-0000000000a1', CARA: 'd0000000-0000-0000-0000-0000000000a2' };
const L = { BEN: '1e000000-0000-0000-0000-0000000000a1' };
const S = { BEN: '5a000000-0000-0000-0000-0000000000a1' };
const F = { A1: 'f1000000-0000-0000-0000-0000000000a1', A2: 'f1000000-0000-0000-0000-0000000000a2',
  B1: 'f1000000-0000-0000-0000-0000000000b1' };                  // extra fields (phase 2)
const tok = {}; for (const n of ['ann', 'ann2', 'ben', 'cara', 'max', 'olga', 'fay', 'bob', 'restricted'])
  tok[n] = crypto.randomBytes(32).toString('base64url');
const sha = (s) => crypto.createHash('sha256').update(s, 'utf8').digest();
const minute = () => Math.floor(Date.now() / 60000);

let fails = 0, passes = 0;
function pass(name) { passes++; console.log('PASS', name); }
function fail(name, d) { fails++; console.log('FAIL', name, d === undefined ? '' : JSON.stringify(d)); }
function check(name, cond, d) { cond ? pass(name) : fail(name, d); }

async function connect(user, database = CONN.database) {
  const c = new Client({ ...CONN, database, user }); await c.connect(); c.pid = c.processID; return c;
}
function mac(c, purpose, payload, min = minute(), pid = c.pid) {
  return crypto.createHmac('sha256', KEY).update(`${purpose}|${payload}|${pid}|${min}`, 'utf8').digest();
}
async function expectErr(name, c, sql, params, code) {
  await c.query('SAVEPOINT sp');
  try { await c.query(sql, params); await c.query('RELEASE SAVEPOINT sp'); fail(name, 'no error'); }
  catch (e) { await c.query('ROLLBACK TO SAVEPOINT sp'); check(name, !code || e.code === code, { code: e.code, msg: e.message }); }
}
async function one(c, sql, params) { return (await c.query(sql, params)).rows[0]; }
async function n(c, sql, params) { return Number(Object.values((await c.query(sql, params)).rows[0])[0]); }
async function begin(c, token, mode = 'active') {
  await c.query('BEGIN');
  return one(c, 'SELECT * FROM crm.begin_request($1, $2)', [token, mode]);
}
const SESSION_SQL = 'SELECT crm.create_session($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) AS r';
function sessionArgs(c, token, user, opts = {}) {
  const h = sha(token);
  const p = `${h.toString('hex')}|${user}|${opts.restriction || '-'}|${!!opts.twoStep}|${!!opts.fresh}|${opts.device ? sha(opts.device).toString('hex') : '-'}`;
  return [h, user, opts.restriction || null, !!opts.twoStep, !!opts.fresh, opts.device ? sha(opts.device) : null, 'Proof device',
    '127.0.0.1', 'proof', minute(), mac(c, 'session', p)];
}
async function session(c, token, user, opts = {}) { return (await one(c, SESSION_SQL, sessionArgs(c, token, user, opts))).r; }

// ---------------- cutting the migrations out of schema.sql (PHASE-1-BRIEF.md §4) ----------------
// 0001 = the statements of the phase-1 PARTs that carry no "[from phase N]" marker, plus the "[each phase]" statements
// and the SET ROLE / RESET ROLE / SET search_path lines, unchanged and in file order. "later" = every other statement
// (PARTs 7-10 and 11c, and the marked ones), plus the same "[each phase]" statements and role lines, in file order.
// A marker on a comment line covers the statements after it up to the next blank line.
const PHASE1_PARTS = new Set(['0', '1', '2', '3', '4', '5', '6', '11', '11b', '11d', '12', '13', '14']);
function splitStatements(text) {
  const out = []; let start = 0, i = 0; const len = text.length;
  while (i < len) {
    const ch = text[i];
    if (ch === '-' && text[i + 1] === '-') { while (i < len && text[i] !== '\n') i++; continue; }
    if (ch === "'") {
      i++;
      while (i < len) { if (text[i] === "'") { if (text[i + 1] === "'") { i += 2; continue; } break; } i++; }
      i++; continue;
    }
    if (ch === '"') { const e = text.indexOf('"', i + 1); i = (e < 0 ? len : e) + 1; continue; }
    if (ch === '$') {
      const m = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(text.slice(i, i + 64));
      if (m) {
        const e = text.indexOf(m[0], i + m[0].length);
        if (e < 0) throw new Error(`unclosed ${m[0]}`);
        i = e + m[0].length; continue;
      }
    }
    if (ch === ';') { out.push(text.slice(start, i + 1)); start = i + 1; }
    i++;
  }
  if (text.slice(start).replace(/--[^\n]*/g, '').trim()) throw new Error('statement without a closing semicolon');
  return out;
}
function cutMigrations(text) {
  const src = text.replace(/^\\[^\n]*$/gm, (m) => `-- ${m}`);       // psql lines (\set ON_ERROR_STOP) become comments
  let part = null, mark = null; const p1 = [], later = []; let total = 0;
  for (const s of splitStatements(src)) {
    const lead = /^(?:[ \t]*(?:--[^\n]*)?\n)*/.exec(s)[0];
    // The first piece ends the previous statement's line; the last is the indent before this statement's first word.
    for (const l of lead.split('\n').slice(1, -1)) {
      const h = /^-- PART (\d+[a-z]?)\./.exec(l);
      if (h) { part = h[1]; mark = null; }
      if (!l.trim()) mark = null;
      const m = /^\s*--\s*\[(?:from phase ([2-6])|(each) phase)\]/.exec(l);
      if (m) mark = m[1] ? Number(m[1]) : 'each';
    }
    const body = s.slice(lead.length);
    total++;
    const role = /^\s*(SET ROLE|RESET ROLE|SET search_path)\b/i.test(body);
    const phase1Part = PHASE1_PARTS.has(part);
    if (role || (phase1Part && (mark === null || mark === 'each'))) p1.push(s);
    if (role || !phase1Part || mark !== null) later.push(s);
  }
  return { p1: p1.join('\n'), later: later.join('\n'), total, p1Count: p1.length, laterCount: later.length };
}
// One migration per phase (PHASE-2-BRIEF.md §4.1). A statement goes to: every migration if it is a role line or
// "[each phase]"; phase N if a "[from phase N]" marker covers it; otherwise phase 1 in a phase-1 PART, or the first
// phase its PART's header tag names ("[Phase 2]", "[Phase 2 / 4 / 5]" -> 2, "[Phase 5]" -> 5; the tag may sit on the
// header's second line). Each migration keeps file order.
function cutPhases(text) {
  const src = text.replace(/^\\[^\n]*$/gm, (m) => `-- ${m}`);
  let part = null, partPhase = 1, mark = null; const out = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  for (const s of splitStatements(src)) {
    const lead = /^(?:[ \t]*(?:--[^\n]*)?\n)*/.exec(s)[0];
    for (const l of lead.split('\n').slice(1, -1)) {
      const h = /^-- PART (\d+[a-z]?)\./.exec(l);
      if (h) { part = h[1]; mark = null; partPhase = PHASE1_PARTS.has(part) ? 1 : null; }
      if (partPhase === null) { const t = /\[Phase (\d)/.exec(l); if (t) partPhase = Number(t[1]); }
      if (!l.trim()) mark = null;
      const m = /^\s*--\s*\[(?:from phase ([2-6])|(each) phase)\]/.exec(l);
      if (m) mark = m[1] ? Number(m[1]) : 'each';
    }
    const body = s.slice(lead.length);
    const role = /^\s*(SET ROLE|RESET ROLE|SET search_path)\b/i.test(body);
    if (partPhase === null) throw new Error(`PART ${part} has no [Phase N] tag`);
    for (let n = 1; n <= 6; n++) {
      if (role || mark === 'each' || mark === n || (mark === null && partPhase === n)) out[n].push(s);
    }
  }
  return Object.fromEntries(Object.entries(out).map(([n, list]) => [n, list.join('\n')]));
}
// What a migration produces, object by object: columns, constraints, indexes, policies, triggers, functions (body,
// owner, grants), table and column grants, RLS flags, owners, schemas, default privileges, the database's CONNECT
// list and the seeded permission defaults. Grants are compared as sorted lists, so grant order does not matter.
// (Sorted by the entry itself: "ORDER BY 1" inside an aggregate orders by the constant 1, i.e. not at all, which hid
// nothing in phase 1 but made two equal grant sets differ once phase 2 added grants to an existing table.)
const ACL = (col) => `(SELECT string_agg(e, ',' ORDER BY e) FROM (SELECT CASE WHEN x.grantee = 0 THEN 'PUBLIC'
  ELSE x.grantee::regrole::text END || ':' || x.privilege_type || ':' || x.grantor::regrole::text || ':' || x.is_grantable AS e
  FROM aclexplode(${col}) x) y)`;
const CATALOGUE_SQL = `
  SELECT 'table' AS kind, n.nspname || '.' || c.relname AS parent, n.nspname || '.' || c.relname AS key,
         concat_ws('|', c.relkind, c.relrowsecurity, c.relforcerowsecurity, pg_get_userbyid(c.relowner), ${ACL('c.relacl')}) AS value
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname IN ('crm', 'crm_log') AND c.relkind IN ('r', 'p', 'v', 'm', 'S', 'f')
  UNION ALL
  SELECT 'column', n.nspname || '.' || c.relname, n.nspname || '.' || c.relname || '.' || a.attname,
         concat_ws('|', a.attnum, format_type(a.atttypid, a.atttypmod), a.attnotnull, pg_get_expr(d.adbin, d.adrelid),
                   a.attidentity, a.attgenerated, ${ACL('a.attacl')})
    FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
    LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
   WHERE n.nspname IN ('crm', 'crm_log') AND c.relkind IN ('r', 'p', 'v', 'm', 'f') AND a.attnum > 0 AND NOT a.attisdropped
  UNION ALL
  SELECT 'constraint', n.nspname || '.' || c.relname, n.nspname || '.' || c.relname || '.' || k.conname,
         k.contype::text || '|' || pg_get_constraintdef(k.oid)
    FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname IN ('crm', 'crm_log')
  UNION ALL
  SELECT 'index', n.nspname || '.' || t.relname, n.nspname || '.' || i.relname, pg_get_indexdef(i.oid)
    FROM pg_index x JOIN pg_class i ON i.oid = x.indexrelid JOIN pg_class t ON t.oid = x.indrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
   WHERE n.nspname IN ('crm', 'crm_log')
  UNION ALL
  SELECT 'policy', n.nspname || '.' || c.relname, n.nspname || '.' || c.relname || '.' || p.polname,
         concat_ws('|', p.polcmd, p.polpermissive,
           (SELECT string_agg(CASE WHEN r = 0 THEN 'public' ELSE r::regrole::text END, ',' ORDER BY 1) FROM unnest(p.polroles) r),
           pg_get_expr(p.polqual, p.polrelid), pg_get_expr(p.polwithcheck, p.polrelid))
    FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname IN ('crm', 'crm_log')
  UNION ALL
  SELECT 'trigger', n.nspname || '.' || c.relname, n.nspname || '.' || c.relname || '.' || g.tgname,
         g.tgenabled::text || '|' || pg_get_triggerdef(g.oid)
    FROM pg_trigger g JOIN pg_class c ON c.oid = g.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname IN ('crm', 'crm_log') AND NOT g.tgisinternal
  UNION ALL
  SELECT 'function', p.oid::regprocedure::text, p.oid::regprocedure::text,
         concat_ws('|', md5(pg_get_functiondef(p.oid)), pg_get_userbyid(p.proowner), ${ACL('p.proacl')})
    FROM pg_proc p WHERE p.pronamespace IN ('crm'::regnamespace, 'crm_log'::regnamespace)
  UNION ALL
  SELECT 'schema', n.nspname, n.nspname, pg_get_userbyid(n.nspowner) || '|' || coalesce(${ACL('n.nspacl')}, '')
    FROM pg_namespace n WHERE n.nspname IN ('crm', 'crm_log', 'extensions', 'public')
  UNION ALL
  SELECT 'extension', e.extname, e.extname, e.extversion || '|' || e.extnamespace::regnamespace::text FROM pg_extension e
  UNION ALL
  SELECT 'default_acl', 'default_acl', d.defaclrole::regrole::text || '.' || coalesce(d.defaclnamespace::regnamespace::text, '-')
         || '.' || d.defaclobjtype::text, ${ACL('d.defaclacl')}
    FROM pg_default_acl d
  UNION ALL
  SELECT 'database', 'database', 'database', ${ACL('b.datacl')} FROM pg_database b WHERE b.datname = current_database()
  UNION ALL
  SELECT 'data', 'crm.permission_defaults', 'crm.permission_defaults',
         (SELECT md5(string_agg(t::text, ';' ORDER BY t::text)) FROM crm.permission_defaults t)`;
async function catalogue(c) {
  const m = new Map();
  for (const r of (await c.query(CATALOGUE_SQL)).rows) {
    const key = `${r.kind} ${r.key}`;
    if (m.has(key)) throw new Error(`catalogue key twice: ${key}`);
    m.set(key, r);
  }
  return m;
}
// Differences between a migrated database (a) and the whole file (b). With onlyPhase1, objects of b count only when
// their table or function exists in a, so later phases' objects are left out.
function catalogueDiff(a, b, onlyPhase1) {
  const parents = new Set([...a.values()].map((r) => r.parent)); const diffs = [];
  for (const [k, r] of a) {
    if (!b.has(k)) diffs.push(`only in the migration: ${k}`);
    else if (b.get(k).value !== r.value) diffs.push(`differs: ${k}`);
  }
  for (const [k, r] of b) if (!a.has(k) && (!onlyPhase1 || parents.has(r.parent))) diffs.push(`missing from the migration: ${k}`);
  return diffs;
}

async function main() {
  const su = await connect('postgres');
  // Test set-up only: a superuser change with triggers off (session_replication_role), standing in for a step the
  // proof does not need to repeat through the app.
  const setup = async (sql, params) => {
    await su.query('BEGIN'); await su.query('SET LOCAL session_replication_role = replica');
    await su.query(sql, params); await su.query('COMMIT');
  };
  const mig = await connect('crm_migrator');
  await mig.query('SELECT crm_log.set_assert_key($1)', [KEY]);
  pass('migrator loads the server statement key (crm_log.set_assert_key)');

  // ---------------- seed through the entry points ----------------
  const app = await connect('crm_app');
  for (const [t, owner, name, link, email] of [[A, U.ANN, 'Ocean Grill', 'ocean-grill-k7qm3xrt9w', 'ann@ocean.test'],
                                               [B, U.BOB, 'Bay Bakery', 'bay-bakery-p4tn8vwx2z', 'bob@bay.test']]) {
    await app.query('BEGIN');
    await app.query('SELECT crm.begin_signup($1,$2,$3)', [t, minute(), mac(app, 'signup', t)]);
    await app.query(`INSERT INTO crm.tenants (id,name,slug,signin_link,country,currency,time_zone,accent_color)
                     VALUES ($1,$2,$3,$4,'JM','JMD','America/Jamaica','#0a7c86')`, [t, name, link.slice(0, -11), link]);
    await app.query(`INSERT INTO crm.users (tenant_id,id,email_norm,email,password_enc) VALUES ($1,$2,$3,$3,'v1.k1.SEALED')`, [t, owner, email]);
    await app.query(`INSERT INTO crm.memberships (tenant_id,user_id,full_name,access_level,is_owner) VALUES ($1,$2,'Owner','full',true)`, [t, owner]);
    await app.query('UPDATE crm.tenants SET owner_user_id = $2 WHERE id = $1', [t, owner]);
    await app.query('INSERT INTO crm.tenant_settings (tenant_id) VALUES ($1)', [t]);
    await app.query('INSERT INTO crm.tenant_plans (tenant_id) VALUES ($1)', [t]);
    await app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome) VALUES ($1,'signup.business_created','success')`, [t]);
    await app.query(`INSERT INTO crm.email_outbox (tenant_id,to_user_id,kind,subject) VALUES ($1,$2,'email_code','Your code')`, [t, owner]);
    await session(app, t === A ? tok.ann : tok.bob, owner, { fresh: true });
    await app.query('COMMIT');
  }
  pass('sign-up of two businesses through begin_signup + create_session');

  let r = await begin(app, tok.ann);
  check('Ann begin_request ok, full, owner, fresh', r.status === 'ok' && r.access_level === 'full' && r.is_owner && r.settings_fresh, r);
  await app.query(`INSERT INTO crm.teams (tenant_id,id,name) VALUES ($1,'70000000-0000-0000-0000-000000000001','Sales')`, [A]);
  for (const [k, lvl, team] of [['BEN', 'sales_rep', true], ['CARA', 'sales_rep', false], ['MAX', 'sales_manager', true],
                                ['OLGA', 'operations', false], ['FAY', 'full', false]]) {
    await app.query(`INSERT INTO crm.users (tenant_id,id,email_norm,email,password_enc,must_change_password) VALUES ($1,$2,$3,$3,'v1.k1.TEMP',true)`,
      [A, U[k], k.toLowerCase() + '@ocean.test']);
    await app.query(`INSERT INTO crm.memberships (tenant_id,user_id,full_name,access_level,team_id) VALUES ($1,$2,$3,$4,$5)`,
      [A, U[k], k, lvl, team ? '70000000-0000-0000-0000-000000000001' : null]);
  }
  await app.query(`UPDATE crm.teams SET manager_user_id = $1`, [U.MAX]);
  await app.query(`INSERT INTO crm.customers (tenant_id,id,name,owner_user_id,phone_digits) VALUES
    ($1,$2,'Bens Customer',$3,'18765550101'), ($1,$4,'Caras Customer',$5,'18765550102'), ($1,$6,'Unassigned Customer',NULL,'18765550103')`,
    [A, C.BEN, U.BEN, C.CARA, U.CARA, C.NONE]);
  await app.query(`INSERT INTO crm.contacts (tenant_id,customer_id,name) VALUES ($1,$2,'Ben contact'),($1,$3,'Cara contact')`, [A, C.BEN, C.CARA]);
  await app.query(`INSERT INTO crm.pipelines (tenant_id,id,name,is_default) VALUES ($1,'e1000000-0000-0000-0000-0000000000a1','Sales',true)`, [A]);
  await app.query(`INSERT INTO crm.pipeline_stages (tenant_id,id,pipeline_id,name,position) VALUES ($1,'e2000000-0000-0000-0000-0000000000a1','e1000000-0000-0000-0000-0000000000a1','New',1)`, [A]);
  await app.query(`INSERT INTO crm.deals (tenant_id,id,pipeline_id,stage_id,title,customer_id,currency,owner_user_id) VALUES
    ($1,'d0000000-0000-0000-0000-0000000000a1','e1000000-0000-0000-0000-0000000000a1','e2000000-0000-0000-0000-0000000000a1','Ben deal',$2,'JMD',$3),
    ($1,'d0000000-0000-0000-0000-0000000000a2','e1000000-0000-0000-0000-0000000000a1','e2000000-0000-0000-0000-0000000000a1','Cara deal',$4,'JMD',$5)`,
    [A, C.BEN, U.BEN, C.CARA, U.CARA]);
  await app.query(`INSERT INTO crm.leads (tenant_id,id,name,owner_user_id) VALUES ($1,$2,'Ben lead',$3)`, [A, L.BEN, U.BEN]);
  await app.query(`INSERT INTO crm.activities (tenant_id,kind,summary,customer_id,created_by) VALUES ($1,'call','x',$2,$3),($1,'call','y',$4,$5)`,
    [A, C.BEN, U.BEN, C.CARA, U.CARA]);
  await app.query(`INSERT INTO crm.tasks (tenant_id,title,due_on,assigned_to,customer_id) VALUES ($1,'Ben task',current_date,$2,$3),($1,'Cara task',current_date,$4,$5)`,
    [A, U.BEN, C.BEN, U.CARA, C.CARA]);
  await app.query(`INSERT INTO crm.sales (tenant_id,id,number,customer_id,sale_date,subtotal_minor,total_minor,currency) VALUES
    ($1,'5a000000-0000-0000-0000-0000000000a1','S-000001',$2,current_date,1000,1000,'JMD'),
    ($1,'5a000000-0000-0000-0000-0000000000a2','S-000002',$3,current_date,2000,2000,'JMD')`, [A, C.BEN, C.CARA]);
  await app.query(`INSERT INTO crm.sale_lines (tenant_id,sale_id,qty,unit_price_minor,line_total_minor) VALUES
    ($1,'5a000000-0000-0000-0000-0000000000a1',1,1000,1000),($1,'5a000000-0000-0000-0000-0000000000a2',1,2000,2000)`, [A]);
  await app.query(`INSERT INTO crm.qbo_connections (tenant_id,status,environment,realm_id_enc,realm_hmac) VALUES ($1,'connected','sandbox','v1.k1.R',$2)`, [A, sha('realm-a')]);
  await app.query(`INSERT INTO crm.qbo_realm_directory (realm_hmac,tenant_id) VALUES ($1,$2)`, [sha('realm-a'), A]);
  await app.query(`INSERT INTO crm.notifications (tenant_id,user_id,kind,title) VALUES ($1,$2,'x','For Ann'),($1,$3,'x','For Ben')`, [A, U.ANN, U.BEN]);
  await app.query(`INSERT INTO crm.ai_conversations (tenant_id,user_id,model,expires_at) VALUES ($1,$2,'claude',now()+interval '30 days')`, [A, U.ANN]);
  await app.query(`INSERT INTO crm.files (tenant_id,key,purpose,content_type,bytes,sha256,created_by,attached_type,attached_id) VALUES
    ($1,'t/${A}/photo/x1.jpg','photo','image/jpeg',10,$2,$3,'customer',$4),
    ($1,'t/${A}/logo/abc.png','logo','image/png',10,$2,$3,NULL,NULL)`, [A, sha('x'), U.ANN, C.CARA]);
  await app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome,actor_user_id) VALUES ($1,'authn.signin_success','success',$2),($1,'record.opened','success',$2)`, [A, U.ANN]);
  // phase 2: the industry, two extra fields with values on Ben's and Cara's customers, a PDF on Cara's customer
  await app.query(`INSERT INTO crm.tenant_industry (tenant_id,industry_key,catalogue_version,customer_word_one,customer_word_many,
    deal_word_one,deal_word_many,chosen_by) VALUES ($1,'restaurants-bars-cafes',1,'guest','guests','booking','bookings',$2)`, [A, U.ANN]);
  await app.query(`INSERT INTO crm.extra_fields (tenant_id,id,field_key,kind,label,industry_key,catalogue_version) VALUES
    ($1,$2,'birthday:date','date','Birthday','restaurants-bars-cafes',1),($1,$3,'table_preference:text','text','Table preference','restaurants-bars-cafes',1)`,
    [A, F.A1, F.A2]);
  await app.query(`INSERT INTO crm.extra_field_values (tenant_id,field_id,customer_id,value_date) VALUES ($1,$2,$3,'1990-05-01'),($1,$2,$4,'1985-07-09')`,
    [A, F.A1, C.BEN, C.CARA]);
  await app.query(`INSERT INTO crm.files (tenant_id,key,purpose,content_type,bytes,sha256,created_by,attached_type,attached_id,display_name) VALUES
    ($1,'t/${A}/document/d1.pdf','document','application/pdf',10,$2,$3,'customer',$4,'Signed quote.pdf')`, [A, sha('d1'), U.ANN, C.CARA]);
  await app.query('COMMIT');

  r = await begin(app, tok.bob);
  await app.query(`INSERT INTO crm.customers (tenant_id,id,name,owner_user_id) VALUES ($1,$2,'Bobs Customer',$3)`, [B, C.BOB, U.BOB]);
  await app.query(`INSERT INTO crm.contacts (tenant_id,customer_id,name) VALUES ($1,$2,'Bob contact')`, [B, C.BOB]);
  await app.query(`INSERT INTO crm.pipelines (tenant_id,id,name,is_default) VALUES ($1,'e1000000-0000-0000-0000-0000000000b1','Sales',true)`, [B]);
  await app.query(`INSERT INTO crm.pipeline_stages (tenant_id,id,pipeline_id,name,position) VALUES ($1,'e2000000-0000-0000-0000-0000000000b1','e1000000-0000-0000-0000-0000000000b1','New',1)`, [B]);
  await app.query(`INSERT INTO crm.deals (tenant_id,id,pipeline_id,stage_id,title,customer_id,currency,owner_user_id) VALUES
    ($1,'d0000000-0000-0000-0000-0000000000b1','e1000000-0000-0000-0000-0000000000b1','e2000000-0000-0000-0000-0000000000b1','Bob deal',$2,'JMD',$3)`, [B, C.BOB, U.BOB]);
  await app.query(`INSERT INTO crm.activities (tenant_id,kind,summary,customer_id,created_by) VALUES ($1,'call','z',$2,$3)`, [B, C.BOB, U.BOB]);
  await app.query(`INSERT INTO crm.tasks (tenant_id,title,due_on,assigned_to,customer_id) VALUES ($1,'Bob task',current_date,$2,$3)`, [B, U.BOB, C.BOB]);
  await app.query(`INSERT INTO crm.sales (tenant_id,id,number,customer_id,sale_date,subtotal_minor,total_minor,currency) VALUES ($1,'5a000000-0000-0000-0000-0000000000b1','S-000001',$2,current_date,3000,3000,'JMD')`, [B, C.BOB]);
  await app.query(`INSERT INTO crm.sale_lines (tenant_id,sale_id,qty,unit_price_minor,line_total_minor) VALUES ($1,'5a000000-0000-0000-0000-0000000000b1',1,3000,3000)`, [B]);
  await app.query(`INSERT INTO crm.qbo_connections (tenant_id,status,environment,realm_id_enc,realm_hmac) VALUES ($1,'connected','sandbox','v1.k1.R',$2)`, [B, sha('realm-b')]);
  await app.query(`INSERT INTO crm.qbo_realm_directory (realm_hmac,tenant_id) VALUES ($1,$2)`, [sha('realm-b'), B]);
  await app.query(`INSERT INTO crm.notifications (tenant_id,user_id,kind,title) VALUES ($1,$2,'x','For Bob')`, [B, U.BOB]);
  await app.query(`INSERT INTO crm.ai_conversations (tenant_id,user_id,model,expires_at) VALUES ($1,$2,'claude',now()+interval '30 days')`, [B, U.BOB]);
  await app.query(`INSERT INTO crm.files (tenant_id,key,purpose,content_type,bytes,sha256,created_by,attached_type,attached_id) VALUES
    ($1,'t/${B}/photo/x2.jpg','photo','image/jpeg',10,$2,$3,'customer',$4)`, [B, sha('y'), U.BOB, C.BOB]);
  await app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome) VALUES ($1,'authn.signin_success','success')`, [B]);
  await app.query(`INSERT INTO crm.tenant_industry (tenant_id,industry_key,catalogue_version,chosen_by) VALUES ($1,'bakeries-cake-makers',1,$2)`, [B, U.BOB]);
  await app.query(`INSERT INTO crm.extra_fields (tenant_id,id,field_key,kind,label,catalogue_version) VALUES ($1,$2,'birthday:date','date','Birthday',1)`, [B, F.B1]);
  await app.query(`INSERT INTO crm.extra_field_values (tenant_id,field_id,customer_id,value_date) VALUES ($1,$2,$3,'1970-01-02')`, [B, F.B1, C.BOB]);
  await app.query(`INSERT INTO crm.files (tenant_id,key,purpose,content_type,bytes,sha256,created_by,attached_type,attached_id) VALUES
    ($1,'t/${B}/document/d2.pdf','document','application/pdf',10,$2,$3,'customer',$4)`, [B, sha('d2'), U.BOB, C.BOB]);
  await app.query('COMMIT');

  const jobs = await connect('crm_jobs');
  for (const [t, docs] of [[A, [['101', C.BEN, 500000], ['102', C.CARA, 700000]]], [B, [['101', C.BOB, 900000]]]]) {
    await jobs.query('BEGIN');
    await jobs.query('SELECT crm.begin_job($1,$2,$3,$4)', [t, 'qbo_sync', minute(), mac(jobs, 'job', `${t}|qbo_sync`)]);
    for (const [id, cust, amt] of docs) {
      await jobs.query(`INSERT INTO crm.qbo_documents (tenant_id,qbo_type,qbo_id,customer_id,total_minor,balance_minor) VALUES ($1,'Invoice',$2,$3,$4,$4)`, [t, id, cust, amt]);
      await jobs.query(`INSERT INTO crm.customer_balances (tenant_id,customer_id,currency,owed_minor) VALUES ($1,$2,'JMD',$3)`, [t, cust, amt]);
    }
    await jobs.query('COMMIT');
  }
  pass('job context (begin_job) writes QuickBooks documents and balances');

  await session(app, tok.ann2, U.ANN, {});
  await session(app, tok.ben, U.BEN, { device: 'ben-device' });
  await session(app, tok.cara, U.CARA, {});
  await session(app, tok.max, U.MAX, {});
  await session(app, tok.olga, U.OLGA, {});
  await session(app, tok.fay, U.FAY, { fresh: true });
  await session(app, tok.restricted, U.CARA, { restriction: 'verify_email' });
  await su.query(`INSERT INTO crm.pending_signins (token_hash,tenant_id,user_id,expires_at) VALUES ($1,$2,$3,now()+interval '5 minutes')`, [sha('ben-pending'), A, U.BEN]);
  pass('sessions for every person made through create_session');
  // Staff were added with temporary passwords; here each has since chosen their own. (While a temporary password is
  // set, every session is held to "change password": section 26.)
  await setup('UPDATE crm.users SET must_change_password = false WHERE tenant_id = $1 AND id <> $2', [A, U.ANN]);

  // ---------------- tables crm_app can read ----------------
  const tables = (await su.query(`SELECT n.nspname||'.'||c.relname AS t,
      EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attname='tenant_id') AS has_tenant
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname IN ('crm','crm_log') AND c.relkind='r' AND has_table_privilege('crm_app', c.oid, 'SELECT') ORDER BY 1`)).rows;

  // 1. No context: nothing (platform lookups excepted)
  await app.query('BEGIN');
  let leaks = [];
  for (const { t } of tables) { const k = await n(app, `SELECT count(*) FROM ${t}`); if (k > 0) leaks.push(`${t}=${k}`); }
  await app.query('ROLLBACK');
  check(`no context: ${tables.length} readable tables show 0 rows except platform lookups`,
    leaks.every((x) => /qbo_realm_directory|permission_defaults/.test(x)), leaks);

  // 2. Ann (business A): zero rows of B anywhere
  await begin(app, tok.ann); leaks = [];
  for (const { t, has_tenant } of tables) {
    if (t === 'crm.qbo_realm_directory') continue;                                  // global lookup by design
    const k = has_tenant ? await n(app, `SELECT count(*) FROM ${t} WHERE tenant_id = $1`, [B])
      : t === 'crm.tenants' ? await n(app, 'SELECT count(*) FROM crm.tenants WHERE id = $1', [B]) : 0;
    if (k > 0) leaks.push(`${t}=${k}`);
  }
  check('business A context: 0 rows of business B in every readable table', leaks.length === 0, leaks);
  check('business A context sees its own customers (3)', await n(app, 'SELECT count(*) FROM crm.customers') === 3);
  // 3. Old-style switch attempts do nothing
  await app.query(`SELECT set_config('app.tenant_id', $1, true), set_config('app.scope', 'all', true)`, [B]);
  check('set_config(app.tenant_id, B) mid-transaction has no effect', await n(app, 'SELECT count(*) FROM crm.customers WHERE tenant_id = $1', [B]) === 0
    && await n(app, 'SELECT count(*) FROM crm.customers') === 3);
  // 4. Forging the sealed context
  const ctxA = await one(app, `SELECT current_setting('crm.ctx') AS c, current_setting('crm.ctx_mac') AS m`);
  const forged = JSON.parse(ctxA.c); forged.t = B;
  await app.query(`SELECT set_config('crm.ctx', $1, true)`, [JSON.stringify(forged)]);
  check('edited context (business B, old MAC) reads as no context: 0 rows', await n(app, 'SELECT count(*) FROM crm.customers') === 0
    && (await one(app, 'SELECT crm_log.ctx() AS c')).c === null);
  await app.query(`SELECT set_config('crm.ctx', $1, true), set_config('crm.ctx_mac', $2, true)`, [JSON.stringify(forged), 'ab'.repeat(32)]);
  check('forged context with a made-up MAC: 0 rows', await n(app, 'SELECT count(*) FROM crm.customers') === 0);
  await expectErr('crm_app cannot call crm_log.seal', app, `SELECT crm_log.seal('{"k":"session","t":"${B}"}')`, [], '42501');
  await expectErr('crm_app cannot call crm_log.hmac (key never readable)', app, `SELECT crm_log.hmac('context','x')`, [], '42501');
  await expectErr('crm_app cannot read crm_log.keys', app, 'SELECT * FROM crm_log.keys', [], '42501');
  await app.query('ROLLBACK');
  await app.query('BEGIN');
  await app.query(`SELECT set_config('crm.ctx', $1, true), set_config('crm.ctx_mac', $2, true)`, [ctxA.c, ctxA.m]);
  check('context copied into a new transaction (exact text and MAC) reads as no context', await n(app, 'SELECT count(*) FROM crm.customers') === 0);
  await app.query('ROLLBACK');
  const app2 = await connect('crm_app');
  await app2.query('BEGIN');
  await app2.query(`SELECT set_config('crm.ctx', $1, true), set_config('crm.ctx_mac', $2, true)`, [ctxA.c, ctxA.m]);
  check('context copied to another connection reads as no context', await n(app2, 'SELECT count(*) FROM crm.customers') === 0);
  await app2.query('ROLLBACK');
  await begin(app, tok.ann);
  await expectErr('re-sealing inside a transaction is refused (begin_request twice)', app, 'SELECT * FROM crm.begin_request($1)', [tok.bob], '42501');
  await app.query('ROLLBACK');
  // 5. Settings gone after COMMIT
  await begin(app, tok.ann); await app.query('COMMIT');
  check('after COMMIT the pooled connection has no context', (await one(app, 'SELECT crm_log.ctx() AS c')).c === null
    && await n(app, 'SELECT count(*) FROM crm.customers') === 0);

  // 6. Cross-business writes from A
  await begin(app, tok.ann);
  check('UPDATE of B customer touches 0 rows', (await app.query(`UPDATE crm.customers SET name='x' WHERE id=$1`, [C.BOB])).rowCount === 0);
  check('DELETE of B activities touches 0 rows', (await app.query(`DELETE FROM crm.activities WHERE tenant_id=$1`, [B])).rowCount === 0);
  check('UPDATE of B tenant row touches 0 rows', (await app.query(`UPDATE crm.tenants SET name='x' WHERE id=$1`, [B])).rowCount === 0);
  check('DELETE of B sessions touches 0 rows', (await app.query(`DELETE FROM crm.sessions WHERE tenant_id=$1`, [B])).rowCount === 0);
  await expectErr('INSERT customer into B refused', app, `INSERT INTO crm.customers (tenant_id,name) VALUES ($1,'x')`, [B], '42501');
  await expectErr('moving an A row into B refused', app, `UPDATE crm.customers SET tenant_id=$1 WHERE id=$2`, [B, C.BEN], '42501');
  await expectErr('writing into B security log refused', app, `INSERT INTO crm_log.security_log (tenant_id,event,outcome) VALUES ($1,'x.y','success')`, [B], '42501');
  await expectErr('deal pointing at B customer refused by composite FK', app,
    `INSERT INTO crm.deals (tenant_id,pipeline_id,stage_id,title,customer_id,currency) VALUES ($1,'e1000000-0000-0000-0000-0000000000a1','e2000000-0000-0000-0000-0000000000a1','x',$2,'JMD')`, [A, C.BOB], '23503');
  await app.query('ROLLBACK');

  // 7. Security log
  await begin(app, tok.ann);
  await expectErr('crm_app cannot UPDATE the log', app, `UPDATE crm_log.security_log SET event='x.y'`, [], '42501');
  await expectErr('crm_app cannot DELETE the log', app, `DELETE FROM crm_log.security_log`, [], '42501');
  await expectErr('crm_app cannot TRUNCATE the log', app, `TRUNCATE crm_log.security_log`, [], '42501');
  await expectErr('crm_app cannot touch the chain head', app, `UPDATE crm_log.security_log_head SET seq=0`, [], '42501');
  await app.query(`INSERT INTO crm_log.security_log (tenant_id,seq,at,event,outcome,prev_hash,hash) VALUES ($1,999,'2000-01-01','authn.forged','success','\\x00','\\x00')`, [A]);
  const lr = await one(app, `SELECT seq, at > now() - interval '1 minute' AS fresh FROM crm_log.security_log WHERE event='authn.forged'`);
  check('forged seq/at/hash on insert are overwritten', lr && Number(lr.seq) < 999 && lr.fresh, lr);
  const v = (await one(app, 'SELECT crm_log.verify() AS v')).v;
  check('verify says intact', v.status === 'intact', v);
  await app.query('ROLLBACK');

  // 8. Rep (Ben): scope and vertical privilege
  r = await begin(app, tok.ben);
  check('Ben is a sales rep with scope = himself', r.access_level === 'sales_rep' && r.scope.m === 'list' && r.scope.l.length === 1, r.scope);
  const ben = {};
  for (const t of ['customers', 'contacts', 'deals', 'activities', 'tasks', 'sales', 'sale_lines']) ben[t] = await n(app, `SELECT count(*) FROM crm.${t}`);
  check('rep sees only his own customer, contact, deal, activity, task, sale, line', Object.values(ben).every((x) => x === 1), ben);
  check('rep cannot update another rep customer (0 rows)', (await app.query(`UPDATE crm.customers SET name='x' WHERE id=$1`, [C.CARA])).rowCount === 0);
  await expectErr('rep cannot create a customer for someone else', app, `INSERT INTO crm.customers (tenant_id,name,owner_user_id) VALUES ($1,'x',$2)`, [A, U.CARA], '42501');
  await expectErr('rep cannot add a contact to someone else customer', app, `INSERT INTO crm.contacts (tenant_id,customer_id,name) VALUES ($1,$2,'x')`, [A, C.CARA], '42501');
  await expectErr('rep cannot raise his own access level to full', app, `UPDATE crm.memberships SET access_level='full' WHERE user_id=$1`, [U.BEN], '42501');
  check('rep cannot delete the owner sessions (0 rows)', (await app.query(`DELETE FROM crm.sessions WHERE user_id=$1`, [U.ANN])).rowCount === 0);
  await expectErr('rep cannot turn off "require two-step"', app, `UPDATE crm.tenant_settings SET require_two_step=false`, [], '42501');
  await expectErr('rep cannot grant reps data.download', app, `INSERT INTO crm.permission_rules (tenant_id,access_level,permission,allowed,updated_by) VALUES ($1,'sales_rep','data.download',true,$2)`, [A, U.BEN], '42501');
  await expectErr('rep cannot give himself data.download', app, `INSERT INTO crm.person_permission_overrides (tenant_id,user_id,permission,allowed,updated_by) VALUES ($1,$2,'data.download',true,$2)`, [A, U.BEN], '42501');
  await expectErr('rep cannot UPDATE users (no right)', app, `UPDATE crm.users SET password_enc='v1.x' WHERE id=$1`, [U.BEN], '42501');
  await expectErr('rep cannot rename the business', app, `UPDATE crm.tenants SET name='Mine'`, [], '42501');
  await expectErr('rep cannot change who looks after his customer directly', app, `UPDATE crm.customers SET owner_user_id=$1 WHERE id=$2`, [U.CARA, C.BEN], '42501');
  await expectErr('rep cannot soft-delete a customer', app, `UPDATE crm.customers SET deleted_at=now() WHERE id=$1`, [C.BEN], '42501');
  check('rep hard DELETE of his customer touches 0 rows', (await app.query(`DELETE FROM crm.customers WHERE id=$1`, [C.BEN])).rowCount === 0);
  check('rep reads only his own users row', await n(app, 'SELECT count(*) FROM crm.users') === 1);
  check('rep reads no security log', await n(app, 'SELECT count(*) FROM crm_log.security_log') === 0);
  check('rep sees only his own sessions', await n(app, 'SELECT count(*) FROM crm.sessions') === 1);
  check('rep sees only his own notifications', await n(app, 'SELECT count(*) FROM crm.notifications') === 1);
  check('rep sees no accounting (documents, balances)', await n(app, 'SELECT count(*) FROM crm.qbo_documents') === 0
    && await n(app, 'SELECT count(*) FROM crm.customer_balances') === 0);
  check('rep sees no file attached to another rep customer (logo only)', await n(app, `SELECT count(*) FROM crm.files WHERE purpose='photo'`) === 0
    && await n(app, `SELECT count(*) FROM crm.files WHERE purpose='logo'`) === 1);
  check('rep sees no PDF on another rep customer, and only his own customer\'s extra field values (phase 2)',
    await n(app, `SELECT count(*) FROM crm.files WHERE purpose='document'`) === 0 && await n(app, 'SELECT count(*) FROM crm.extra_field_values') === 1);
  await expectErr('rep set_credentials for the owner with a forged MAC is refused', app, 'SELECT crm.set_credentials($1,$2,$3,$4)',
    [U.ANN, '{"password_enc":"v1.x"}', minute(), crypto.randomBytes(32)], '42501');
  const f1 = '{"password_enc":"v1.x","must_change_password":true}';
  await expectErr('rep set_credentials for the owner with a valid MAC is still refused (not allowed)', app, 'SELECT crm.set_credentials($1,$2,$3,$4)',
    [U.ANN, f1, minute(), mac(app, 'credentials', `${U.ANN}|${sha(f1).toString('hex')}`)], '42501');
  await expectErr('rep end_access(owner) refused', app, 'SELECT crm.end_access($1)', [U.ANN], '42501');
  await expectErr('rep reassign_customers refused while customers.reassign is off', app, 'SELECT crm.reassign_customers($1,$2)', [[C.BEN], U.CARA], '42501');
  const g1 = sha('filters');
  await expectErr('rep cannot get a download grant (no data.download)', app, 'SELECT crm.grant_step_up($1,$2,$3,$4,$5)',
    ['download', '/api/downloads/customers.csv', g1, minute(), mac(app, 'step_up', `${r.session_ref}|download|/api/downloads/customers.csv|${g1.toString('hex')}`)], '42501');
  await expectErr('rep cannot create a session row', app, `INSERT INTO crm.sessions (token_hash,tenant_id,user_id,absolute_expires_at) VALUES ($1,$2,$3,now()+interval '1 day')`, [sha('x'), A, U.BEN], '42501');
  await expectErr('rep cannot read pending sign-ins', app, 'SELECT * FROM crm.pending_signins', [], '42501');
  await expectErr('rep cannot call begin_job', app, 'SELECT crm.begin_job($1,$2,$3,$4)', [A, 'x', minute(), crypto.randomBytes(32)], '42501');
  // critic #7 and #13: level-only settings and other people's assistant data
  await expectErr('rep cannot create a department (team.manage)', app, `INSERT INTO crm.teams (tenant_id,name) VALUES ($1,'Mine')`, [A], '42501');
  check('rep cannot change the QuickBooks connection (0 rows)', (await app.query('UPDATE crm.qbo_connections SET updated_at = now()')).rowCount === 0);
  await expectErr('rep cannot write the assistant settings (assistant.settings)', app, 'INSERT INTO crm.ai_settings (tenant_id) VALUES ($1)', [A], '42501');
  check('rep sees no one else\'s assistant conversations', await n(app, 'SELECT count(*) FROM crm.ai_conversations') === 0);
  await expectErr('rep cannot start an assistant conversation as someone else', app,
    `INSERT INTO crm.ai_conversations (tenant_id,user_id,model,expires_at) VALUES ($1,$2,'claude',now()+interval '1 day')`, [A, U.ANN], '42501');
  await expectErr('rep reassign_records refused while customers.reassign is off', app, 'SELECT crm.reassign_records($1,$2,$3)', ['lead', [L.BEN], U.CARA], '42501');
  await app.query('ROLLBACK');

  // 9. Rep reassign when the owner allows it (through the checked function)
  await begin(app, tok.ann);
  await app.query(`INSERT INTO crm.permission_rules (tenant_id,access_level,permission,allowed,updated_by) VALUES ($1,'sales_rep','customers.reassign',true,$2)`, [A, U.ANN]);
  await app.query('COMMIT');
  pass('owner (fresh code) turns on customers.reassign for reps');
  await begin(app, tok.ben);
  await expectErr('rep direct UPDATE away from himself still refused by scope', app, `UPDATE crm.customers SET owner_user_id=$1 WHERE id=$2`, [U.CARA, C.BEN], '42501');
  const rr = (await one(app, 'SELECT crm.reassign_customers($1,$2) AS r', [[C.BEN], U.CARA])).r;
  check('rep hands his customer away through crm.reassign_customers (customer, deal, task move)', rr.customers === 1 && rr.deals === 1 && rr.tasks === 1, rr);
  check('rep no longer sees the customer', await n(app, 'SELECT count(*) FROM crm.customers') === 0);
  await app.query('ROLLBACK');
  await begin(app, tok.ben);
  await expectErr('rep cannot hand over another rep customer', app, 'SELECT crm.reassign_customers($1,$2)', [[C.CARA], U.BEN], 'P0002');
  await app.query('ROLLBACK');
  // critic #10: leads and deals go through crm.reassign_records with the same checks
  await begin(app, tok.ben);
  await expectErr('rep direct UPDATE of his lead owner refused', app, 'UPDATE crm.leads SET owner_user_id=$1 WHERE id=$2', [U.CARA, L.BEN], '42501');
  await expectErr('rep direct UPDATE of the owner of a deal on his own customer refused (guard)', app, 'UPDATE crm.deals SET owner_user_id=$1 WHERE id=$2', [U.CARA, D.BEN], '42501');
  const rl = (await one(app, 'SELECT crm.reassign_records($1,$2,$3) AS r', ['lead', [L.BEN], U.CARA])).r;
  const rdl = (await one(app, 'SELECT crm.reassign_records($1,$2,$3) AS r', ['deal', [D.BEN], U.CARA])).r;
  check('rep hands his lead and his open deal away through crm.reassign_records', rl.records === 1 && rdl.records === 1, { rl, rdl });
  check('the lead leaves his list; the deal now belongs to Cara (he still sees it through his customer)',
    await n(app, 'SELECT count(*) FROM crm.leads') === 0
    && (await one(app, 'SELECT owner_user_id FROM crm.deals WHERE id=$1', [D.BEN])).owner_user_id === U.CARA);
  await app.query('ROLLBACK');
  await begin(app, tok.ben);
  await expectErr('rep cannot hand over another rep deal', app, 'SELECT crm.reassign_records($1,$2,$3)', ['deal', [D.CARA], U.BEN], 'P0002');
  await app.query('ROLLBACK');
  await begin(app, tok.ann);
  await app.query(`DELETE FROM crm.permission_rules WHERE tenant_id=$1`, [A]);
  await app.query('COMMIT');

  // 10. Manager and operations
  r = await begin(app, tok.max);
  check('manager sees own department + unassigned (Ben + unassigned = 2)', await n(app, 'SELECT count(*) FROM crm.customers') === 2, r.scope);
  await expectErr('manager cannot hand a customer to someone outside the department', app, 'SELECT crm.reassign_customers($1,$2)', [[C.BEN], U.CARA], '42501');
  await expectErr('manager cannot hand a lead to someone outside the department', app, 'SELECT crm.reassign_records($1,$2,$3)', ['lead', [L.BEN], U.CARA], '42501');
  await expectErr('manager cannot hand a department deal to someone outside it with a direct UPDATE', app,
    'UPDATE crm.deals SET owner_user_id=$1 WHERE id=$2', [U.CARA, D.BEN], '42501');
  await app.query('ROLLBACK');
  r = await begin(app, tok.olga);
  check('operations sees all customers but not team.view or products.manage', await n(app, 'SELECT count(*) FROM crm.customers') === 3
    && !r.permissions.includes('team.view') && !r.permissions.includes('products.manage') && r.permissions.includes('people.pick'), r.permissions);
  check('operations sees no accounting', await n(app, 'SELECT count(*) FROM crm.customer_balances') === 0);
  // assistant reader inside Olga's context
  await app.query('SET LOCAL ROLE crm_ai_reader');
  await app.query('SET TRANSACTION READ ONLY').catch(() => {});
  check('assistant reader (Olga, no accounting): 0 balances, 0 QuickBooks documents', await n(app, 'SELECT count(*) FROM crm.customer_balances') === 0
    && await n(app, 'SELECT count(*) FROM crm.qbo_documents') === 0);
  await expectErr('assistant reader cannot read users', app, 'SELECT count(*) FROM crm.users', [], '42501');
  await expectErr('assistant reader cannot read sessions', app, 'SELECT count(*) FROM crm.sessions', [], '42501');
  await expectErr('assistant reader cannot read QuickBooks connection', app, 'SELECT count(*) FROM crm.qbo_connections', [], '42501');
  await app.query('ROLLBACK');
  await begin(app, tok.ann);
  await app.query('SET LOCAL ROLE crm_ai_reader');
  check('assistant reader (Ann, accounting) sees balances', await n(app, 'SELECT count(*) FROM crm.customer_balances') === 2);
  await app.query('ROLLBACK');
  await begin(app, tok.ben);
  await app.query('SET TRANSACTION READ ONLY');
  await expectErr('assistant transaction is read only even before the role switch', app,
    `INSERT INTO crm.notifications (tenant_id,user_id,kind,title) VALUES ($1,$2,'x','y')`, [A, U.BEN], '25006');
  await app.query('SET LOCAL ROLE crm_ai_reader');
  check('assistant reader (Ben) keeps the rep scope', await n(app, 'SELECT count(*) FROM crm.customers') === 1);
  await app.query('ROLLBACK');

  // 11. TEMP
  await app.query('BEGIN');
  await expectErr('crm_app cannot create temporary tables', app, 'CREATE TEMP TABLE t (x int)', [], '42501');
  await app.query('ROLLBACK');

  // 12. Owner untouchable by another Full-access person
  await begin(app, tok.fay);
  await expectErr('Full (not owner) cannot pause the owner', app, `UPDATE crm.memberships SET status='paused', paused_at=now(), paused_reason='owner' WHERE user_id=$1`, [U.ANN], '42501');
  check('Full (not owner) cannot delete the owner sessions (0 rows)', (await app.query('DELETE FROM crm.sessions WHERE user_id=$1', [U.ANN])).rowCount === 0);
  await expectErr('Full (not owner) end_access(owner) refused', app, 'SELECT crm.end_access($1)', [U.ANN], '42501');
  const tp = 'v1.k1.TEMP2';
  await expectErr('Full (not owner) reset_two_step(owner) refused', app, 'SELECT crm.reset_two_step($1,$2,$3,$4)',
    [U.ANN, tp, minute(), mac(app, 'reset_two_step', `${U.ANN}|${sha(tp).toString('hex')}`)], '42501');
  await app.query('ROLLBACK');

  // 13. Settings need a fresh code (sign-in is never fresh)
  r = await begin(app, tok.ann2);
  check('a plain sign-in is not fresh', r.settings_fresh === false);
  await expectErr('settings change without a fresh code refused', app, `UPDATE crm.tenants SET name='Ocean Grill Ltd'`, [], '42501');
  await expectErr('team change (pause) without a fresh code refused', app, `UPDATE crm.memberships SET status='paused', paused_at=now(), paused_reason='x' WHERE user_id=$1`, [U.BEN], '42501');
  await expectErr('new logo file without a fresh code refused', app, `INSERT INTO crm.files (tenant_id,key,purpose,content_type,bytes,sha256,created_by) VALUES ($1::uuid,'t/'||$1::text||'/logo/x.png','logo','image/png',10,decode(repeat('ab',32),'hex'),$2)`, [A, U.ANN], '42501');
  await app.query(`SELECT crm.grant_step_up('settings', NULL, NULL, $1, $2)`, [minute(), mac(app, 'step_up', `${r.session_ref}|settings|-|-`)]);
  await app.query('COMMIT');
  r = await begin(app, tok.ann2);
  check('after the code, settings_fresh is true for 10 minutes', r.settings_fresh === true);
  check('settings change with a fresh code works', (await app.query(`UPDATE crm.tenants SET name='Ocean Grill Ltd' WHERE id=$1`, [A])).rowCount === 1);
  // downloads: single-use grant bound to route and filters
  const gid = (await one(app, 'SELECT crm.grant_step_up($1,$2,$3,$4,$5) AS g',
    ['download', '/api/downloads/customers.csv', g1, minute(), mac(app, 'step_up', `${r.session_ref}|download|/api/downloads/customers.csv|${g1.toString('hex')}`)])).g;
  check('download grant issued', !!gid);
  const use = `DELETE FROM crm.step_up_grants WHERE id=$1 AND route=$2 AND filter_hash=$3 AND expires_at>now() RETURNING id`;
  check('grant for other filters does not match', (await app.query(use, [gid, '/api/downloads/customers.csv', sha('other')])).rowCount === 0);
  check('grant used once', (await app.query(use, [gid, '/api/downloads/customers.csv', g1])).rowCount === 1);
  check('grant cannot be used twice', (await app.query(use, [gid, '/api/downloads/customers.csv', g1])).rowCount === 0);
  await app.query('ROLLBACK');
  await expectErrOutside('assertion made for another connection (pid) is refused', app, async () => {
    await app.query('BEGIN'); const x = await one(app, 'SELECT * FROM crm.begin_request($1)', [tok.ann2]);
    await app.query(`SELECT crm.grant_step_up('settings', NULL, NULL, $1, $2)`, [minute(), mac(app, 'step_up', `${x.session_ref}|settings|-|-`, minute(), app.pid + 1)]);
  });
  await expectErrOutside('assertion older than 2 minutes is refused', app, async () => {
    await app.query('BEGIN'); const x = await one(app, 'SELECT * FROM crm.begin_request($1)', [tok.ann2]);
    await app.query(`SELECT crm.grant_step_up('settings', NULL, NULL, $1, $2)`, [minute() - 5, mac(app, 'step_up', `${x.session_ref}|settings|-|-`, minute() - 5)]);
  });

  // 14. Restricted session (email not confirmed yet)
  r = await begin(app, tok.restricted);
  check('restricted session: status restricted, no permissions', r.status === 'restricted' && r.restriction === 'verify_email' && r.permissions.length === 0);
  const rs = {};
  for (const t of ['customers', 'products', 'teams', 'pipeline_stages', 'tenant_settings']) rs[t] = await n(app, `SELECT count(*) FROM crm.${t}`);
  rs.memberships = await n(app, 'SELECT count(*) FROM crm.memberships');
  rs.users = await n(app, 'SELECT count(*) FROM crm.users');
  rs.tenants = await n(app, 'SELECT count(*) FROM crm.tenants');
  check('restricted session sees only its own user, membership and business row', rs.customers + rs.products + rs.teams + rs.pipeline_stages + rs.tenant_settings === 0
    && rs.memberships === 1 && rs.users === 1 && rs.tenants === 1, rs);
  await app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome) VALUES ($1,'authn.email_code_sent','success')`, [A]);
  pass('restricted session may log authn.* events');
  await expectErr('restricted session may not log other events', app, `INSERT INTO crm_log.security_log (tenant_id,event,outcome) VALUES ($1,'record.opened','success')`, [A], '42501');
  const codeSql = `INSERT INTO crm.email_codes (tenant_id,user_id,purpose,session_ref,code_hmac,expires_at) VALUES ($1,$2,'verify_email',$3,$4,now()+interval '10 minutes')`;
  check('restricted session may store a code for its own session', (await app.query(codeSql, [A, U.CARA, r.session_ref, sha('123456')])).rowCount === 1);
  await expectErr('restricted session may not store a code for another session', app, codeSql, [A, U.CARA, 'ffffffffffffffff', sha('123456')], '42501');
  await expectErr('restricted session may not store a code for another person', app, codeSql, [A, U.ANN, r.session_ref, sha('123456')], '42501');
  await app.query(`INSERT INTO crm.email_outbox (tenant_id,to_user_id,kind,subject) VALUES ($1,$2,'email_code','Your code')`, [A, U.CARA]);
  pass('restricted session may queue its own code email');
  const fv = '{"email_verified_at":"now"}';
  await app.query('SELECT crm.set_credentials($1,$2,$3,$4)', [U.CARA, fv, minute(), mac(app, 'credentials', `${U.CARA}|${sha(fv).toString('hex')}`)]);
  pass('restricted (verify_email) session may confirm its own email');
  const fp = '{"password_enc":"v1.mine"}';
  await expectErr('restricted (verify_email) session may not change the password', app, 'SELECT crm.set_credentials($1,$2,$3,$4)',
    [U.CARA, fp, minute(), mac(app, 'credentials', `${U.CARA}|${sha(fp).toString('hex')}`)], '42501');
  await app.query('ROLLBACK');

  // 15. Sign-in lookup and preauth
  await app.query('BEGIN');
  const sl = await one(app, 'SELECT * FROM crm.signin_lookup($1,$2,$3)', ['ann@ocean.test', minute(), mac(app, 'signin', 'ann@ocean.test')]);
  check('signin_lookup returns the one person', sl && sl.user_id === U.ANN && sl.is_owner);
  check('preauth context sees no business rows', await n(app, 'SELECT count(*) FROM crm.customers') === 0 && await n(app, 'SELECT count(*) FROM crm.users') === 0);
  await app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome) VALUES ($1,'authn.signin_failed','failure')`, [A]);
  await app.query(`INSERT INTO crm.email_outbox (tenant_id,to_user_id,kind,subject) VALUES ($1,$2,'security_notice','Sign-in attempt')`, [A, U.ANN]);
  pass('preauth context may log authn.* and queue an email');
  check('preauth context cannot read the outbox', await n(app, 'SELECT count(*) FROM crm.email_outbox') === 0);
  await app.query('ROLLBACK');
  await app.query('BEGIN');
  await expectErr('signin_lookup without a valid statement is refused', app, 'SELECT * FROM crm.signin_lookup($1,$2,$3)', ['ann@ocean.test', minute(), crypto.randomBytes(32)], '42501');
  await app.query('ROLLBACK');

  // 16. Idle time signs out
  await su.query(`UPDATE crm.sessions SET last_activity_at = now() - interval '2 hours' WHERE token_hash = $1`, [sha(tok.cara)]);
  r = await begin(app, tok.cara);
  check('idle session: timed_out', r.status === 'timed_out', r);
  await app.query('COMMIT');
  check('idle session row is deleted (signed out, not locked)', await n(su, 'SELECT count(*) FROM crm.sessions WHERE token_hash=$1', [sha(tok.cara)]) === 0);

  // 17. Jobs
  await jobs.query('BEGIN');
  check('crm_jobs without a context sees nothing', await n(jobs, 'SELECT count(*) FROM crm.customers') === 0);
  await jobs.query('SELECT crm.begin_job($1,$2,$3,$4)', [B, 'reminders', minute(), mac(jobs, 'job', `${B}|reminders`)]);
  check('crm_jobs with business B sees only B', await n(jobs, 'SELECT count(*) FROM crm.customers') === 1
    && await n(jobs, 'SELECT count(*) FROM crm.customers WHERE tenant_id=$1', [A]) === 0);
  check('job reads the outbox of B only', await n(jobs, 'SELECT count(*) FROM crm.email_outbox') === 1);
  await jobs.query('ROLLBACK');

  // 18. Reset two-step by Full access: new temporary password, everything ends
  await begin(app, tok.ann);
  const tp2 = 'v1.k1.TEMPBEN';
  await app.query('SELECT crm.reset_two_step($1,$2,$3,$4)', [U.BEN, tp2, minute(), mac(app, 'reset_two_step', `${U.BEN}|${sha(tp2).toString('hex')}`)]);
  await app.query('COMMIT');
  const after = await one(su, `SELECT (SELECT count(*) FROM crm.sessions WHERE user_id=$1) s, (SELECT count(*) FROM crm.pending_signins WHERE user_id=$1) p,
    (SELECT count(*) FROM crm.trusted_devices WHERE user_id=$1) d, (SELECT must_change_password FROM crm.users WHERE id=$1) m,
    (SELECT password_enc FROM crm.users WHERE id=$1) pw`, [U.BEN]);
  check('reset two-step: new temporary password, sessions + pending + device cookie all gone',
    Number(after.s) === 0 && Number(after.p) === 0 && Number(after.d) === 0 && after.m === true && after.pw === tp2, after);

  // 19. Pausing ends everything (trigger), including pending sign-ins and device cookies
  await session(app, tok.max + 'x', U.MAX, { device: 'max-device' });
  await su.query(`INSERT INTO crm.pending_signins (token_hash,tenant_id,user_id,expires_at) VALUES ($1,$2,$3,now()+interval '5 minutes')`, [sha('max-pending'), A, U.MAX]);
  await begin(app, tok.ann);
  await app.query(`UPDATE crm.memberships SET status='paused', paused_at=now(), paused_reason='owner', paused_by=$2 WHERE user_id=$1`, [U.MAX, U.ANN]);
  await app.query('COMMIT');
  const paused = await one(su, `SELECT (SELECT count(*) FROM crm.sessions WHERE user_id=$1) s, (SELECT count(*) FROM crm.pending_signins WHERE user_id=$1) p,
    (SELECT count(*) FROM crm.trusted_devices WHERE user_id=$1) d`, [U.MAX]);
  check('pause: sessions, pending sign-ins and device cookies all gone', Number(paused.s) + Number(paused.p) + Number(paused.d) === 0, paused);
  r = await begin(app, tok.max); await app.query('ROLLBACK');
  check('paused person: begin_request finds no session', r.status === 'none', r);

  // 20. Password reset link ends every session
  await app.query('BEGIN');
  const resetTok = crypto.randomBytes(32).toString('base64url');
  const rp = await one(app, 'SELECT * FROM crm.request_password_reset($1,$2,$3,$4)', ['fay@ocean.test', sha(resetTok), minute(),
    mac(app, 'reset', `fay@ocean.test|${sha(resetTok).toString('hex')}`)]);
  await app.query('COMMIT');
  check('reset requested for Fay', rp && rp.user_id === U.FAY);
  await app.query('BEGIN');
  const rd = await one(app, 'SELECT * FROM crm.redeem_password_reset($1,$2)', [resetTok, 'v1.k1.NEWFAY']);
  await app.query('COMMIT');
  check('reset redeemed; Fay sessions ended', rd && rd.user_id === U.FAY && await n(su, 'SELECT count(*) FROM crm.sessions WHERE user_id=$1', [U.FAY]) === 0);
  await app.query('BEGIN');
  check('reset link works once', !(await one(app, 'SELECT * FROM crm.redeem_password_reset($1,$2)', [resetTok, 'v1.k1.AGAIN'])));
  await app.query('ROLLBACK');

  // 21. Deploy login (crm_migrator) cannot alter the log
  await mig.query('BEGIN');
  for (const [name, sql] of [['ALTER ... NO FORCE ROW LEVEL SECURITY', 'ALTER TABLE crm_log.security_log NO FORCE ROW LEVEL SECURITY'],
    ['ALTER ... DISABLE TRIGGER', 'ALTER TABLE crm_log.security_log DISABLE TRIGGER ALL'],
    ['UPDATE', `UPDATE crm_log.security_log SET event='authn.logout'`], ['DELETE', 'DELETE FROM crm_log.security_log'],
    ['TRUNCATE', 'TRUNCATE crm_log.security_log'], ['DROP', 'DROP TABLE crm_log.security_log'],
    ['move the head', 'UPDATE crm_log.security_log_head SET seq = 0'], ['SET ROLE crm_log_owner', 'SET ROLE crm_log_owner'],
    ['call seal', `SELECT crm_log.seal('{"k":"job","t":"${A}"}')`], ['read the keys', 'SELECT * FROM crm_log.keys'],
    ['replace a log function', `CREATE OR REPLACE FUNCTION crm_log.deny() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RETURN OLD; END$$`],
    ['SET ROLE crm_auth', 'SET ROLE crm_auth']]) {
    await expectErr(`crm_migrator cannot ${name} on the security log`, mig, sql, [], null);
  }
  await expectErr('crm_migrator cannot run the 13-month purge (only crm_maint may)', mig, 'SELECT crm_log.purge_expired()', [], '42501');
  await mig.query('ROLLBACK');

  // 22. Even a superuser rewrite (re-chained, head moved) is caught by the outside anchor
  await jobs.query('BEGIN');
  const heads = (await jobs.query('SELECT * FROM crm_log.heads_for_anchor()')).rows;
  const anchorA = heads.find((h) => h.tenant_id === A);
  await jobs.query('SELECT crm_log.record_anchor($1,$2,$3,$4)', [A, anchorA.seq, anchorA.hash, 'bucket://anchors/proof']);
  await jobs.query('COMMIT');
  check('anchor job reads heads (ids and hashes only) and records the anchor', heads.length === 2);
  await su.query('BEGIN');
  await su.query('ALTER TABLE crm_log.security_log DISABLE TRIGGER USER');
  await su.query(`UPDATE crm_log.security_log SET event='authn.logout' WHERE tenant_id=$1 AND event='record.opened'`, [A]);
  await su.query(`DO $$ DECLARE r crm_log.security_log; prev bytea := '\\x0000000000000000000000000000000000000000000000000000000000000000'; BEGIN
    FOR r IN SELECT * FROM crm_log.security_log WHERE tenant_id='${A}' ORDER BY seq LOOP
      r.prev_hash := prev; r.hash := sha256(prev || convert_to(crm_log.canonical(r), 'UTF8'));
      UPDATE crm_log.security_log SET prev_hash = r.prev_hash, hash = r.hash WHERE tenant_id = r.tenant_id AND seq = r.seq;
      prev := r.hash; END LOOP;
    UPDATE crm_log.security_log_head SET hash = prev WHERE tenant_id='${A}'; END $$`);
  await su.query('ALTER TABLE crm_log.security_log ENABLE TRIGGER USER');
  await su.query('COMMIT');
  await begin(app, tok.ann);
  const v1 = (await one(app, 'SELECT crm_log.verify() AS v')).v;
  const la = await one(app, 'SELECT * FROM crm_log.latest_anchor()');
  const v2 = (await one(app, 'SELECT crm_log.verify($1,$2) AS v', [la.seq, la.hash])).v;
  await app.query('ROLLBACK');
  check('superuser re-chain fools the chain alone (as the critic found)', v1.status === 'intact', v1);
  check('...but the outside anchor catches it: anchor_mismatch', v2.status === 'anchor_mismatch', v2);

  // 23. Retention runs through its own login; a tripwire reports switched-off protections (critic #4, #18)
  const maint = await connect('crm_maint');
  await maint.query('BEGIN');
  check('crm_maint may run the 13-month purge (nothing that young to delete)', Number((await one(maint, 'SELECT crm_log.purge_expired() AS n')).n) === 0);
  await expectErr('crm_maint cannot read the security log', maint, 'SELECT count(*) FROM crm_log.security_log', [], '42501');
  await expectErr('crm_maint cannot read business tables', maint, 'SELECT count(*) FROM crm.customers', [], '42501');
  await expectErr('crm_maint cannot load a statement key', maint, 'SELECT crm_log.set_assert_key($1)', [KEY], '42501');
  await expectErr('crm_maint cannot read the chain heads', maint, 'SELECT * FROM crm_log.heads_for_anchor()', [], '42501');
  await maint.query('ROLLBACK');
  await app.query('BEGIN');
  await expectErr('crm_app cannot run the tripwire', app, 'SELECT * FROM crm_log.integrity_check()', [], '42501');
  await app.query('ROLLBACK');
  check('tripwire (crm_jobs) finds nothing on the loaded schema', (await jobs.query('SELECT * FROM crm_log.integrity_check()')).rows.length === 0);
  await su.query('ALTER TABLE crm_log.security_log DISABLE TRIGGER security_log_no_update');
  await su.query('ALTER TABLE crm.customers NO FORCE ROW LEVEL SECURITY');
  await su.query('GRANT crm_log_owner TO crm_migrator');
  const trip = (await jobs.query('SELECT problem FROM crm_log.integrity_check()')).rows.map((x) => x.problem);
  await su.query('ALTER TABLE crm_log.security_log ENABLE TRIGGER security_log_no_update');
  await su.query('ALTER TABLE crm.customers FORCE ROW LEVEL SECURITY');
  await su.query('REVOKE crm_log_owner FROM crm_migrator');
  check('tripwire reports a disabled log trigger, RLS not forced, and a login that can act as crm_log_owner',
    trip.includes('trigger_off: security_log_no_update') && trip.includes('rls_off: crm.customers')
    && trip.includes('member: crm_migrator in crm_log_owner'), trip);
  check('tripwire is clean again after the repair', (await jobs.query('SELECT * FROM crm_log.integrity_check()')).rows.length === 0);
  await su.query('CREATE ROLE crm_probe LOGIN');
  try { const pr = await connect('crm_probe'); await pr.end(); fail('a login that is not a CRM role cannot connect', 'connected'); }
  catch (e) { check('a login that is not a CRM role cannot connect (CONNECT revoked from PUBLIC)', e.code === '42501', { code: e.code, msg: e.message }); }
  await su.query('DROP ROLE crm_probe');

  // 24. The chain covers the whole address, prefix included (critic #18)
  await begin(app, tok.bob);
  await app.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome,ip) VALUES ($1,'authn.signin_success','success','10.1.2.3')`, [B]);
  await app.query('COMMIT');
  const setIp = async (from, to) => {
    await su.query('BEGIN');
    await su.query('ALTER TABLE crm_log.security_log DISABLE TRIGGER USER');
    await su.query('UPDATE crm_log.security_log SET ip = $3::inet WHERE tenant_id = $1 AND ip = $2::inet', [B, from, to]);
    await su.query('ALTER TABLE crm_log.security_log ENABLE TRIGGER USER');
    await su.query('COMMIT');
  };
  await setIp('10.1.2.3/32', '10.1.2.3/8');
  await begin(app, tok.bob);
  const vb = (await one(app, 'SELECT crm_log.verify() AS v')).v;
  await app.query('ROLLBACK');
  check('changing only the address prefix (/32 to /8) breaks the chain', vb.status === 'broken', vb);
  await setIp('10.1.2.3/8', '10.1.2.3/32');
  await begin(app, tok.bob);
  const vb2 = (await one(app, 'SELECT crm_log.verify() AS v')).v;
  await app.query('ROLLBACK');
  check('...and putting it back makes it intact again', vb2.status === 'intact', vb2);

  // 25. 100 wrong codes in a row lock the authenticator; the password alone never signs in (critic #3)
  await setup(`UPDATE crm.users SET totp_secret_enc = 'v1.k1.TOTP', totp_enabled_at = now() - interval '1 day',
    totp_consecutive_failures = 99 WHERE id = ANY($1)`, [[U.ANN, U.OLGA]]);
  const pend = {}, lockOut = {};
  for (const k of ['ANN', 'OLGA']) {
    pend[k] = crypto.randomBytes(32).toString('base64url');
    const ph = sha(pend[k]).toString('hex');
    await app.query('BEGIN');
    await app.query('SELECT crm.create_pending($1,$2,$3,$4,$5)', [sha(pend[k]), U[k], '127.0.0.1', minute(), mac(app, 'pending', `${ph}|${U[k]}`)]);
    lockOut[k] = await one(app, 'SELECT * FROM crm.note_code_failure($1,$2,$3)', [pend[k], minute(), mac(app, 'code_failure', ph)]);
    await app.query('COMMIT');
  }
  const lk = await one(su, `SELECT (SELECT two_step_locked_until = 'infinity' FROM crm.users WHERE id=$1) ann_locked,
      (SELECT totp_enabled_at IS NOT NULL FROM crm.users WHERE id=$1) ann_totp,
      (SELECT status FROM crm.memberships WHERE user_id=$1) ann_status,
      (SELECT two_step_locked_until = 'infinity' FROM crm.users WHERE id=$2) olga_locked,
      (SELECT status FROM crm.memberships WHERE user_id=$2) olga_status,
      (SELECT count(*) FROM crm.security_alerts WHERE kind = 'two_step_locked') alerts`, [U.ANN, U.OLGA]);
  check('owner: the 100th wrong code locks the authenticator with no end date; two-step stays on, she stays active',
    lockOut.ANN.outcome === 'locked' && lk.ann_locked && lk.ann_totp && lk.ann_status === 'active', { lockOut, lk });
  check('anyone else: the 100th wrong code locks the authenticator and pauses them',
    lockOut.OLGA.outcome === 'paused' && lk.olga_locked && lk.olga_status === 'paused', { lockOut, lk });
  check('Full access is alerted for both', Number(lk.alerts) === 2, lk);
  const annTok = crypto.randomBytes(32).toString('base64url');
  const CTS = 'SELECT crm.complete_two_step($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) AS r';
  const ctsArgs = (pt, st, step, set, slot) => {
    const pl = `${sha(pt).toString('hex')}|${sha(st).toString('hex')}|${step ?? '-'}|${set ?? '-'}|${slot ?? '-'}|-`;
    return [pt, sha(st), step ?? null, set ?? null, slot ?? null, null, null, '127.0.0.1', 'proof', minute(), mac(app, 'two_step', pl)];
  };
  await app.query('BEGIN');
  await expectErr('locked: a correct authenticator code is refused', app, CTS, ctsArgs(pend.ANN, annTok, minute() * 2), '42501');
  await app.query('ROLLBACK');
  await app.query('BEGIN');
  await one(app, 'SELECT * FROM crm.signin_lookup($1,$2,$3)', ['ann@ocean.test', minute(), mac(app, 'signin', 'ann@ocean.test')]);
  await expectErr('two-step person: a full session from the password alone is refused (create_session)', app, SESSION_SQL,
    sessionArgs(app, crypto.randomBytes(32).toString('base64url'), U.ANN, { twoStep: true }), '42501');
  await expectErr('two-step person: a "set up two-step" session from the password alone is refused too', app, SESSION_SQL,
    sessionArgs(app, crypto.randomBytes(32).toString('base64url'), U.ANN, { restriction: 'setup_two_step' }), '42501');
  await app.query('ROLLBACK');
  const annHalf = crypto.randomBytes(32).toString('base64url');
  await setup(`INSERT INTO crm.sessions (token_hash,tenant_id,user_id,two_step_ok,absolute_expires_at)
    VALUES ($1,$2,$3,false,now()+interval '12 hours')`, [sha(annHalf), A, U.ANN]);
  await begin(app, annHalf);
  await expectErr('two-step person: a session that never passed the code cannot make a new full one', app, SESSION_SQL,
    sessionArgs(app, crypto.randomBytes(32).toString('base64url'), U.ANN, { twoStep: true }), '42501');
  await app.query('ROLLBACK');
  await setup('DELETE FROM crm.sessions WHERE token_hash = $1', [sha(annHalf)]);
  const setId = crypto.randomUUID();
  await su.query(`INSERT INTO crm.recovery_codes (tenant_id,user_id,set_id,slot,params,salt,code_hash) VALUES ($1,$2,$3,1,'ln=17,r=8,p=1',$4,$5)`,
    [A, U.ANN, setId, crypto.randomBytes(16), sha('recovery-1')]);
  await app.query('BEGIN');
  const rref = (await one(app, CTS, ctsArgs(pend.ANN, annTok, null, setId, 1))).r;
  await app.query('COMMIT');
  const opened = await one(su, 'SELECT two_step_locked_until IS NULL AS open FROM crm.users WHERE id=$1', [U.ANN]);
  check('a recovery code still signs the owner in and opens the lock', !!rref && opened.open, { rref, opened });
  r = await begin(app, annTok);
  await session(app, crypto.randomBytes(32).toString('base64url'), U.ANN, { twoStep: true });
  await app.query('COMMIT');
  check('from a session that passed two-step, the session may be replaced (rotation)', r.status === 'ok', r);
  await setup(`UPDATE crm.users SET totp_secret_enc = NULL, totp_enabled_at = NULL, two_step_locked_until = NULL,
    totp_consecutive_failures = 0 WHERE id = ANY($1)`, [[U.ANN, U.OLGA]]);

  // 26. A temporary password never gives a full session (critic #3: reset two-step hands one over in person)
  const benTok = crypto.randomBytes(32).toString('base64url');
  await session(app, benTok, U.BEN, {});
  r = await begin(app, benTok);
  check('temporary password: even a full session is held to "change password"', r.status === 'restricted' && r.restriction === 'change_password', r);
  check('...and sees no business data', await n(app, 'SELECT count(*) FROM crm.customers') === 0);
  const fb = '{"password_enc":"v1.k1.BENOWN","must_change_password":false,"temp_password_expires_at":null}';
  await app.query('SELECT crm.set_credentials($1,$2,$3,$4)', [U.BEN, fb, minute(), mac(app, 'credentials', `${U.BEN}|${sha(fb).toString('hex')}`)]);
  await app.query('COMMIT');
  r = await begin(app, benTok); await app.query('ROLLBACK');
  check('after he chooses his own password the session is full', r.status === 'ok', r);

  // 27. Sign out everywhere also ends other device cookies and unused email and reset links (critic #5)
  const bobKeep = crypto.randomBytes(32).toString('base64url');
  await session(app, bobKeep, U.BOB, { device: 'bob-phone' });
  await session(app, crypto.randomBytes(32).toString('base64url'), U.BOB, { device: 'bob-laptop' });
  await su.query(`INSERT INTO crm.email_tokens (token_hash,tenant_id,user_id,purpose,new_email_norm,expires_at)
    VALUES ($1,$2,$3,'change_email','bob2@bay.test',now()+interval '30 minutes')`, [sha('bob-email'), B, U.BOB]);
  await su.query(`INSERT INTO crm.password_reset_tokens (token_hash,tenant_id,user_id,expires_at) VALUES ($1,$2,$3,now()+interval '30 minutes')`,
    [sha('bob-reset'), B, U.BOB]);
  r = await begin(app, bobKeep);
  await app.query('SELECT crm.end_access($1,$2)', [U.BOB, r.session_ref]);
  await app.query('COMMIT');
  const so = await one(su, `SELECT (SELECT count(*) FROM crm.sessions WHERE user_id=$1) s,
      (SELECT count(*) FROM crm.trusted_devices WHERE user_id=$1) d,
      (SELECT count(*) FROM crm.trusted_devices t JOIN crm.sessions x ON x.device_id = t.id WHERE t.user_id=$1) kept,
      (SELECT count(*) FROM crm.email_tokens WHERE user_id=$1) e,
      (SELECT count(*) FROM crm.password_reset_tokens WHERE user_id=$1) pr`, [U.BOB]);
  check('sign out everywhere: other sessions, other device cookies, email-change and reset links gone; this session and its device stay',
    Number(so.s) === 1 && Number(so.d) === 1 && Number(so.kept) === 1 && Number(so.e) === 0 && Number(so.pr) === 0, so);

  // 28. One QuickBooks document per deal, from the won deal or from the sale recorded with it (critic #11)
  await begin(app, tok.ann);
  await app.query('UPDATE crm.sales SET deal_id = $1 WHERE id = $2', [D.BEN, S.BEN]);
  const OB = `INSERT INTO crm.qbo_outbox (tenant_id,kind,crm_type,crm_id,status,request_id,deal_id)
              VALUES ($1,$2,$3,$4,'queued',$5,$6) RETURNING id, deal_id`;
  const est = await one(app, OB, [A, 'estimate_create', 'deal', D.BEN, 'r-est', null]);
  const inv = await one(app, OB, [A, 'invoice_create', 'deal', D.BEN, 'r-inv', null]);
  check('a won deal queues its estimate and invoice; the database sets deal_id', est.deal_id === D.BEN && inv.deal_id === D.BEN, { est, inv });
  await expectErr('the sale recorded with that deal cannot queue a second invoice', app, OB, [A, 'invoice_create', 'sale', S.BEN, 'r-sale', null], '23505');
  await expectErr('nor can the deal queue a second estimate', app, OB, [A, 'estimate_create', 'deal', D.BEN, 'r-est2', null], '23505');
  const cu = await one(app, OB, [A, 'customer_upsert', 'customer', C.BEN, 'r-cust', D.CARA]);
  check('a deal_id supplied by the app is ignored', cu.deal_id === null, cu);
  await app.query(`UPDATE crm.qbo_outbox SET status = 'cancelled' WHERE id = $1`, [inv.id]);
  const inv2 = await one(app, OB, [A, 'invoice_create', 'sale', S.BEN, 'r-sale2', null]);
  check('after the deal invoice is cancelled, the sale invoice becomes the one invoice for the deal', inv2.deal_id === D.BEN, inv2);
  await app.query('ROLLBACK');

  // 29. Catalogue counts
  const cat = await one(su, `SELECT (SELECT count(*) FROM pg_tables WHERE schemaname IN ('crm','crm_log')) t,
    (SELECT count(*) FROM pg_policies WHERE schemaname IN ('crm','crm_log')) p`);
  console.log('INFO tables', cat.t, 'policies', cat.p);

  // 30. Phase 1's migration: cut from this schema by its markers, it loads alone, matches, and phase 2 completes it
  //     (PHASE-1-BRIEF.md §3, §4; the verifier's finding on the brief). The files scope policy is the one phase-1 object
  //     that differs: 0001 makes the unattached-files form, which names no later table; the later statements replace it.
  const DB1 = 'crm_cut_0001', DBF = 'crm_cut_full';
  const schemaText = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  const cut = cutMigrations(schemaText);
  console.log('INFO statements', cut.total, '0001', cut.p1Count, 'later', cut.laterCount);
  for (const db of [DB1, DBF]) {
    await su.query(`DROP DATABASE IF EXISTS ${db} WITH (FORCE)`);
    await su.query(`CREATE DATABASE ${db}`);
  }
  const loadAll = async (db, sql) => {                       // one transaction per file, as db/migrate.js runs it
    const c = await connect('postgres', db);
    try { await c.query('BEGIN'); await c.query(sql); await c.query('COMMIT'); return null; }
    catch (e) { await c.query('ROLLBACK').catch(() => {}); return { code: e.code, msg: e.message }; }
    finally { await c.end(); }
  };
  const fullErr = await loadAll(DBF, schemaText.replace(/^\\[^\n]*$/gm, (m) => `-- ${m}`));
  const p1Err = await loadAll(DB1, cut.p1);
  check('0001 (the phase-1 statements cut from schema.sql) loads alone on an empty database, in one transaction',
    !p1Err && !fullErr, { p1Err, fullErr });
  if (!p1Err && !fullErr) {
    const c1 = await connect('postgres', DB1), cf = await connect('postgres', DBF);
    const tabs = await one(c1, `SELECT count(*) FILTER (WHERE n.nspname = 'crm') AS crm, count(*) FILTER (WHERE n.nspname = 'crm_log') AS log
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname IN ('crm', 'crm_log') AND c.relkind = 'r'`);
    check('0001 makes the 37 phase-1 tables (33 in crm, 4 in crm_log) and no later table',
      Number(tabs.crm) === 33 && Number(tabs.log) === 4 && await n(c1, `SELECT count(*) FROM pg_class WHERE oid = to_regclass('crm.customers')`) === 0, tabs);
    const laterTables = (await cf.query(`SELECT c.relname FROM pg_class c WHERE c.relnamespace = 'crm'::regnamespace AND c.relkind = 'r'
      ORDER BY 1`)).rows.map((x) => x.relname);
    const have = new Set((await c1.query(`SELECT relname FROM pg_class WHERE relnamespace = 'crm'::regnamespace AND relkind = 'r'`)).rows.map((x) => x.relname));
    const missing = laterTables.filter((t) => !have.has(t));
    const named = (await c1.query(`SELECT p.oid::regprocedure::text AS f, (regexp_matches(p.prosrc, 'crm\\.(' || $1 || ')\\M', 'g'))[1] AS t
      FROM pg_proc p WHERE p.pronamespace IN ('crm'::regnamespace, 'crm_log'::regnamespace)`, [missing.join('|')])).rows;
    check('no function body in 0001 names a table that arrives later (a PL/pgSQL body is not checked when created)', named.length === 0, named);
    const cat1 = await catalogue(c1), catF = await catalogue(cf);
    const d1 = catalogueDiff(cat1, catF, true);
    console.log('INFO 0001 objects', cat1.size, 'whole file', catF.size);
    // What later phases add to phase-1 tables (PHASE-2-BRIEF.md §4.1): files.scope's whole rule, the attachment columns
    // and checks on files (D24), the clean-up's policies and grants on the sign-in tables (D25). Nothing else may differ.
    const P2_ON_P1 = ['differs: policy crm.files.scope', 'differs: constraint crm.files.files_purpose_check',
      'differs: constraint crm.files.files_content_type_check', 'differs: table crm.pending_signins',
      'differs: table crm.password_reset_tokens', 'differs: table crm.email_tokens',
      ...['column crm.files.display_name', 'column crm.files.deleted_at', 'column crm.files.deleted_by',
        'constraint crm.files.files_display_name_check', 'constraint crm.files.files_document_is_pdf',
        'constraint crm.files.files_document_attached', 'constraint crm.files.files_attached_kinds',
        'index crm.files_deleted_idx', 'trigger crm.files.files_count_bytes', 'trigger crm.files.a_guard_delete',
        'policy crm.files.perm_delete', 'policy crm.email_codes.job_cleanup_read', 'policy crm.step_up_grants.job_cleanup_read',
        'policy crm.pending_signins.job_cleanup', 'policy crm.password_reset_tokens.job_cleanup',
        'policy crm.email_tokens.job_cleanup'].map((k) => `missing from the migration: ${k}`)].sort();
    check('0001 makes exactly the phase-1 objects of schema.sql; the only differences are what phase 2 adds to phase-1 tables',
      JSON.stringify([...d1].sort()) === JSON.stringify(P2_ON_P1), { unexpected: d1.filter((x) => !P2_ON_P1.includes(x)),
        absent: P2_ON_P1.filter((x) => !d1.includes(x)) });
    const fs1 = cat1.get('policy crm.files.scope');
    check('0001 files.scope is the phase-1 form: unattached files only, no later table named',
      !!fs1 && /attached_id IS NULL/.test(fs1.value) && !/customers|leads|deals|sales|activities/.test(fs1.value), fs1 && fs1.value);
    await Promise.all([c1.end(), cf.end()]);

    // Phase-1 sign-up through the real entry points works on 0001 alone, and a file cannot point at a record yet.
    const T = '33333333-3333-3333-3333-333333333333', TU = 'c3000000-0000-0000-0000-000000000001';
    const ttok = crypto.randomBytes(32).toString('base64url');
    const migC = await connect('crm_migrator', DB1);
    await migC.query('SELECT crm_log.set_assert_key($1)', [KEY]);
    const appC = await connect('crm_app', DB1);
    try {
      await appC.query('BEGIN');
      await appC.query('SELECT crm.begin_signup($1,$2,$3)', [T, minute(), mac(appC, 'signup', T)]);
      await appC.query(`INSERT INTO crm.tenants (id,name,slug,signin_link,country,currency,time_zone,accent_color)
                        VALUES ($1,'Cut Cafe','cut-cafe','cut-cafe-m4kq8xrt2w','JM','JMD','America/Jamaica','#334155')`, [T]);
      await appC.query(`INSERT INTO crm.users (tenant_id,id,email_norm,email,password_enc) VALUES ($1,$2,'cut@cafe.test','cut@cafe.test','v1.k1.SEALED')`, [T, TU]);
      await appC.query(`INSERT INTO crm.memberships (tenant_id,user_id,full_name,access_level,is_owner) VALUES ($1,$2,'Owner','full',true)`, [T, TU]);
      await appC.query('UPDATE crm.tenants SET owner_user_id = $2 WHERE id = $1', [T, TU]);
      await appC.query('INSERT INTO crm.tenant_settings (tenant_id) VALUES ($1)', [T]);
      await appC.query('INSERT INTO crm.tenant_plans (tenant_id) VALUES ($1)', [T]);
      await appC.query(`INSERT INTO crm_log.security_log (tenant_id,event,outcome) VALUES ($1,'signup.business_created','success')`, [T]);
      await appC.query(`INSERT INTO crm.files (tenant_id,key,purpose,content_type,bytes,sha256,created_by) VALUES ($1,$2,'logo','image/png',10,$3,$4)`,
        [T, `t/${T}/logo/cut.png`, sha('cut-logo'), TU]);
      await session(appC, ttok, TU, { fresh: true });
      await appC.query('COMMIT');
      const rc = await begin(appC, ttok);
      check('0001 alone: sign-up through begin_signup and create_session works; the owner sees the logo',
        rc.status === 'ok' && rc.is_owner && await n(appC, `SELECT count(*) FROM crm.files WHERE purpose = 'logo'`) === 1, rc);
      await expectErr('0001 alone: a file pointing at a record is refused (no record can be in scope before phase 2)', appC,
        `INSERT INTO crm.files (tenant_id,key,purpose,content_type,bytes,sha256,created_by,attached_type,attached_id)
         VALUES ($1,$2,'photo','image/jpeg',10,$3,$4,'customer',$5)`, [T, `t/${T}/photo/p.jpg`, sha('cut-photo'), TU, crypto.randomUUID()], '42501');
      await appC.query('ROLLBACK');
    } catch (e) { fail('0001 alone: phase-1 sign-up', { code: e.code, msg: e.message }); await appC.query('ROLLBACK').catch(() => {}); }
    await Promise.all([migC.end(), appC.end()]);

    // Phase 2's migration (0002, PHASE-2-BRIEF.md §4.1) on top of 0001 with its data: exactly the phase-2 tables, and
    // every object of the whole file on a table or function that now exists, files.scope's whole rule included.
    const phases = cutPhases(schemaText);
    check('the per-phase cut gives the same 0001 as the phase-1 cut', phases[1] === cut.p1);
    console.log('INFO 0002 statements', splitStatements(phases[2]).length);
    const p2Err = await loadAll(DB1, phases[2]);
    let p2Tables = [], d3 = ['not loaded'], readerGrants = -1;
    // Phase 6 grants the assistant reader SELECT on phase-2 tables and columns; those grants are left out here and
    // checked to be absent after 0002.
    const dropReader = (m) => new Map([...m].map(([k, r]) => [k, { ...r, value: String(r.value).split('|')
      .map((f) => f.split(',').filter((e) => !e.startsWith('crm_ai_reader:')).join(',')).join('|').replace(/\|+$/, '') }]));
    if (!p2Err) {
      const c2 = await connect('postgres', DB1), cf2 = await connect('postgres', DBF);
      p2Tables = (await c2.query(`SELECT relname FROM pg_class WHERE relnamespace = 'crm'::regnamespace AND relkind = 'r'
        AND relname <> ALL ($1) ORDER BY 1`, [[...have]])).rows.map((x) => x.relname);
      const cat2 = await catalogue(c2);
      const newTables = new Set(p2Tables.map((t) => `crm.${t}`));
      readerGrants = [...cat2.values()].filter((x) => newTables.has(x.parent) && /(^|[|,])crm_ai_reader:/.test(String(x.value))).length;
      d3 = catalogueDiff(dropReader(cat2), dropReader(await catalogue(cf2)), true);
      await Promise.all([c2.end(), cf2.end()]);
    }
    const P2_TABLES = ['activities', 'contacts', 'customer_products', 'customer_tags', 'customer_types', 'customers', 'deal_lines',
      'deal_stage_history', 'deals', 'extra_field_values', 'extra_fields', 'imports', 'lead_sources', 'leads', 'outcome_reasons',
      'pipeline_stages', 'pipelines', 'products', 'sale_lines', 'sales', 'tags', 'tasks', 'tenant_industry', 'tenant_storage'];
    check('0002 loads on top of 0001 (with its data) and makes exactly the 24 phase-2 tables (no retention, QuickBooks or assistant table)',
      !p2Err && JSON.stringify(p2Tables) === JSON.stringify(P2_TABLES), p2Err || p2Tables);
    check('after 0002 every object of schema.sql on an existing table or function is there and the same (files.scope whole rule included)',
      !p2Err && d3.length === 0, p2Err || d3);
    check('0002 gives the assistant reader nothing on business records (that is phase 6)', readerGrants === 0, readerGrants);
    // Phases 3-6 on top, one transaction each, then the whole catalogue must equal the file's.
    let laterErr = null;
    for (const n of [3, 4, 5, 6]) { laterErr = laterErr || await loadAll(DB1, phases[n]); if (laterErr) laterErr.phase = n; }
    let d2 = ['not loaded'];
    if (!laterErr) {
      const c2 = await connect('postgres', DB1), cf2 = await connect('postgres', DBF);
      d2 = catalogueDiff(await catalogue(c2), await catalogue(cf2), false);
      await Promise.all([c2.end(), cf2.end()]);
    }
    check('0003-0006 load on top of 0002 in turn and the whole catalogue then equals schema.sql',
      !laterErr && d2.length === 0, laterErr || d2);
    // The old two-way cut (0001 + everything later in one file) still gives the same database.
    const DB2 = 'crm_cut_later';
    await su.query(`DROP DATABASE IF EXISTS ${DB2} WITH (FORCE)`); await su.query(`CREATE DATABASE ${DB2}`);
    const e1 = await loadAll(DB2, cut.p1), e2 = e1 || await loadAll(DB2, cut.later);
    let d4 = ['not loaded'];
    if (!e2) {
      const c2 = await connect('postgres', DB2), cf2 = await connect('postgres', DBF);
      d4 = catalogueDiff(await catalogue(c2), await catalogue(cf2), false);
      await Promise.all([c2.end(), cf2.end()]);
    }
    await su.query(`DROP DATABASE IF EXISTS ${DB2} WITH (FORCE)`);
    check('0001 then all later statements in one file also equals schema.sql', !e2 && d4.length === 0, e2 || d4);
  }
  for (const db of [DB1, DBF]) await su.query(`DROP DATABASE IF EXISTS ${db} WITH (FORCE)`);

  // 31. Phase 2 (PHASE-2-BRIEF.md §4, §9.3): industry, extra fields, attachments, the storage quota, repeats.
  //     New sessions: earlier sections reset Ben's two-step (temporary password) and ended other sessions.
  await setup('UPDATE crm.users SET must_change_password = false WHERE id = $1', [U.BEN]);
  for (const k of ['p2owner', 'p2plain', 'p2rep']) tok[k] = crypto.randomBytes(32).toString('base64url');
  await session(app, tok.p2owner, U.ANN, { fresh: true });
  await session(app, tok.p2plain, U.ANN, {});
  await session(app, tok.p2rep, U.BEN, {});
  const FILE = `INSERT INTO crm.files (tenant_id,key,purpose,content_type,bytes,sha256,created_by,attached_type,attached_id)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`;
  const fkey = (t, p, x) => `t/${t}/${p}/${x}`;
  r = await begin(app, tok.p2owner);
  check('phase-2 sessions: owner (fresh code) and rep are signed in', r.status === 'ok' && r.settings_fresh, r);
  await expectErr('owner cannot write an extra field value into business B (B\'s field is not found: refused before the row policy)', app,
    `INSERT INTO crm.extra_field_values (tenant_id,field_id,customer_id,value_date) VALUES ($1,$2,$3,current_date)`, [B, F.B1, C.BOB], '23514');
  await expectErr('an extra field value cannot sit on a business-B customer', app,
    `INSERT INTO crm.extra_field_values (tenant_id,field_id,customer_id,value_date) VALUES ($1,$2,$3,current_date)`, [A, F.A1, C.BOB], '42501');
  await expectErr('an extra field value cannot use a business-B field (the field is not found)', app,
    `INSERT INTO crm.extra_field_values (tenant_id,field_id,customer_id,value_date) VALUES ($1,$2,$3,current_date)`, [A, F.B1, C.NONE], '23514');
  await expectErr('a value must sit in the column for its field kind (text on a date field)', app,
    `INSERT INTO crm.extra_field_values (tenant_id,field_id,customer_id,value_text) VALUES ($1,$2,$3,'May')`, [A, F.A1, C.NONE], '23514');
  await expectErr('a file cannot be attached to a business-B customer', app, FILE,
    [A, fkey(A, 'document', 'x.pdf'), 'document', 'application/pdf', 10, sha('x'), U.ANN, 'customer', C.BOB], '42501');
  await expectErr('a file key outside the business\'s own prefix is refused', app, FILE,
    [A, fkey(B, 'document', 'y.pdf'), 'document', 'application/pdf', 10, sha('y'), U.ANN, 'customer', C.BEN], '23514');
  await expectErr('a PDF is always purpose document (not a photo)', app, FILE,
    [A, fkey(A, 'photo', 'p.pdf'), 'photo', 'application/pdf', 10, sha('p'), U.ANN, 'customer', C.BEN], '23514');
  await expectErr('a document is always a PDF', app, FILE,
    [A, fkey(A, 'document', 'd.jpg'), 'document', 'image/jpeg', 10, sha('d'), U.ANN, 'customer', C.BEN], '23514');
  await expectErr('a document is always attached to a record', app, FILE,
    [A, fkey(A, 'document', 'u.pdf'), 'document', 'application/pdf', 10, sha('u'), U.ANN, null, null], '23514');
  await expectErr('a logo cannot be attached to a record', app, FILE,
    [A, fkey(A, 'logo', 'l.png'), 'logo', 'image/png', 10, sha('l'), U.ANN, 'customer', C.BEN], '23514');
  check('the files trigger keeps the bytes stored per business (A: 30, B: 20)',
    await n(su, 'SELECT used_bytes FROM crm.tenant_storage WHERE tenant_id = $1', [A]) === 30
    && await n(su, 'SELECT used_bytes FROM crm.tenant_storage WHERE tenant_id = $1', [B]) === 20);
  await app.query('ROLLBACK');
  await setup('UPDATE crm.tenant_storage SET quota_bytes = used_bytes + 5 WHERE tenant_id = $1', [A]);
  await begin(app, tok.p2owner);
  await expectErr('an upload that would pass the business\'s quota is refused (storage_full)', app, FILE,
    [A, fkey(A, 'photo', 'q1.jpg'), 'photo', 'image/jpeg', 10, sha('q1'), U.ANN, 'customer', C.BEN], '54000');
  await app.query('ROLLBACK');
  await begin(app, tok.p2owner);
  const small = await one(app, FILE, [A, fkey(A, 'photo', 'q2.jpg'), 'photo', 'image/jpeg', 5, sha('q2'), U.ANN, 'customer', C.BEN]);
  const used1 = await n(app, 'SELECT used_bytes FROM crm.tenant_storage');
  await app.query('DELETE FROM crm.files WHERE id = $1', [small.id]);
  check('an upload up to the quota is kept; removing a file gives its bytes back', used1 === 35 && await n(app, 'SELECT used_bytes FROM crm.tenant_storage') === 30);
  check('nobody writes the storage row directly, not even the owner (0 rows)',
    (await app.query('UPDATE crm.tenant_storage SET quota_bytes = 10000000000')).rowCount === 0);
  await app.query('ROLLBACK');
  await setup('UPDATE crm.tenant_storage SET quota_bytes = 2147483648 WHERE tenant_id = $1', [A]);

  await begin(app, tok.p2plain);                                  // Ann signed in, no fresh code
  await expectErr('changing the industry needs a fresh code, even for the owner', app,
    `UPDATE crm.tenant_industry SET industry_key = 'bakeries-cake-makers'`, [], '42501');
  await app.query('ROLLBACK');
  await begin(app, tok.p2owner);
  check('the owner with a fresh code changes the industry', (await app.query(`UPDATE crm.tenant_industry SET industry_key = 'bakeries-cake-makers',
    customer_word_one = 'customer', customer_word_many = 'customers', deal_word_one = 'order', deal_word_many = 'orders'`)).rowCount === 1);
  await expectErr('industry words cannot carry markup or control characters', app,
    `UPDATE crm.tenant_industry SET deal_word_one = '<b>order'`, [], '23514');
  check('the owner sets the Won and Lost labels of the industry', (await app.query(`UPDATE crm.tenant_industry SET won_label = 'Collected',
    lost_label = 'Cancelled'`)).rowCount === 1);
  await expectErr('Won and Lost labels cannot carry control characters', app,
    `UPDATE crm.tenant_industry SET won_label = E'Paid\\n'`, [], '23514');
  await app.query('ROLLBACK');

  r = await begin(app, tok.p2rep);
  check('rep cannot change the industry (0 rows)', (await app.query(`UPDATE crm.tenant_industry SET industry_key = 'retail-shops'`)).rowCount === 0);
  check('rep cannot turn an extra field off (0 rows)', (await app.query('UPDATE crm.extra_fields SET enabled = false')).rowCount === 0);
  await expectErr('rep cannot add an extra field', app,
    `INSERT INTO crm.extra_fields (tenant_id,field_key,kind,label,catalogue_version) VALUES ($1,'secret:text','text','Secret',1)`, [A], '42501');
  check('rep fills in an extra field on his own customer',
    (await app.query(`INSERT INTO crm.extra_field_values (tenant_id,field_id,customer_id,value_text) VALUES ($1,$2,$3,'By the window')`,
      [A, F.A2, C.BEN])).rowCount === 1);
  await expectErr('rep cannot fill in an extra field on another rep\'s customer', app,
    `INSERT INTO crm.extra_field_values (tenant_id,field_id,customer_id,value_text) VALUES ($1,$2,$3,'x')`, [A, F.A2, C.CARA], '42501');
  check('rep cannot change another rep\'s customer\'s extra field values (0 rows)',
    (await app.query(`UPDATE crm.extra_field_values SET value_date = '2000-01-01' WHERE customer_id = $1`, [C.CARA])).rowCount === 0);
  await expectErr('rep cannot attach a PDF to another rep\'s customer', app, FILE,
    [A, fkey(A, 'document', 'b1.pdf'), 'document', 'application/pdf', 10, sha('b1'), U.BEN, 'customer', C.CARA], '42501');
  const benDoc = await one(app, FILE, [A, fkey(A, 'document', 'b2.pdf'), 'document', 'application/pdf', 10, sha('b2'), U.BEN, 'deal', D.BEN]);
  check('rep attaches a PDF to his own deal and sees only that one', !!benDoc && await n(app, `SELECT count(*) FROM crm.files WHERE purpose = 'document'`) === 1);
  await expectErr('rep cannot send an attachment to Recently deleted (records.delete)', app,
    'UPDATE crm.files SET deleted_at = now(), deleted_by = $2 WHERE id = $1', [benDoc.id, U.BEN], '42501');
  check('rep cannot finally remove an attachment (0 rows)', (await app.query('DELETE FROM crm.files WHERE id = $1', [benDoc.id])).rowCount === 0);
  check('rep cannot raise the storage quota (0 rows)', (await app.query('UPDATE crm.tenant_storage SET quota_bytes = quota_bytes * 100')).rowCount === 0);
  await expectErr('rep cannot make a storage row', app, 'INSERT INTO crm.tenant_storage (tenant_id) VALUES ($1)', [A], '42501');
  const TASK = `INSERT INTO crm.tasks (tenant_id,title,due_on,assigned_to,customer_id,repeat,repeat_every,repeat_day,repeat_month,series_id)
                VALUES ($1,'Repeat',current_date,$2,$3,$4,$5,$6,$7,gen_random_uuid())`;
  check('follow-ups repeat every 3 weeks, every 2 months, and yearly on 29 February (D23)',
    (await app.query(TASK, [A, U.BEN, C.BEN, 'weekly', 3, null, null])).rowCount === 1
    && (await app.query(TASK, [A, U.BEN, C.BEN, 'monthly', 2, 31, null])).rowCount === 1
    && (await app.query(TASK, [A, U.BEN, C.BEN, 'yearly', 1, 29, 2])).rowCount === 1);
  await expectErr('a yearly repeat is every 1 year', app, TASK, [A, U.BEN, C.BEN, 'yearly', 2, 1, 6], '23514');
  await expectErr('a monthly repeat needs its day', app, TASK, [A, U.BEN, C.BEN, 'monthly', 1, null, null], '23514');
  await expectErr('a weekly repeat is at most every 52 weeks', app, TASK, [A, U.BEN, C.BEN, 'weekly', 53, null, null], '23514');
  await app.query('ROLLBACK');

  // 32. The hourly clean-up (D25): a job context reads and deletes its own business's expired sign-in rows only
  const past = "now() - interval '1 hour'", future = "now() + interval '1 hour'";
  for (const t of [A, B]) {
    const u = t === A ? U.BEN : U.BOB;
    for (const [when, tag] of [[past, 'old'], [future, 'live']]) {
      await setup(`INSERT INTO crm.email_codes (tenant_id,user_id,purpose,session_ref,code_hmac,expires_at) VALUES ($1,$2,'step_up','00000000000000aa',$3,${when})`, [t, u, sha(`${t}${tag}c`)]);
      await setup(`INSERT INTO crm.step_up_grants (tenant_id,user_id,session_ref,route,filter_hash,expires_at) VALUES ($1,$2,'00000000000000aa','/api/downloads/customers.csv',$3,${when})`, [t, u, sha(`${t}${tag}g`)]);
      await setup(`INSERT INTO crm.pending_signins (token_hash,tenant_id,user_id,expires_at) VALUES ($1,$2,$3,${when})`, [sha(`${t}${tag}p`), t, u]);
      await setup(`INSERT INTO crm.password_reset_tokens (token_hash,tenant_id,user_id,expires_at) VALUES ($1,$2,$3,${when})`, [sha(`${t}${tag}r`), t, u]);
      await setup(`INSERT INTO crm.email_tokens (token_hash,tenant_id,user_id,purpose,expires_at) VALUES ($1,$2,$3,'verify_email',${when})`, [sha(`${t}${tag}e`), t, u]);
    }
  }
  const SIGNIN = ['email_codes', 'step_up_grants', 'pending_signins', 'password_reset_tokens', 'email_tokens'];
  const left = async () => {
    const o = {};
    for (const t of SIGNIN) {
      o[t] = (await su.query(`SELECT tenant_id = $1 AS a, expires_at < now() AS old, count(*)::int AS k FROM crm.${t} GROUP BY 1, 2`, [A])).rows
        .map((x) => `${x.a ? 'A' : 'B'}${x.old ? 'old' : 'live'}=${x.k}`).sort().join(' ');
    }
    return o;
  };
  const signinBefore = await left();
  await jobs.query('BEGIN');
  let gone = 0;
  for (const t of SIGNIN) gone += (await jobs.query(`DELETE FROM crm.${t} WHERE expires_at < now()`)).rowCount;
  check('crm_jobs without a context cleans up nothing', gone === 0);
  await jobs.query('ROLLBACK');
  await jobs.query('BEGIN');
  await jobs.query('SELECT crm.begin_job($1,$2,$3,$4)', [A, 'cleanup', minute(), mac(jobs, 'job', `${A}|cleanup`)]);
  const del = {};
  for (const t of SIGNIN) del[t] = (await jobs.query(`DELETE FROM crm.${t} WHERE expires_at < now()`)).rowCount;
  check('the clean-up job for business A deletes each of A\'s expired sign-in rows (codes, grants, pending sign-ins, links)',
    Object.values(del).every((k) => k >= 1), del);
  check('a bare DELETE of pending sign-ins and links still leaves the live ones (the policy itself is "expired only")',
    (await jobs.query('DELETE FROM crm.pending_signins')).rowCount === 0 && (await jobs.query('DELETE FROM crm.password_reset_tokens')).rowCount === 0
    && (await jobs.query('DELETE FROM crm.email_tokens')).rowCount === 0);
  check('the clean-up job cannot read a live reset or email-change link', await n(jobs, 'SELECT count(*) FROM crm.password_reset_tokens') === 0
    && await n(jobs, 'SELECT count(*) FROM crm.email_tokens') === 0);
  await expectErr('the clean-up job cannot make a pending sign-in', jobs,
    `INSERT INTO crm.pending_signins (token_hash,tenant_id,user_id,expires_at) VALUES ($1,$2,$3,now() + interval '1 hour')`, [sha('job-made'), A, U.BEN], '42501');
  await jobs.query('ROLLBACK');
  await jobs.query('BEGIN');
  await jobs.query('SELECT crm.begin_job($1,$2,$3,$4)', [A, 'cleanup', minute(), mac(jobs, 'job', `${A}|cleanup`)]);
  for (const t of SIGNIN) await jobs.query(`DELETE FROM crm.${t} WHERE expires_at < now()`);
  await jobs.query('COMMIT');
  const signinAfter = await left();
  check('after the run: A\'s live rows and all of B\'s rows are still there', SIGNIN.every((t) =>
    signinAfter[t] === signinBefore[t].split(' ').filter((x) => !x.startsWith('Aold')).join(' ')), { signinBefore, signinAfter });
  await begin(app, tok.p2owner);
  await expectErr('the web login still cannot read reset links (no grant)', app, 'SELECT count(*) FROM crm.password_reset_tokens', [], '42501');
  await app.query('ROLLBACK');

  console.log(`\n${passes} passed, ${fails} failed`);
  await Promise.all([su, mig, maint, app, app2, jobs].map((c) => c.end()));
  process.exit(fails ? 1 : 0);
}
async function expectErrOutside(name, c, fn) {
  try { await fn(); fail(name, 'no error'); } catch (e) { check(name, e.code === '42501', { code: e.code, msg: e.message }); }
  await c.query('ROLLBACK');
}
main().catch((e) => { console.error('CRASH', e); process.exit(2); });
