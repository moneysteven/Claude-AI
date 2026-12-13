// Cookie reader and writer. Every cookie this app sets is a __Host- cookie: Secure, Path=/, no Domain, so no other
// site or subdomain can set or read it (PHASE-1-BRIEF.md §7.2).
export const SESSION_COOKIE = '__Host-crm_s';
export const DEVICE_COOKIE = '__Host-crm_dev';

const NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]{1,64}$/;
const VALUE = /^[A-Za-z0-9_\-.~]{0,512}$/;

// Returns a Map of the first value of each cookie name; anything malformed is ignored. At most 50 cookies are read.
export function parseCookies(header) {
  const out = new Map();
  if (typeof header !== 'string' || header.length > 8192) return out;
  let n = 0;
  for (const part of header.split(';')) {
    if (++n > 50) break;
    const i = part.indexOf('=');
    if (i < 1) continue;
    const name = part.slice(0, i).trim();
    let value = part.slice(i + 1).trim();
    if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) value = value.slice(1, -1);
    if (!NAME.test(name) || !VALUE.test(value) || out.has(name)) continue;
    out.set(name, value);
  }
  return out;
}

// opts: { maxAge (seconds), expire (true = delete), sameSite ('Strict' | 'Lax'), httpOnly (default true) }
export function serializeCookie(name, value, opts = {}) {
  if (!NAME.test(name)) throw new Error('bad cookie name');
  if (!VALUE.test(value)) throw new Error('bad cookie value');
  const parts = [`${name}=${value}`];
  const host = name.startsWith('__Host-');
  parts.push('Path=/');
  if (opts.expire) parts.push('Max-Age=0', 'Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  else if (opts.maxAge !== undefined) {
    if (!Number.isInteger(opts.maxAge) || opts.maxAge < 0) throw new Error('bad cookie max-age');
    parts.push(`Max-Age=${opts.maxAge}`);
  }
  if (host || opts.secure !== false) parts.push('Secure');
  if (opts.httpOnly !== false) parts.push('HttpOnly');
  parts.push(`SameSite=${opts.sameSite === 'Lax' ? 'Lax' : 'Strict'}`);
  return parts.join('; ');
}

export function appendSetCookie(res, cookie) {
  const prev = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', prev ? [].concat(prev, cookie) : [cookie]);
}
