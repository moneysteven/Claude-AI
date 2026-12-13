// One JSON line per event on stdout (ARCHITECTURE.md §13). Never: passwords, codes, tokens, cookies, keys, email
// bodies, raw paths with tokens in them. Any field whose name looks secret is replaced before the line is written.
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };
const SECRET = /pass(word)?|secret|token|cookie|authorization|csrf|code|key|mac|otp|totp|recovery|body/i;
const ALLOWED_KEYS = new Set(['requestId', 'route', 'status', 'ms', 'tenant', 'person', 'method', 'event', 'reason',
  'level', 'msg', 't', 'error', 'stack', 'problems', 'port', 'version', 'build', 'url', 'name', 'count']);

function clean(v, depth = 0) {
  if (v === null || typeof v !== 'object') return typeof v === 'string' && v.length > 2000 ? `${v.slice(0, 2000)}…` : v;
  if (depth > 4) return '[deep]';
  if (Array.isArray(v)) return v.slice(0, 50).map((x) => clean(x, depth + 1));
  const out = {};
  for (const [k, x] of Object.entries(v)) out[k] = SECRET.test(k) && !ALLOWED_KEYS.has(k) ? '[redacted]' : clean(x, depth + 1);
  return out;
}

export function createLogger({ level = 'info', sink = (line) => process.stdout.write(`${line}\n`) } = {}) {
  const min = LEVELS[level] ?? LEVELS.info;
  const write = (lvl, msg, fields) => {
    if (LEVELS[lvl] < min) return;
    sink(JSON.stringify({ t: new Date().toISOString(), level: lvl, msg, ...clean(fields || {}) }));
  };
  return Object.freeze({
    debug: (msg, f) => write('debug', msg, f),
    info: (msg, f) => write('info', msg, f),
    warn: (msg, f) => write('warn', msg, f),
    error: (msg, f) => write('error', msg, f),
  });
}

export const silentLogger = createLogger({ level: 'silent' });
