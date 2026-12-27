#!/usr/bin/env node
// ScholarHelm JA - DEMO ONLY: the demo buses' routes along the real roads (Checkpoint 4).
//
// Builds three route lines along the bundled OpenStreetMap roads of St. Andrew
// (app/public/map/roads-JM-02.json) into the invented demo school's pin (Half Way
// Tree), from three directions, each 4 to 9 km by road. Every point is inside
// St. Andrew, and every line ends at the school pin, so the database's route rules
// accept them. Writes supabase/seed/demo-bus-routes.sql, which demo.sql loads.
//
//   node scripts/build-demo-bus-routes.mjs
//
// The same road maths as the design demo (scripts/demo-parts/live.js, lvBuildRoutes):
// a road graph of the parish, shortest paths from the school, and three far ends
// picked in different directions. The stop times are DEMO values worked out from the
// road distance at 25 km/h; a real school types its own.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCHOOL = { lat: 18.0127, lng: -76.7969 }; // the demo pin in demo.sql (not a real school)
const ISO = 'JM-02';
const roads = JSON.parse(readFileSync(join(ROOT, 'app/public/map', `roads-${ISO}.json`), 'utf8'));
const geo = JSON.parse(readFileSync(join(ROOT, 'app/public/map/jm-geo.json'), 'utf8'));
const g0 = geo.parishes[ISO];
const rings = Array.isArray(g0[0][0]) ? g0 : [g0];

const metres = (aLat, aLng, bLat, bLng) => {
  const k = Math.cos((((aLat + bLat) / 2) * Math.PI) / 180);
  return Math.hypot((bLat - aLat) * 111320, (bLng - aLng) * 111320 * k);
};
function inside(lng, lat) {
  let c = false;
  for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
// Points more than 200 m inside the parish border only, so the database's parish check is safe.
const margin = (lng, lat) => {
  for (const ring of rings) for (let i = 1; i < ring.length; i++) if (metres(lat, lng, ring[i][1], ring[i][0]) < 200) return false;
  return true;
};

// The road graph (points within about 12 m are joined so junctions connect).
const COST = { motorway: 0.8, trunk: 0.85, primary: 0.9, secondary: 0.95, tertiary: 1, minor: 1.35 };
const G = 0.00011, key = new Map(), lat = [], lng = [], adj = [];
const node = (x, y) => { const k = `${Math.round(x / G)},${Math.round(y / G)}`; let i = key.get(k); if (i == null) { i = lat.length; key.set(k, i); lat.push(y); lng.push(x); adj.push([]); } return i; };
for (const [cls, , f] of roads) {
  const c = COST[cls] ?? 1.2; let prev = -1;
  for (let i = 0; i < f.length; i += 2) {
    if (!inside(f[i], f[i + 1]) || metres(f[i + 1], f[i], SCHOOL.lat, SCHOOL.lng) > 12000) { prev = -1; continue; }
    const n = node(f[i], f[i + 1]);
    if (prev >= 0 && prev !== n) { const d = metres(lat[prev], lng[prev], lat[n], lng[n]); adj[prev].push(n, d * c); adj[n].push(prev, d * c); }
    prev = n;
  }
}
// Shortest paths from the road point nearest the school.
let src = -1, sd = Infinity;
for (let i = 0; i < lat.length; i++) { if (adj[i].length < 2) continue; const d = metres(SCHOOL.lat, SCHOOL.lng, lat[i], lng[i]); if (d < sd) { sd = d; src = i; } }
const dist = new Float64Array(lat.length).fill(Infinity), prev = new Int32Array(lat.length).fill(-1), done = new Uint8Array(lat.length);
dist[src] = 0;
const heap = [[0, src]];
const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
while (heap.length) {
  const [d, u] = pop(); if (done[u]) continue; done[u] = 1;
  const a = adj[u]; for (let j = 0; j < a.length; j += 2) { const v = a[j], nd = d + a[j + 1]; if (nd < dist[v]) { dist[v] = nd; prev[v] = u; push([nd, v]); } }
}
// Three far ends, about 120 degrees apart, 4 to 9 km by road, at least 1.5 km from each other.
const picks = [];
for (const want of [20, 140, 260]) {
  let best = -1, score = Infinity;
  for (let i = 0; i < lat.length; i++) {
    const d = dist[i]; if (!(d < Infinity) || d < 4000 || d > 9000 || !margin(lng[i], lat[i])) continue;
    const brg = (Math.atan2((lng[i] - SCHOOL.lng) * Math.cos((SCHOOL.lat * Math.PI) / 180), lat[i] - SCHOOL.lat) * 180) / Math.PI;
    const s = Math.abs(((brg - want + 540) % 360) - 180) * 60 + Math.abs(d - 6000) * 0.2;
    if (s < score && !picks.some((p) => metres(lat[p], lng[p], lat[i], lng[i]) < 1500)) { score = s; best = i; }
  }
  if (best < 0) throw new Error(`No far end found towards ${want} degrees`);
  picks.push(best);
}
const r5 = (x) => Math.round(x * 1e5) / 1e5;
const routes = picks.map((far) => {
  const path = [];
  for (let u = far; u >= 0; u = prev[u]) path.push([r5(lat[u]), r5(lng[u])]);
  if (sd > 25) path.push([SCHOOL.lat, SCHOOL.lng]);
  const cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + metres(path[i - 1][0], path[i - 1][1], path[i][0], path[i][1]));
  const len = cum[cum.length - 1];
  // Four stops along the way to school (0, 28, 52 and 76 per cent of the way), and the minutes from each to school at 25 km/h.
  const stops = [0, 0.28, 0.52, 0.76].map((f) => { let i = 0; while (i < cum.length - 1 && cum[i] < len * f) i++; return { lat: path[i][0], lng: path[i][1], toSchool: Math.max(1, Math.round((len - cum[i]) / (25000 / 60))) }; });
  return { path, stops, len };
});

const time = (base, mins) => { const [h, m] = base.split(':').map(Number); const t = h * 60 + m + mins; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
const sql = [
  '-- ScholarHelm JA - DEMO ONLY. Generated by scripts/build-demo-bus-routes.mjs: do not edit by hand.',
  '-- The demo buses\' route lines along the real OpenStreetMap roads of St. Andrew into the invented',
  '-- demo school pin (Half Way Tree), and an afternoon (dismissal) route for each bus. Stop times are',
  '-- DEMO values from the road distance at 25 km/h. Roads (c) OpenStreetMap contributors (ODbL).',
  '-- Loaded by demo.sql (inside its transaction, so pg_temp.u is there).',
  'do $$',
  'declare s uuid := pg_temp.u(\'school\');',
  'begin',
];
routes.forEach((r, n) => {
  const k = n + 1;
  sql.push(`  -- Bus ${k}: ${(r.len / 1000).toFixed(1)} km by road.`);
  sql.push(`  update public.bus_routes set path = '${JSON.stringify(r.path)}'::jsonb where id = pg_temp.u('route${k}');`);
  r.stops.forEach((st, j) => {
    sql.push(`  update public.route_stops set lat = ${st.lat}, lng = ${st.lng}, planned_time = '${time('07:20', -st.toSchool)}' where id = pg_temp.u('stop${k}-${j + 1}');`);
  });
  sql.push(`  insert into public.bus_routes (id, school_id, bus_id, name, direction, run_starts, run_ends, path)`);
  sql.push(`  values (pg_temp.u('aroute${k}'), s, pg_temp.u('bus${k}'), 'Route ${k} (afternoon)', 'from_school', '15:15', '16:15', '${JSON.stringify([...r.path].reverse())}'::jsonb);`);
  sql.push(`  insert into public.route_stops (id, school_id, route_id, seq, name, lat, lng, planned_time)`);
  sql.push(`  values (pg_temp.u('astop${k}-gate'), s, pg_temp.u('aroute${k}'), 1, 'Demo High School gate', ${SCHOOL.lat}, ${SCHOOL.lng}, '15:15');`);
  [...r.stops].reverse().forEach((st, j) => {
    const orig = r.stops.length - j;
    sql.push(`  insert into public.route_stops (id, school_id, route_id, seq, name, lat, lng, planned_time)`);
    sql.push(`  select pg_temp.u('astop${k}-${orig}'), s, pg_temp.u('aroute${k}'), ${j + 2}, name, ${st.lat}, ${st.lng}, '${time('15:15', st.toSchool)}' from public.route_stops where id = pg_temp.u('stop${k}-${orig}');`);
  });
  sql.push(`  insert into public.route_riders (school_id, route_id, student_id, stop_id)`);
  sql.push(`  select s, pg_temp.u('aroute${k}'), rr.student_id, pg_temp.u('astop${k}-' || (select seq from public.route_stops where id = rr.stop_id))`);
  sql.push(`    from public.route_riders rr where rr.route_id = pg_temp.u('route${k}');`);
});
sql.push('end;', '$$;', '');
writeFileSync(join(ROOT, 'supabase/seed/demo-bus-routes.sql'), sql.join('\n'));
console.log('Wrote supabase/seed/demo-bus-routes.sql:', routes.map((r) => `${(r.len / 1000).toFixed(1)} km, ${r.path.length} points`).join('; '));
