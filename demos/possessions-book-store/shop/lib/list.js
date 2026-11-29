// Tables: sorting, pages and filter links, so every list in the dashboard works the same way.

// ?sort=name or ?sort=-total. `allowed` maps a sort key to its SQL expression.
function sortSpec(query, allowed, fallback) {
  const raw = String(query.sort || fallback);
  const desc = raw.startsWith('-');
  const key = desc ? raw.slice(1) : raw;
  if (!allowed[key]) return sortSpec({}, allowed, fallback);
  return { key, desc, raw, sql: `${allowed[key]} ${desc ? 'DESC' : 'ASC'}` };
}

// page numbers: ?page=2, `per` rows a page
function pageSpec(query, total, per = 25) {
  const pages = Math.max(1, Math.ceil(total / per));
  const page = Math.min(pages, Math.max(1, Number.parseInt(query.page, 10) || 1));
  return { page, pages, per, total, offset: (page - 1) * per, from: total ? (page - 1) * per + 1 : 0, to: Math.min(total, page * per) };
}

// the current address with some query values changed (empty values are dropped)
function qsWith(path, query, over = {}) {
  const p = new URLSearchParams();
  const all = { ...query, ...over };
  for (const [k, v] of Object.entries(all)) {
    if (v === undefined || v === null || v === '' || k === 'format') continue;
    p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `${path}?${s}` : path;
}

// a sortable column heading: the link, and aria-sort for screen readers
function sortHead(path, query, spec, key, fallbackDesc = false) {
  const active = spec.key === key;
  const next = active ? (spec.desc ? key : `-${key}`) : (fallbackDesc ? `-${key}` : key);
  return { href: qsWith(path, query, { sort: next, page: '' }), active, desc: active && spec.desc, aria: active ? (spec.desc ? 'descending' : 'ascending') : 'none' };
}

// simple LIKE search over several columns
function likeWhere(q, cols) {
  const s = String(q || '').trim();
  if (!s) return { sql: '', args: [] };
  return { sql: `(${cols.map((c) => `${c} LIKE ?`).join(' OR ')})`, args: cols.map(() => `%${s}%`) };
}

module.exports = { sortSpec, pageSpec, qsWith, sortHead, likeWhere };
