/* Demo mode keeps uploaded pictures in IndexedDB, which has far more room than
   localStorage. A picture is written as "idb:name" in the data; pic() turns
   that into something an <img> can show. */
const urls = new Map();
let opening;
const open = () => (opening ??= new Promise((ok, no) => {
  const r = indexedDB.open('prs-pictures', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('pics');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
}));
const run = async (mode, fn) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction('pics', mode), q = fn(t.objectStore('pics')); t.oncomplete = () => ok(q?.result); t.onerror = () => no(t.error); }); };

export const pic = (src) => (src?.startsWith('idb:') ? urls.get(src) || '' : src || '');

export async function keepPicture(name, blob) {
  await run('readwrite', (s) => s.put(blob, name));
  urls.set(`idb:${name}`, URL.createObjectURL(blob));
  return `idb:${name}`;
}
export const dropPicture = (src) => run('readwrite', (s) => s.delete(src.slice(4))).catch(() => {});
/* Get the named pictures ready to show. */
export async function readyPictures(list) {
  const want = [...new Set(list)].filter((s) => s?.startsWith('idb:') && !urls.has(s));
  await Promise.all(want.map(async (s) => { const b = await run('readonly', (st) => st.get(s.slice(4))).catch(() => null); if (b) urls.set(s, URL.createObjectURL(b)); }));
}
