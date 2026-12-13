// A small JSON-schema subset, shared by the server (every request body) and the browser (live form checks):
// types, lengths, enums, patterns, formats, required keys, and no extra keys (unknown fields are refused unless a
// schema says additionalProperties: true). Pure ES module: no Node or browser APIs beyond Intl.
//
// validate(schema, value) -> { ok: true, value } | { ok: false, fields: { "<path>": "<reason>" } }
// Reasons: required, unknown, type, too_short, too_long, pattern, enum, format, too_small, too_big, control_chars,
// no_letters (a name, { letters: true }, made only of spaces, marks or invisible characters: finding N2).
import { isCountry, isCurrency } from './countries.js';
import { isTimeZone } from './timezones.js';

const FORMATS = {
  email: (s) => s.length <= 254 && /^[^\s@<>()",;:\\[\]]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,63}$/.test(s),
  uuid: (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s),
  country: (s) => isCountry(s),
  currency: (s) => isCurrency(s),
  color: (s) => /^#[0-9a-f]{6}$/.test(s),
  date: (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return false;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
  },
  'date-time': (s) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/.test(s) && !Number.isNaN(Date.parse(s)),
  'time-zone': (s) => isTimeZone(s),
};

// A current IANA time-zone name (shared/timezones.js: old names such as "Asia/Calcutta" are refused, so what is
// stored always matches the database's zone list).
export { isTimeZone };

function typeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
  return typeof v;
}

function typeMatches(want, v) {
  const t = typeOf(v);
  const list = Array.isArray(want) ? want : [want];
  return list.some((w) => w === t || (w === 'number' && t === 'integer'));
}

// A name needs at least one letter or number once invisible format characters (zero-width spaces, joiners) are set
// aside; those stay allowed inside a name (Persian and Indian names use joiners).
export function hasLetters(v) {
  return /[\p{L}\p{N}]/u.test(String(v).replace(/\p{Cf}/gu, ''));
}

const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/;
const CONTROL_NO_NEWLINES = /[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/;

function check(schema, v, path, fields) {
  if (schema.const !== undefined && v !== schema.const) { fields[path] = 'enum'; return; }
  if (schema.type && !typeMatches(schema.type, v)) { fields[path] = 'type'; return; }
  if (v === null) return;   // allowed by a nullable type: nothing more to check (an enum or format never lists null)
  if (schema.enum && !schema.enum.includes(v)) { fields[path] = 'enum'; return; }
  const t = typeOf(v);
  if (t === 'string') {
    if ((schema.multiline ? CONTROL : CONTROL_NO_NEWLINES).test(v)) { fields[path] = 'control_chars'; return; }
    const len = [...v].length;
    if (schema.minLength !== undefined && len < schema.minLength) { fields[path] = 'too_short'; return; }
    if (schema.maxLength !== undefined && len > schema.maxLength) { fields[path] = 'too_long'; return; }
    if (schema.pattern && !new RegExp(schema.pattern, 'u').test(v)) { fields[path] = 'pattern'; return; }
    if (schema.letters && !hasLetters(v)) { fields[path] = 'no_letters'; return; }
    if (schema.format) {
      const f = FORMATS[schema.format];
      if (!f) throw new Error(`unknown format ${schema.format}`);
      if (!f(v)) { fields[path] = 'format'; return; }
    }
  } else if (t === 'integer' || t === 'number') {
    if (!Number.isFinite(v)) { fields[path] = 'type'; return; }
    if (schema.minimum !== undefined && v < schema.minimum) { fields[path] = 'too_small'; return; }
    if (schema.maximum !== undefined && v > schema.maximum) { fields[path] = 'too_big'; return; }
  } else if (t === 'array') {
    if (schema.minItems !== undefined && v.length < schema.minItems) { fields[path] = 'too_short'; return; }
    if (schema.maxItems !== undefined && v.length > schema.maxItems) { fields[path] = 'too_long'; return; }
    if (schema.items) v.forEach((x, i) => check(schema.items, x, `${path}[${i}]`, fields));
    if (schema.uniqueItems && new Set(v.map((x) => JSON.stringify(x))).size !== v.length) fields[path] = 'enum';
  } else if (t === 'object') {
    const props = schema.properties || {};
    for (const k of schema.required || []) {
      if (!Object.prototype.hasOwnProperty.call(v, k)) fields[path ? `${path}.${k}` : k] = 'required';
    }
    for (const k of Object.keys(v)) {
      const p = path ? `${path}.${k}` : k;
      if (Object.prototype.hasOwnProperty.call(props, k)) check(props[k], v[k], p, fields);
      else if (schema.additionalProperties === true) { /* allowed */ }
      else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') check(schema.additionalProperties, v[k], p, fields);
      else fields[p] = 'unknown';
    }
  }
}

export function validate(schema, value) {
  if (!schema || typeof schema !== 'object') throw new Error('validate needs a schema');
  const fields = {};
  check(schema, value, '', fields);
  if (fields['']) return { ok: false, fields: { body: fields[''] } };
  return Object.keys(fields).length ? { ok: false, fields } : { ok: true, value };
}

// Keeps only what an output schema declares (the response allowlist; ARCHITECTURE.md §2 step 13).
export function project(schema, value) {
  if (value === null || value === undefined || !schema) return value;
  const t = typeOf(value);
  if (t === 'array') return schema.items ? value.map((x) => project(schema.items, x)) : value;
  if (t === 'object' && schema.properties && schema.additionalProperties !== true) {
    const out = {};
    for (const [k, s] of Object.entries(schema.properties)) if (Object.prototype.hasOwnProperty.call(value, k)) out[k] = project(s, value[k]);
    return out;
  }
  return value;
}

// Small builders so route tables read clearly.
export const s = Object.freeze({
  obj: (properties, required = [], extra = {}) => ({ type: 'object', properties, required, additionalProperties: false, ...extra }),
  str: (min, max, extra = {}) => ({ type: 'string', minLength: min, maxLength: max, ...extra }),
  // A business's or a person's name: 1 to max characters, with at least one letter or number.
  name: (max = 80) => ({ type: 'string', minLength: 1, maxLength: max, letters: true }),
  bool: () => ({ type: 'boolean' }),
  int: (minimum, maximum) => ({ type: 'integer', minimum, maximum }),
  arr: (items, extra = {}) => ({ type: 'array', items, ...extra }),
  oneOf: (...values) => ({ type: 'string', enum: values }),
  nullable: (schema) => ({ ...schema, type: [].concat(schema.type, 'null') }),
  any: () => ({}),
});
