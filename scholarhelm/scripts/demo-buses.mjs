#!/usr/bin/env node
// DEMO ONLY - moves the demo school's buses along their real route lines so
// the Live Map has something to show (Checkpoint 4, 27 December 2026).
//
// This is not part of the app and never runs in production: it calls the
// server-only function demo_bus_position, which refuses any school that is
// not marked as a demo school and refuses to run while the app is in live
// mode. Real buses report through their GPS trackers (supabase/functions/bus-tracker).
//
// Run from scholarhelm/ against the local Supabase:
//   node scripts/demo-buses.mjs            keep moving every 4 seconds
//   node scripts/demo-buses.mjs --once     one step (used by the tests)
//   node scripts/demo-buses.mjs --at 0.5   put each bus half way along its line
//
// The local service key is read from `supabase status`; nothing is stored.
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const once = args.includes('--once') || args.includes('--at');
const atArg = args.includes('--at') ? Number(args[args.indexOf('--at') + 1]) : null;
const SPEED_KMH = 25; // DEMO: an ordinary town speed, not a measured one.

function localKeys() {
  let s = { API_URL: process.env.API_URL, SERVICE_ROLE_KEY: process.env.SERVICE_ROLE_KEY };
  if (!s.API_URL || !s.SERVICE_ROLE_KEY) {
    // SUPABASE_BIN may be a command with words, e.g. "npx --yes supabase@3.5.0" (CI).
    const [cmd, ...pre] = (process.env.SUPABASE_BIN || 'supabase').trim().split(/\s+/);
    const out = execFileSync(cmd, [...pre, 'status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    s = JSON.parse(out.slice(out.indexOf('{')));
  }
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(s.API_URL)) throw new Error('demo-buses only runs against a local Supabase');
  return { url: s.API_URL, key: s.SERVICE_ROLE_KEY };
}

const { url, key } = localKeys();
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

async function get(path) {
  const r = await fetch(`${url}/rest/v1/${path}`, { headers });
  if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
  return r.json();
}

const R = 6371000, rad = Math.PI / 180;
const dist = (a, b) => {
  const dLat = (b[0] - a[0]) * rad, dLng = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
const bearing = (a, b) => {
  const y = Math.sin((b[1] - a[1]) * rad) * Math.cos(b[0] * rad);
  const x = Math.cos(a[0] * rad) * Math.sin(b[0] * rad) - Math.sin(a[0] * rad) * Math.cos(b[0] * rad) * Math.cos((b[1] - a[1]) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
};
function pointAt(path, metres) {
  for (let i = 1; i < path.length; i++) {
    const d = dist(path[i - 1], path[i]);
    if (metres <= d || i === path.length - 1) {
      const t = d ? Math.min(1, metres / d) : 0;
      return { lat: path[i - 1][0] + (path[i][0] - path[i - 1][0]) * t, lng: path[i - 1][1] + (path[i][1] - path[i - 1][1]) * t,
               heading: bearing(path[i - 1], path[i]) };
    }
    metres -= d;
  }
  return { lat: path[0][0], lng: path[0][1], heading: 0 };
}

const schools = await get('schools?select=id&is_demo=eq.true');
if (!schools.length) { console.log('No demo school is loaded (./scripts/load-demo.sh).'); process.exit(0); }
const ids = schools.map((s) => s.id).join(',');
// The afternoon (school dismissal) line of each demo bus: from the school to the stops.
const routes = await get(`bus_routes?select=bus_id,name,path,direction&school_id=in.(${ids})&direction=eq.from_school&path=not.is.null`);
const lines = routes.map((r) => {
  let total = 0;
  for (let i = 1; i < r.path.length; i++) total += dist(r.path[i - 1], r.path[i]);
  return { ...r, total };
});
console.log(`DEMO: moving ${lines.length} demo buses along their route lines (not real buses).`);

const started = Date.now();
async function step() {
  for (const [i, l] of lines.entries()) {
    // Each bus starts at a different point so they are spread along their lines.
    const travelled = atArg !== null ? atArg * l.total
      : ((Date.now() - started) / 3600_000 * SPEED_KMH * 1000 + l.total * (0.15 + 0.3 * i)) % l.total;
    const p = pointAt(l.path, travelled);
    const r = await fetch(`${url}/rest/v1/rpc/demo_bus_position`, { method: 'POST', headers,
      body: JSON.stringify({ p_bus_id: l.bus_id, p_lat: +p.lat.toFixed(6), p_lng: +p.lng.toFixed(6), p_heading: Math.round(p.heading), p_speed: SPEED_KMH }) });
    if (!r.ok) console.log(`DEMO: ${l.name}: ${r.status} ${await r.text()}`);
  }
}
await step();
if (!once) setInterval(step, 4000);
