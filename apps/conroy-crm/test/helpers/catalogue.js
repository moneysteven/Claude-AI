// What a migration produces, object by object (ported from docs/rls-proof.js section 30): columns, constraints,
// indexes, policies, triggers, functions (body, owner, grants), table and column grants, RLS flags, owners, schemas,
// default privileges, the database's CONNECT list and the seeded permission defaults. Grants are compared as sorted
// lists, so grant order does not matter.
const ACL = (col) => `(SELECT string_agg(CASE WHEN x.grantee = 0 THEN 'PUBLIC' ELSE x.grantee::regrole::text END || ':' ||
  x.privilege_type || ':' || x.grantor::regrole::text || ':' || x.is_grantable, ',' ORDER BY 1) FROM aclexplode(${col}) x)`;

export const CATALOGUE_SQL = `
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

export async function catalogue(c) {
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
export function catalogueDiff(a, b, onlyPhase1) {
  const parents = new Set([...a.values()].map((r) => r.parent));
  const diffs = [];
  for (const [k, r] of a) {
    if (!b.has(k)) diffs.push(`only in the migration: ${k}`);
    else if (b.get(k).value !== r.value) diffs.push(`differs: ${k}`);
  }
  for (const [k, r] of b) if (!a.has(k) && (!onlyPhase1 || parents.has(r.parent))) diffs.push(`missing from the migration: ${k}`);
  return diffs;
}
