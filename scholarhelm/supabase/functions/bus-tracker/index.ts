// ScholarHelm JA - `bus-tracker` Edge Function (Checkpoint 4, 27 December 2026).
// Hardware GPS trackers on the school buses send their position here. They
// replace the Bus Driver role (owner, final locked design prompt).
//
// A tracker sends, over HTTPS, a POST with a JSON body:
//   { "tracker_id": "<uuid>", "lat": 18.0127, "lng": -76.7969,
//     "heading": 180, "speed": 25, "recorded_at": "2026-12-27T15:20:05Z" }
// and its secret in the header  Authorization: Tracker <64 hex characters>
// (heading in degrees 0-360, speed in km/h, recorded_at optional: the
// tracker's own GPS time; the server time is used when it is missing).
//
// The school admin registers the tracker in the app (Bus settings) and is
// shown the secret once. The database keeps only its SHA-256. This function
// holds no secret of its own beyond the project's service key, which the
// platform gives it and which never leaves the server. The database checks
// the secret, the rate limit (one report every 3 seconds, 10 wrong secrets
// in 15 minutes stop the tracker id) and that the point is on Jamaica.
// [Owner to fill in: tracker brand/format] If the chosen tracker cannot send
// this JSON, a small adapter for its format goes here, before trackerArgs.
import { preflight, readJson, reply, rpc } from '../_shared/http.ts';
import { trackerArgs } from '../_shared/trackerargs.ts';


const STATUS: Record<string, number> = { not_allowed: 401, rate_limited: 429, outside_jamaica: 422, bad_time: 422 };

async function handle(req: Request): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const body = await readJson(req, 1024);
  if (!body) return reply(req, 400, { error: 'invalid_input' });
  const args = trackerArgs(body, req.headers.get('authorization'));
  if (!args) return reply(req, 400, { error: 'invalid_input' });
  const r = await rpc<{ ok?: boolean; stored?: boolean; error?: string }>('tracker_report', args, 'service');
  if (!r.ok) {
    if (r.status === 429 || r.code === 'rate_limited') return reply(req, 429, { error: 'rate_limited' });
    return reply(req, 500, { error: 'error' });
  }
  const out = r.data ?? {};
  if (out.error) return reply(req, STATUS[out.error] ?? 400, { error: out.error });
  return reply(req, 200, { ok: true, stored: out.stored ?? false });
}

Deno.serve((req) => handle(req).catch(() => reply(req, 500, { error: 'error' })));
