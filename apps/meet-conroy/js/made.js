// Meet Conroy · what the person makes on this device, per business (Library's "made this session", starter states).
//
//   import { addMade, listMade, getMadeBlob, removeMade, thumbFrom } from '../made.js';
//   const rec = await addMade({ businessId: ctx.biz.id, kind: 'image', title: 'Opening day promo', ext: 'png',
//                               mime: 'image/png', thumb: await thumbFrom(canvas) }, blob);
//   listMade(ctx.biz.id)        → [{ id, businessId, kind, title, ext, mime, thumb, bytes, createdAt }] newest first (sync)
//   await getMadeBlob(rec.id)   → Blob | null   (e.g. for the Download sheet: make: () => getMadeBlob(id))
//   await removeMade(rec.id)
//   document.addEventListener('mc:made', e => e.detail)   // { type: 'add'|'remove', id, businessId }
//
// kind: 'image' | 'video' | '3d' | 'clip' | 'doc' | 'note' | 'caption' | 'card' | 'qr'.
// The list (small metadata + a small thumbnail data URL) lives in localStorage 'mc-made'; the files live in IndexedDB
// ('meet-conroy' › 'made'). Where IndexedDB is blocked (private mode, some previews) the files are kept in memory for
// this session only. Nothing leaves the device.
const KEY = 'mc-made';
const KINDS = new Set(['image', 'video', '3d', 'clip', 'doc', 'note', 'caption', 'card', 'qr']);
const MAX = 200;                                         // newest 200 records per device
const memBlobs = new Map();
let memList = null;

function readList() {
  if (memList) return memList;
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); memList = Array.isArray(v) ? v : []; } catch (e) { memList = []; }
  return memList;
}
function writeList(l) {
  memList = l;
  try { localStorage.setItem(KEY, JSON.stringify(l)); }
  catch (e) {                                            // quota: drop thumbnails of the oldest records and try again
    try { localStorage.setItem(KEY, JSON.stringify(l.map((r, i) => (i > 20 ? { ...r, thumb: null } : r)))); } catch (_) {}
  }
}
const emit = detail => document.dispatchEvent(new CustomEvent('mc:made', { detail }));

/* ------------------------------------------------------------------ IndexedDB (lazy, guarded) */
let dbP = null;
function db() {
  if (!dbP) dbP = new Promise(resolve => {
    try {
      if (!('indexedDB' in window)) return resolve(null);
      const req = indexedDB.open('meet-conroy', 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('made')) req.result.createObjectStore('made'); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
      setTimeout(() => resolve(null), 3000);
    } catch (e) { resolve(null); }
  });
  // A5: a hidden wait (opening storage the first time): the small floating brain, only if it takes over 300 ms. Loaded
  // lazily, so this file never waits on the brain's code (and no import cycle).
  if (!dbP._tb) { dbP._tb = true; const p = dbP; import('./thinking.js').then(m => m.withThinking(p, { label: m.WORDS.ready() })).catch(() => {}); }
  return dbP;
}
async function idb(mode, fn) {
  const d = await db(); if (!d) return undefined;
  return new Promise(resolve => {
    try {
      const tx = d.transaction('made', mode), st = tx.objectStore('made');
      const req = fn(st);
      tx.oncomplete = () => resolve(req ? req.result : true);
      tx.onerror = tx.onabort = () => resolve(undefined);
    } catch (e) { resolve(undefined); }
  });
}

/* ------------------------------------------------------------------ API */
/**
 * Keep something the person made. meta: { businessId, kind, title, ext, mime, thumb? } · blob: Blob | string.
 * → the stored record { id, businessId, kind, title, ext, mime, thumb, bytes, createdAt, stored: 'idb'|'memory' }
 */
export async function addMade(meta, blob) {
  const kind = KINDS.has(meta.kind) ? meta.kind : 'doc';
  const b = blob instanceof Blob ? blob : new Blob([String(blob ?? '')], { type: meta.mime || 'text/plain' });
  const rec = {
    id: 'm-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    businessId: meta.businessId || 'sample', kind, title: String(meta.title || 'Untitled').slice(0, 120),
    ext: String(meta.ext || (b.type.split('/')[1] || 'bin')).replace(/^\./, '').toLowerCase(), mime: meta.mime || b.type || 'application/octet-stream',
    thumb: typeof meta.thumb === 'string' && meta.thumb.length < 120000 ? meta.thumb : null,
    bytes: b.size, createdAt: new Date().toISOString(),
  };
  const ok = await idb('readwrite', st => st.put(b, rec.id));
  rec.stored = ok === undefined ? 'memory' : 'idb';
  if (rec.stored === 'memory') memBlobs.set(rec.id, b);
  writeList([rec, ...readList()].slice(0, MAX));
  emit({ type: 'add', id: rec.id, businessId: rec.businessId });
  return { ...rec };
}
/** What was made for a business (default: every business), newest first. Synchronous. */
export function listMade(businessId) {
  const l = readList();
  return (businessId ? l.filter(r => r.businessId === businessId) : l).map(r => ({ ...r }));
}
/** The file itself (Blob) or null if it is gone (memory-only files last for this session). */
export async function getMadeBlob(id) {
  if (memBlobs.has(id)) return memBlobs.get(id);
  const b = await idb('readonly', st => st.get(id));
  return b instanceof Blob ? b : null;
}
/** Forget one item (the record and its file). */
export async function removeMade(id) {
  const r = readList().find(x => x.id === id);
  memBlobs.delete(id);
  await idb('readwrite', st => st.delete(id));
  writeList(readList().filter(x => x.id !== id));
  emit({ type: 'remove', id, businessId: r?.businessId || null });
}
/**
 * A small JPEG data URL for the list (from a canvas, an <img>, an ImageBitmap or an image Blob).
 * thumbFrom(canvas, { size: 240 }) → 'data:image/jpeg;base64,…' (or null if it cannot be drawn)
 */
export async function thumbFrom(src, { size = 240, quality = 0.78 } = {}) {
  try {
    let img = src;
    if (src instanceof Blob) img = await createImageBitmap(src);
    const w = img.width || img.naturalWidth, h = img.height || img.naturalHeight; if (!w || !h) return null;
    const k = Math.min(1, size / Math.max(w, h));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const x = c.getContext('2d'); x.fillStyle = '#0C0D13'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', quality);
  } catch (e) { return null; }
}
