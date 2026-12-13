// Request and response schemas (ARCHITECTURE.md §2 steps 6 and 13). Bodies and query strings are checked against the
// route's schema with shared/validate.js: unknown fields are refused. No route takes a business or person id from the
// caller, so a field named tenantId, businessId or userId is refused anywhere in a body, whatever the schema says
// (api.no_route_accepts_tenant_id).
import { validate, project } from '../../shared/validate.js';
import { HttpError } from './errors.js';

export const FORBIDDEN_FIELDS = Object.freeze(['tenantId', 'tenant_id', 'businessId', 'business_id', 'userId', 'user_id']);
const FORBIDDEN = new Set(FORBIDDEN_FIELDS);

function findForbidden(v, path, depth = 0) {
  if (depth > 20 || v === null || typeof v !== 'object') return null;
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) { const f = findForbidden(v[i], `${path}[${i}]`, depth + 1); if (f) return f; }
    return null;
  }
  for (const k of Object.keys(v)) {
    const p = path ? `${path}.${k}` : k;
    if (FORBIDDEN.has(k)) return p;
    const f = findForbidden(v[k], p, depth + 1);
    if (f) return f;
  }
  return null;
}

export function checkInput(schema, value) {
  const bad = findForbidden(value, '');
  if (bad) throw new HttpError('invalid_input', { fields: { [bad]: 'unknown' } });
  if (!schema) return value;
  const r = validate(schema, value);
  if (!r.ok) throw new HttpError('invalid_input', { fields: r.fields });
  return r.value;
}

// Query strings: every key must be declared, each appears once, values are strings.
export function checkQuery(schema, searchParams) {
  const out = {};
  for (const [k, v] of searchParams) {
    if (Object.prototype.hasOwnProperty.call(out, k)) throw new HttpError('invalid_input', { fields: { [k]: 'enum' } });
    out[k] = v;
  }
  if (!schema) {
    if (Object.keys(out).length) throw new HttpError('invalid_input', { fields: { [Object.keys(out)[0]]: 'unknown' } });
    return out;
  }
  return checkInput(schema, out);
}

// The response allowlist: only what the output schema declares leaves the server.
export function shapeOutput(schema, value) {
  return schema ? project(schema, value) : value;
}

export function checkOutput(schema, value) {
  if (!schema) return { ok: true };
  return validate(schema, value);
}
