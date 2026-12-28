// ScholarHelm JA - `bus-tracker` Edge Function (Checkpoint 4, 27 December 2026;
// brand-neutral since the owner's answer 3, 28 December 2026).
// Hardware GPS trackers on the school buses send their position here. They
// replace the Bus Driver role (owner, final locked design prompt).
//
// A tracker sends, over HTTPS, a POST with a JSON body (or the same fields
// as a form, application/x-www-form-urlencoded):
//   { "tracker_id": "<uuid>", "lat": 18.0127, "lng": -76.7969,
//     "heading": 180, "speed": 25, "recorded_at": "2026-12-27T15:20:05Z" }
// and its secret in the header  Authorization: Tracker <64 hex characters>
// (or X-Tracker-Secret: <64 hex characters> when it can't set Authorization).
// heading in degrees 0-360, speed in km/h, recorded_at optional (the
// tracker's own GPS time, ISO or Unix seconds; the server time is used when
// it is missing), accuracy optional (metres). Common other names are
// accepted too: latitude/longitude, lon, course/bearing, speed_kmh,
// speed_knots, speed with speed_unit (kmh, knots, mph, m/s), timestamp.
// A bus_id may be sent but is never authority (decision 237): the tracker's
// own registered bus is used and a different bus_id is ignored.
// The full guide for installers is docs/BUS-TRACKER-SETUP.md.
//
// The school admin registers the tracker in the app (More, Bus settings,
// Buses) and is shown the secret once. The database keeps only its SHA-256.
// This function holds no secret of its own beyond the project's service key,
// which the platform gives it and which never leaves the server. The
// database checks the secret, the rate limit (one report every 3 seconds,
// 10 wrong secrets in 15 minutes stop the tracker id), the school's Bus
// tracking switch and that the point is on Jamaica.
import { preflight, reply, rpc } from '../_shared/http.ts';
import { normaliseReport, parseTrackerBody, trackerArgs, trackerAuth, trackerExtras } from '../_shared/trackerargs.ts';


const STATUS: Record<string, number> = { not_allowed: 401, tracking_off: 403, rate_limited: 429, outside_jamaica: 422, bad_time: 422 };
const MAX_BYTES = 2048;

async function handle(req: Request): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const len = Number(req.headers.get('content-length') ?? 'NaN');
  if (!Number.isFinite(len) || len > MAX_BYTES) return reply(req, 400, { error: 'invalid_input' });
  const text = await req.text();
  if (text.length > MAX_BYTES) return reply(req, 400, { error: 'invalid_input' });
  const body = parseTrackerBody(text, req.headers.get('content-type'));
  const norm = body ? normaliseReport(body) : null;
  const extras = body ? trackerExtras(body) : null;
  const args = norm ? trackerArgs(norm, trackerAuth(req.headers.get('authorization'), req.headers.get('x-tracker-secret'))) : null;
  if (!args || !extras) return reply(req, 400, { error: 'invalid_input' });
  const r = await rpc<{ ok?: boolean; stored?: boolean; error?: string; bus_id_ignored?: boolean }>('tracker_report_ingest', { ...args, ...extras }, 'service');
  if (!r.ok) {
    if (r.status === 429 || r.code === 'rate_limited') return reply(req, 429, { error: 'rate_limited' });
    return reply(req, 500, { error: 'error' });
  }
  const out = r.data ?? {};
  if (out.error) return reply(req, STATUS[out.error] ?? 400, { error: out.error });
  return reply(req, 200, { ok: true, stored: out.stored ?? false, bus_id_ignored: out.bus_id_ignored ?? false });
}

Deno.serve((req) => handle(req).catch(() => reply(req, 500, { error: 'error' })));
