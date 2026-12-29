/* localStorage with a namespace, an in-memory fallback for private
   browsing, and change events (same tab and other tabs). */
const NS = 'prs:';
const memory = new Map();
const listeners = new Map();
const emit = (key) => (listeners.get(key) || []).forEach((fn) => fn());

export function read(key, fallback = null) {
  try {
    const raw = memory.has(key) ? memory.get(key) : localStorage.getItem(NS + key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}

/* Returns false when the browser could not keep the value after a reload. */
export function write(key, value) {
  const raw = JSON.stringify(value);
  let saved = true;
  try {
    localStorage.setItem(NS + key, raw);
    memory.delete(key);
  } catch {
    memory.set(key, raw);
    saved = false;
  }
  emit(key);
  return saved;
}

export function remove(key) {
  memory.delete(key);
  try { localStorage.removeItem(NS + key); } catch { /* nothing stored */ }
  emit(key);
}

export function onChange(key, fn) {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key).add(fn);
  return () => listeners.get(key).delete(fn);
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === null) listeners.forEach((_, k) => emit(k));
    else if (e.key.startsWith(NS)) emit(e.key.slice(NS.length));
  });
}
