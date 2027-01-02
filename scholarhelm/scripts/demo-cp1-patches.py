# Master fix Checkpoint 1 (owner's "MASTER FIX PROMPT", Friday 1 January 2027): speed and lag.
# Run by build-polished-demo.py (exec) after the last layer. It rewrites the built copy only.
#   1. Start-up: the date formatter is made once (it was made again on every call, hundreds of times while
#      the first screen drew), and the school-name matching remembers each cleaned name (it cleaned the same
#      names again for every pair of schools).
#   2. The parish borders (d-JM_GEO) are read the first time something needs them, not at start-up.
#   3. The every-road map data (d-OSM_ROADS, 6 MB) and street names (d-STREET_LABELS) are stored packed
#      (gzip, then base64) so the page itself is much smaller to read, and unpacked in a Web Worker when a
#      map first needs them; until then the map draws without the extra roads.
# The no-emoji tidy-up no longer scans the map data in script tags (demo-parts/v12.js).
import base64 as _cp1_b64
import gzip as _cp1_gz

# ---- 1. Start-up hot spots ----
rep("cp1 todayISO", '  const todayISO = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());',
    '  const CP1_DAY_FMT = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }); // made once (master fix Checkpoint 1)\n'
    '  const todayISO = () => CP1_DAY_FMT.format(new Date());')
rep("cp1 nm memo",
    '    const nm = (n) => n.toLowerCase().replace(/\\(.*?\\)/g, "")',
    '    const CP1_NM = new Map(), CP1_LVL = new Map(); // master fix Checkpoint 1: each name is cleaned once\n'
    '    const nm = (n) => { let v = CP1_NM.get(n); if (v === undefined) { v = nm0(n); CP1_NM.set(n, v); } return v; };\n'
    '    const nm0 = (n) => n.toLowerCase().replace(/\\(.*?\\)/g, "")', count=2)
rep("cp1 lvl memo",
    '    const lvl = (n) => { const k = [',
    '    const lvl = (n) => { let v = CP1_LVL.get(n); if (v === undefined) { v = lvl0(n); CP1_LVL.set(n, v); } return v; };\n'
    '    const lvl0 = (n) => { const k = [')

# ---- 2. Parish borders when first needed ----
rep("cp1 lazy JM_GEO", '  const JM_GEO = JSON.parse(document.getElementById("d-JM_GEO").textContent);',
    '  // Master fix Checkpoint 1: read the first time something needs the borders, not at start-up.\n'
    '  const JM_GEO = (() => { let v = null; const load = () => v || (v = JSON.parse(document.getElementById("d-JM_GEO").textContent));\n'
    '    return new Proxy({}, { get: (t, k) => load()[k], has: (t, k) => k in load(), ownKeys: () => Reflect.ownKeys(load()),\n'
    '      getOwnPropertyDescriptor: (t, k) => { const d = Reflect.getOwnPropertyDescriptor(load(), k); if (d) d.configurable = true; return d; } }); })();')

# ---- 3. Packed road data, unpacked in a worker ----
def _cp1_pack(id_):
    global html
    open_tag = f'<script type="application/json" id="d-{id_}">'
    i = html.find(open_tag)
    if i < 0:
        fail(f"[cp1] no {id_} data block")
    j = i + len(open_tag)
    k = html.index("</script>", j)
    raw = html[j:k].encode("utf-8")
    packed = _cp1_b64.b64encode(_cp1_gz.compress(raw, 9, mtime=0)).decode("ascii")
    html = html[:i] + f'<script type="application/octet-stream" id="d-{id_}" data-packed="gzip-base64">' + packed + html[k:]
    log.append(f"cp1: {id_} packed {len(raw):,} -> {len(packed):,} characters")

_cp1_pack("OSM_ROADS")
_cp1_pack("STREET_LABELS")

CP1_UNPACK = r'''  // Master fix Checkpoint 1 (1 January 2027): the road data is packed in the page and unpacked in a Web
  // Worker (no long freeze on the main thread). cp1Data(id) gives a promise of the list; cp1Now(id) gives the
  // list if it is ready, or null (the map draws without it, then again when it is ready).
  const CP1_DATA = {}, CP1_WAIT = {};
  let CP1_ROADMETA = null;
  // The worker sends the numbers back as one block of memory (moved, not copied), so the main thread only
  // makes a light [kind, name, numbers] entry per road.
  const CP1_WORKER_SRC = "onmessage = async (e) => { try { const bin = Uint8Array.from(atob(e.data.b64), (c) => c.charCodeAt(0)); " +
    "const ds = new DecompressionStream('gzip'); const w = ds.writable.getWriter(); w.write(bin); w.close(); " +
    "const list = JSON.parse(await new Response(ds.readable).text()); " +
    "if (e.data.roads) { let n = 0; for (const r of list) n += r[2].length; const xy = new Float64Array(n), off = new Int32Array(list.length + 1), kind = [], name = []; let at = 0; " +
    "list.forEach((r, i) => { kind.push(r[0]); name.push(r[1]); off[i] = at; xy.set(r[2], at); at += r[2].length; }); off[list.length] = at; " +
    "const kx = 111320 * Math.cos((18.1 * Math.PI) / 180), ky = 110574, lng0 = -78.6, lat0 = 18.7, RANK = { motorway: 0, trunk: 0, primary: 1, secondary: 2, tertiary: 3, minor: 4 }, CELL = 3000; " +
    "const box = new Float64Array(list.length * 4), key = [], spit = new Uint8Array(list.length); " +
    "list.forEach((r, i) => { const f = r[2]; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, on = true; " +
    "for (let j = 0; j < f.length; j += 2) { const x = (f[j] - lng0) * kx, y = (lat0 - f[j + 1]) * ky; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (!(f[j + 1] < 17.955 && f[j] > -76.86 && f[j] < -76.735)) on = false; } " +
    "box.set([x0, y0, x1, y1], i * 4); key.push((RANK[r[0]] ?? 4) + '|' + Math.floor((x0 + x1) / 2 / CELL) + ',' + Math.floor((y0 + y1) / 2 / CELL)); spit[i] = on ? 1 : 0; }); " +
    "postMessage({ id: e.data.id, roads: { xy, off, kind, name, box, key, spit } }, [xy.buffer, off.buffer, box.buffer, spit.buffer]); } else postMessage({ id: e.data.id, list }); " +
    "} catch (err) { postMessage({ id: e.data.id, error: String(err) }); } };";
  function cp1Data(id) {
    if (CP1_DATA[id]) return Promise.resolve(CP1_DATA[id]);
    if (CP1_WAIT[id]) return CP1_WAIT[id];
    const el = document.getElementById(id);
    CP1_WAIT[id] = new Promise((ok) => {
      const done = (list) => { CP1_DATA[id] = list || []; ok(CP1_DATA[id]); window.dispatchEvent(new CustomEvent("cp1-data", { detail: id })); };
      try {
        const url = URL.createObjectURL(new Blob([CP1_WORKER_SRC], { type: "text/javascript" }));
        const wk = new Worker(url);
        wk.onmessage = (e) => {
          wk.terminate(); URL.revokeObjectURL(url);
          if (e.data.error) return done([]);
          if (!e.data.roads) return done(e.data.list);
          const { xy, off, kind, name, box, key, spit } = e.data.roads, out = new Array(kind.length);
          for (let i = 0; i < kind.length; i++) out[i] = [kind[i], name[i], xy.subarray(off[i], off[i + 1])];
          CP1_ROADMETA = { box, key, spit }; // the offline map's road boxes and squares (see makeMap), from the worker
          done(out);
        };
        wk.onerror = () => { wk.terminate(); done([]); };
        wk.postMessage({ id, b64: el ? el.textContent : "", roads: id === "d-OSM_ROADS" });
      } catch (_) { done([]); }
    });
    return CP1_WAIT[id];
  }
  const cp1Now = (id) => CP1_DATA[id] || null;
  // The two lists as before, but empty until unpacked (reading them starts the unpacking); the map redraws
  // once they arrive.
  const cp1LazyList = (id) => new Proxy([], { get: (t, k) => { const a = cp1Now(id); if (!a) { cp1Data(id); return k === "length" ? 0 : (typeof [][k] === "function" ? [][k].bind([]) : undefined); } const x = a[k]; return typeof x === "function" ? x.bind(a) : x; },
    has: (t, k) => k in (cp1Now(id) || []), ownKeys: () => Reflect.ownKeys(cp1Now(id) || []),
    getOwnPropertyDescriptor: (t, k) => { const d = Reflect.getOwnPropertyDescriptor(cp1Now(id) || [], k); if (d && k !== "length") d.configurable = true; return d; } });
'''
rep("cp1 roads lazy", '  const OSM_ROADS = v49LazyList("d-OSM_ROADS");', CP1_UNPACK + '  const OSM_ROADS = cp1LazyList("d-OSM_ROADS");')
rep("cp1 labels lazy", '  const STREET_LABELS = v49LazyList("d-STREET_LABELS");', '  const STREET_LABELS = cp1LazyList("d-STREET_LABELS");')
log.append("cp1: date formatter made once, school names cleaned once, borders read when needed, roads unpacked in a worker")

CP1_JS = r'''
  // Master fix Checkpoint 1: unpack the road data in the background once the first screen has drawn. When it
  // arrives, the map drawing is made again only if a map is on screen; the bus routes along real roads are
  // made the next time the Map tab opens (not while someone is on another screen).
  (() => {
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1));
    let stale = false;
    const mapOpen = () => S.tab === "bus" || !!document.querySelector("#view canvas");
    const routes = () => { stale = false; try { lvApply.sig = null; lvApply(); } catch (_) { /* no school picked yet */ } };
    // The route building takes a moment on a slow phone, so it waits for a quiet moment after the Map has opened
    // (families' maps show no buses, so nothing on screen changes). Routes are kept on the phone after the first time.
    let queued = false;
    const routesSoon = () => { if (queued) return; queued = true; setTimeout(() => idle(() => { queued = false; if (stale) routes(); }, { timeout: 15000 }), 4000); };
    setTimeout(() => idle(() => { cp1Data("d-OSM_ROADS"); cp1Data("d-STREET_LABELS"); }, { timeout: 4000 }), 1500);
    // The live map library is unpacked (in a worker) a little later, so the Map tab opens without waiting for it.
    setTimeout(() => idle(() => { cp1Url("vendor-maplibre").catch(() => {}); cp1Url("vendor-maplibre-worker").catch(() => {}); }, { timeout: 8000 }), 3000);
    window.addEventListener("cp1-data", (e) => {
      for (const k of Object.keys(MAP_CACHE)) delete MAP_CACHE[k];
      if (e.detail === "d-OSM_ROADS") stale = true;
      if (!mapOpen()) return;
      if (stale) routesSoon();
      try { render(); } catch (_) { /* not signed in yet */ }
    });
    const cp1R0 = render;
    render = function () { if (stale && S.tab === "bus") routesSoon(); return cp1R0.apply(this, arguments); };
  })();
'''
rep("cp1 JS", '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;', CP1_JS + '  const h = (location.hash || "").slice(1);\n  if (views[h]) S.tab = h;')

# ---- 4. School matching: look only at schools in the same parish (was every school for every row) ----
rep("cp1 school pool", '    Object.entries(CONFIRMED).forEach(([pc, rows]) => rows.forEach(([g, name, lat, lng, low]) => {',
    '    // Master fix Checkpoint 1: the schools of each parish, gathered once (original order kept).\n'
    '    const CP1_POOL = new Map(); SCHOOLS.forEach((x, i) => { if (x.confirmed) return; const a = CP1_POOL.get(x.parish) || []; a.push(x); CP1_POOL.set(x.parish, a); });\n'
    '    const CP1_IDX = new Map(SCHOOLS.map((x, i) => [x, i]));\n'
    '    const cp1Pool = (pc) => (pc === "KGN" || pc === "STA") ? [...(CP1_POOL.get("KGN") || []), ...(CP1_POOL.get("STA") || [])].sort((a, b) => CP1_IDX.get(a) - CP1_IDX.get(b)) : (CP1_POOL.get(pc) || []);\n'
    '    Object.entries(CONFIRMED).forEach(([pc, rows]) => rows.forEach(([g, name, lat, lng, low]) => {')
rep("cp1 school pool use", '      const same = SCHOOLS.filter((x) => sameArea(x.parish, pc) && !x.dupOf && !x.confirmed',
    '      const same = cp1Pool(pc).filter((x) => sameArea(x.parish, pc) && !x.dupOf && !x.confirmed')

# ---- 5. Scroll: the top bar class changes once per frame at most, and only when it needs to ----
rep("cp1 scroll 1", '  function onScroll() { $("#navbar").classList.toggle("scrolled", window.scrollY > 38); }',
    '  let cp1NavEl = null, cp1NavOn = null, cp1NavRaf = 0; // master fix Checkpoint 1: once per frame, only on change\n'
    '  function onScroll() { if (cp1NavRaf) return; cp1NavRaf = requestAnimationFrame(() => { cp1NavRaf = 0; const on = window.scrollY > 38; if (on === cp1NavOn) return; cp1NavOn = on; (cp1NavEl = cp1NavEl || $("#navbar")).classList.toggle("scrolled", on); }); }')
rep("cp1 scroll 2", '  const onScroll = () => nav.classList.toggle("v14-scrolled", window.scrollY > 4);',
    '  let cp1On = null, cp1Raf = 0; // master fix Checkpoint 1: once per frame, only on change\n'
    '  const onScroll = () => { if (cp1Raf) return; cp1Raf = requestAnimationFrame(() => { cp1Raf = 0; const on = window.scrollY > 4; if (on !== cp1On) { cp1On = on; nav.classList.toggle("v14-scrolled", on); } }); };')

# ---- 6. The bundled map and PDF libraries are packed too, and unpacked (off the main thread) only when used ----
for _cp1_v in ("vendor-maplibre", "vendor-maplibre-worker", "vendor-pdfjs", "vendor-pdfjs-worker"):
    _o = f'<script type="text/plain" id="{_cp1_v}">'
    _i = html.find(_o)
    if _i < 0:
        fail(f"[cp1] no {_cp1_v} block")
    _j = _i + len(_o); _k = html.index("</script>", _j)
    _raw = html[_j:_k].encode("utf-8")
    _packed = _cp1_b64.b64encode(_cp1_gz.compress(_raw, 9, mtime=0)).decode("ascii")
    html = html[:_i] + f'<script type="application/octet-stream" id="{_cp1_v}" data-packed="gzip-base64">' + _packed + html[_k:]
    log.append(f"cp1: {_cp1_v} packed {len(_raw):,} -> {len(_packed):,} characters")

# A text version of the unpacking worker, for the libraries (the road version above returns numbers).
rep("cp1 text unpack", "  const cp1Now = (id) => CP1_DATA[id] || null;",
    "  const cp1Now = (id) => CP1_DATA[id] || null;\n"
    "  const CP1_TEXT = {};\n"
    "  function cp1Text(id) {\n"
    "    if (CP1_TEXT[id]) return CP1_TEXT[id];\n"
    "    const el = document.getElementById(id);\n"
    "    if (!el || el.dataset.packed !== \"gzip-base64\") return (CP1_TEXT[id] = Promise.resolve(el ? el.textContent : \"\"));\n"
    "    return (CP1_TEXT[id] = new Promise((ok, bad) => {\n"
    "      const src = \"onmessage = async (e) => { try { const bin = Uint8Array.from(atob(e.data), (c) => c.charCodeAt(0)); const ds = new DecompressionStream('gzip'); const w = ds.writable.getWriter(); w.write(bin); w.close(); postMessage(await new Response(ds.readable).text()); } catch (err) { postMessage(null); } };\";\n"
    "      const url = URL.createObjectURL(new Blob([src], { type: \"text/javascript\" }));\n"
    "      const wk = new Worker(url);\n"
    "      wk.onmessage = (e) => { wk.terminate(); URL.revokeObjectURL(url); if (e.data == null) { CP1_TEXT[id] = null; bad(new Error(\"unpack\")); } else ok(e.data); };\n"
    "      wk.onerror = () => { wk.terminate(); CP1_TEXT[id] = null; bad(new Error(\"unpack\")); };\n"
    "      wk.postMessage(el.textContent);\n"
    "    }));\n"
    "  }\n"
    "  const CP1_URL = {};\n"
    "  const cp1Url = (id, type) => CP1_URL[id] || (CP1_URL[id] = cp1Text(id).then((t) => URL.createObjectURL(new Blob([t], { type: type || \"text/javascript\" })), (err) => { delete CP1_URL[id]; throw err; }));")
rep("cp1 pdfjs loader",
    '''      const blobUrl = (id) => URL.createObjectURL(new Blob([document.getElementById(id).textContent], { type: "text/javascript" }));
      const sc = document.createElement("script"); sc.src = blobUrl("vendor-pdfjs"); // bundled pdf.js 3.11.174, no CDN
      sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = blobUrl("vendor-pdfjs-worker"); ok(window.pdfjsLib); };
      sc.onerror = () => { pdfjsReady = null; bad(new Error("pdf")); }; document.head.appendChild(sc);''',
    '''      // bundled pdf.js 3.11.174, no CDN; packed in the page and unpacked when first needed (master fix Checkpoint 1)
      Promise.all([cp1Url("vendor-pdfjs"), cp1Url("vendor-pdfjs-worker")]).then(([lib, worker]) => {
        const sc = document.createElement("script"); sc.src = lib;
        sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = worker; ok(window.pdfjsLib); };
        sc.onerror = () => { pdfjsReady = null; bad(new Error("pdf")); }; document.head.appendChild(sc);
      }, () => { pdfjsReady = null; bad(new Error("pdf")); });''')
rep("cp1 maplibre loader",
    '''        const url = (id, type) => URL.createObjectURL(new Blob([document.getElementById(id).textContent], { type }));
        V33.ml = await import(url("vendor-maplibre", "text/javascript"));
        V33.ml.setWorkerUrl(url("vendor-maplibre-worker", "text/javascript"));''',
    '''        // Packed in the page, unpacked off the main thread when the live map first opens (master fix Checkpoint 1).
        const [libUrl, workerUrl] = await Promise.all([cp1Url("vendor-maplibre"), cp1Url("vendor-maplibre-worker")]);
        V33.ml = await import(libUrl);
        V33.ml.setWorkerUrl(workerUrl);''')

# ---- 7. The rest of the school matching, per parish too ----
rep("cp1 school num",
    '      const num = Math.max(0, ...SCHOOLS.filter((x) => x.parish === pc).map((x) => x.num || 0)) + 1;\n'
    '      SCHOOLS.push({ id: `${pc}-${num}`, num, parish: pc, type, category, name, town: "", private: !!priv, ...at });',
    '      if (!cp1Pool.max) { cp1Pool.max = new Map(); SCHOOLS.forEach((x) => cp1Pool.max.set(x.parish, Math.max(cp1Pool.max.get(x.parish) || 0, x.num || 0))); }\n'
    '      const num = (cp1Pool.max.get(pc) || 0) + 1; cp1Pool.max.set(pc, num); // same number as before, without scanning every school\n'
    '      SCHOOLS.push({ id: `${pc}-${num}`, num, parish: pc, type, category, name, town: "", private: !!priv, ...at });')
rep("cp1 leftover pool",
    '      const m = mine.find((c) => sameArea(c.parish, x.parish) && near(c, x)',
    '      const m = cp1Mine(x.parish).find((c) => sameArea(c.parish, x.parish) && near(c, x)')
rep("cp1 leftover pool def",
    '    const mine = SCHOOLS.filter((x) => x.confirmed && CONFIRMED[x.parish]);\n',
    '    const mine = SCHOOLS.filter((x) => x.confirmed && CONFIRMED[x.parish]);\n'
    '    // Master fix Checkpoint 1: the confirmed schools of each parish (Kingston and St. Andrew together), in the same order.\n'
    '    const CP1_MINE = new Map(); mine.forEach((c) => { const k = c.parish === "KGN" || c.parish === "STA" ? "KS" : c.parish; (CP1_MINE.get(k) || CP1_MINE.set(k, []).get(k)).push(c); });\n'
    '    const cp1Mine = (pc) => CP1_MINE.get(pc === "KGN" || pc === "STA" ? "KS" : pc) || [];\n')

# ---- 8. The highway pieces outside the loaded parishes: worked out when a map first needs them ----
rep("cp1 NE lazy start", '  const NE_OUTSIDE = (() => {\n    const inside = (lng, lat, ring) => {',
    '  let CP1_NE = null; // master fix Checkpoint 1: made when a map first draws, not at start-up\n'
    '  const cp1NeOutside = () => CP1_NE || (CP1_NE = (() => {\n    const inside = (lng, lat, ring) => {')
rep("cp1 NE lazy end", '      if (piece.length >= 4) out.push([cls, name, piece]);\n    }\n    return out;\n  })();\n  const PARISH_ISO',
    '      if (piece.length >= 4) out.push([cls, name, piece]);\n    }\n    return out;\n  })());\n  const PARISH_ISO')
rep("cp1 NE use 1", '      ...NE_OUTSIDE.map(([cls, name, flat])', '      ...cp1NeOutside().map(([cls, name, flat])')
rep("cp1 NE use 2", '    const shields = NE_OUTSIDE.filter(', '    const shields = cp1NeOutside().filter(')

# ---- 9. Blur only on the main frame (tab bar, top bar, an open sheet, the Helm AI message box) ----
_cp1_css = open(os.path.join(PARTS, "cp1.css"), encoding="utf-8").read()
if "</style" in _cp1_css.lower():
    fail("[cp1] cp1.css closes its own tag")
rep("cp1 CSS", "\n</style>\n\n<header", "\n" + _cp1_css + "</style>\n\n<header")

# ---- 10. Where each parish's name sits on the live map: worked out here once (same sum as v33Inside) ----
import json as _cp1_json, math as _cp1_math
def _cp1_inside_pt(ring):
    def inside(x, y):
        c = False; j = len(ring) - 1
        for i in range(len(ring)):
            xi, yi = ring[i][0], ring[i][1]; xj, yj = ring[j][0], ring[j][1]
            if (yi > y) != (yj > y) and x < ((xj - xi) * (y - yi)) / (yj - yi) + xi: c = not c
            j = i
        return c
    xs = [p[0] for p in ring]; ys = [p[1] for p in ring]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    best, bd = None, -1
    for i in range(1, 20):
        for j in range(1, 20):
            x = x0 + ((x1 - x0) * i) / 20; y = y0 + ((y1 - y0) * j) / 20
            if not inside(x, y): continue
            d = float("inf"); m = len(ring) - 1
            for k in range(len(ring)):
                ax, ay = ring[m][0], ring[m][1]; bx, by = ring[k][0], ring[k][1]
                dx, dy = bx - ax, by - ay; l = dx * dx + dy * dy or 1
                t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / l))
                d = min(d, _cp1_math.hypot(x - ax - t * dx, y - ay - t * dy)); m = k
            if d > bd: bd, best = d, [x, y]
    return best
_o = '<script type="application/json" id="d-JM_GEO">'; _i = html.index(_o) + len(_o)
_geo = _cp1_json.loads(html[_i:html.index("</script>", _i)])
_pts = {}
for _iso, _g in _geo["parishes"].items():
    _ring = max(_g, key=len) if isinstance(_g[0][0], list) else _g
    _pts[_iso] = _cp1_inside_pt(_ring)
rep("cp1 parish points", "      const at = v33Inside(ring);",
    "      const at = CP1_PARISH_AT[iso] || v33Inside(ring); // worked out when the page is built (master fix Checkpoint 1)")
rep("cp1 parish points data", "  function v33Inside(ring) {",
    "  const CP1_PARISH_AT = " + _cp1_json.dumps(_pts, separators=(",", ":")) + ";\n  function v33Inside(ring) {")
log.append("cp1: parish name spots for the live map worked out at build time")

# ---- 11. The offline map's road groups come from the worker (no island-wide sums when the Map opens) ----
rep("cp1 map cache from worker",
    '      const groups = new Map(); // "rank|cell" -> { box, roads }\n      for (const r of roadList()) {',
    r'''      const groups = new Map(); // "rank|cell" -> { box, roads }
      // Master fix Checkpoint 1: each road's box and square were worked out in the worker; same order and result.
      if (CP1_ROADMETA && OSM_ROADS.length) {
        const M = CP1_ROADMETA, items = [];
        OSM_ROADS.forEach(([cls, name, flat], i) => items.push({ r: { cls, name, flat, src: "osm" }, k: M.key[i], b: [M.box[i * 4], M.box[i * 4 + 1], M.box[i * 4 + 2], M.box[i * 4 + 3]] }));
        cp1NeOutside().forEach(([cls, name, flat]) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          for (let i = 0; i < flat.length; i += 2) { const x = X(flat[i]), y = Y(flat[i + 1]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
          items.push({ r: { cls, name, flat, src: "ne" }, k: `${RANK[cls] ?? 4}|${Math.floor((x0 + x1) / 2 / CELL)},${Math.floor((y0 + y1) / 2 / CELL)}`, b: [x0, y0, x1, y1] }); });
        items.sort((a, c) => (RANK[c.r.cls] ?? 4) - (RANK[a.r.cls] ?? 4));
        for (const it of items) { const g = groups.get(it.k) || { box: [Infinity, Infinity, -Infinity, -Infinity], roads: [] };
          g.box = [Math.min(g.box[0], it.b[0]), Math.min(g.box[1], it.b[1]), Math.max(g.box[2], it.b[2]), Math.max(g.box[3], it.b[3])]; g.roads.push(it.r); groups.set(it.k, g); }
      } else for (const r of roadList()) {''')
rep("cp1 spit from worker",
    '      for (const [, , f] of OSM_ROADS || []) {\n        let on = true; for (let i = 0; i < f.length; i += 2) if (!(f[i + 1] < 17.955 && f[i] > -76.86 && f[i] < -76.735)) on = false;',
    '      for (const [ri, [, , f]] of (OSM_ROADS || []).entries()) {\n        let on = true; if (CP1_ROADMETA) on = !!CP1_ROADMETA.spit[ri]; else for (let i = 0; i < f.length; i += 2) if (!(f[i + 1] < 17.955 && f[i] > -76.86 && f[i] < -76.735)) on = false;')
