// Streaming body reader with the route's cap (ARCHITECTURE.md §2 step 6). A body over the cap is refused with 413
// before it is read when Content-Length says so, and as soon as it passes the cap otherwise. JSON is decoded as strict
// UTF-8, parsed, and refused if any key is __proto__, constructor or prototype, or if it nests deeper than 20 levels.
import { HttpError } from './errors.js';

export const BODY_TYPES = Object.freeze(['none', 'json', 'png', 'csp-report', 'raw']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_DEPTH = 20;

const CONTENT_TYPES = {
  json: (ct) => /^application\/json\s*(;\s*charset=utf-8\s*)?$/i.test(ct),
  png: (ct) => /^image\/png\s*$/i.test(ct),
  'csp-report': (ct) => /^application\/(csp-report|reports\+json|json)\s*(;\s*charset=utf-8\s*)?$/i.test(ct),
  raw: () => true,
};

function readStream(req, cap) {
  return new Promise((resolve, reject) => {
    const chunks = []; let total = 0; let done = false;
    const finish = (err, val) => { if (done) return; done = true; err ? reject(err) : resolve(val); };
    req.on('data', (c) => {
      total += c.length;
      if (total > cap) {
        req.removeAllListeners('data');
        req.resume();
        finish(new HttpError('too_large', { headers: { Connection: 'close' } }));
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => finish(null, Buffer.concat(chunks, total)));
    req.on('error', () => finish(new HttpError(400, 'invalid_input')));
    req.on('aborted', () => finish(new HttpError(400, 'invalid_input')));
  });
}

// depth: the nesting level of v (the top-level value is level 1); only objects and arrays count as levels.
function checkKeys(v, depth) {
  if (v === null || typeof v !== 'object') return;
  if (depth > MAX_DEPTH) throw new HttpError('invalid_input');
  if (Array.isArray(v)) { for (const x of v) checkKeys(x, depth + 1); return; }
  for (const k of Object.keys(v)) {
    if (FORBIDDEN_KEYS.has(k)) throw new HttpError('invalid_input');
    checkKeys(v[k], depth + 1);
  }
}

export function parseJson(buf) {
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { throw new HttpError('invalid_input'); }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  if (!text.trim()) return {};
  let v;
  try {
    v = JSON.parse(text, (k, val) => { if (FORBIDDEN_KEYS.has(k)) throw new Error('forbidden key'); return val; });
  } catch {
    throw new HttpError('invalid_input');
  }
  checkKeys(v, 1);
  return v;
}

// route.body = { type, cap } -> parsed value (json), Buffer (png, raw), object (csp-report) or undefined (none)
export async function readBody(req, body) {
  const { type, cap } = body;
  const hasBody = req.headers['transfer-encoding'] !== undefined || Number(req.headers['content-length'] || 0) > 0;
  if (type === 'none') {
    if (hasBody) throw new HttpError('too_large', { headers: { Connection: 'close' } });
    return undefined;
  }
  const declared = req.headers['content-length'];
  if (declared !== undefined && (!/^\d+$/.test(declared) || Number(declared) > cap)) {
    throw new HttpError('too_large', { headers: { Connection: 'close' } });
  }
  const ct = req.headers['content-type'];
  // A JSON route with no body may leave out Content-Type; anything that names a type must name the right one, so an
  // HTML form post (which always names its own type) never reaches a handler.
  if (hasBody || ct !== undefined || type !== 'json') {
    if (!CONTENT_TYPES[type](ct || '')) throw new HttpError('unsupported_type');
  }
  const buf = hasBody ? await readStream(req, cap) : Buffer.alloc(0);
  if (type === 'json' || type === 'csp-report') return parseJson(buf);
  return buf;
}
