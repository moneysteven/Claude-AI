// Exact match on method + path from the static route table (ARCHITECTURE.md §2 step 3). Path parameters must match
// their declared pattern, so a malformed id is simply "not found". Anything unknown (path, method or id) gets the
// same 404 (PHASE-1-BRIEF.md §5).

// The shape every path parameter must have. A parameter not listed here cannot be declared.
export const PARAMS = Object.freeze({
  link: '[a-z0-9-]{1,40}-[0-9a-hjkmnp-tv-z]{10}',   // the database CHECK on tenants.signin_link
  hash: '[0-9a-f]{16}',
  size: '(?:32|64|180|192|512)',
  id: '[0-9a-f]{16}',                               // an opaque session reference
  build: '[0-9a-f]{12}',
});

function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// "/s/:link/logo-:hash-:size.png" -> /^\/s\/(?<link>...)\/logo-(?<hash>...)-(?<size>...)\.png$/
// A trailing "/*" matches the rest of the path as the parameter "rest".
export function compilePath(path) {
  if (!path.startsWith('/')) throw new Error(`route path must start with /: ${path}`);
  let re = '';
  const names = [];
  let rest = false;
  let p = path;
  if (p.endsWith('/*')) { rest = true; p = p.slice(0, -2); }
  const tokens = p.split(/(:[a-z]+)/);
  for (const t of tokens) {
    if (t.startsWith(':')) {
      const name = t.slice(1);
      if (!PARAMS[name]) throw new Error(`unknown path parameter :${name} in ${path}`);
      if (names.includes(name)) throw new Error(`parameter :${name} twice in ${path}`);
      names.push(name);
      re += `(?<${name}>${PARAMS[name]})`;
    } else {
      re += escapeRe(t);
    }
  }
  if (rest) { re += '/(?<rest>[A-Za-z0-9._/-]{1,200})'; names.push('rest'); }
  return { regex: new RegExp(`^${re}$`), names };
}

export function createRouter(routes) {
  const compiled = routes.map((r) => ({ route: r, ...compilePath(r.path) }));
  const seen = new Set();
  for (const r of routes) {
    const k = `${r.method} ${r.path}`;
    if (seen.has(k)) throw new Error(`route declared twice: ${k}`);
    seen.add(k);
  }
  return {
    // -> { route, params } or null
    match(method, pathname) {
      if (typeof pathname !== 'string' || pathname.length > 512) return null;
      for (const c of compiled) {
        if (c.route.method !== method) continue;
        const m = c.regex.exec(pathname);
        if (m) return { route: c.route, params: Object.freeze({ ...(m.groups || {}) }) };
      }
      return null;
    },
  };
}
