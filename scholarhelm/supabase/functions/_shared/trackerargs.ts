// bus-tracker › the request checks that need no server (shared so Deno tests can import them).
//
// Brand-neutral (owner's answer 3, 28 December 2026): any GPS tracker that
// can send an HTTPS POST with a JSON or a form body can report. The common
// field names trackers use are accepted (parseTrackerBody, normaliseReport),
// then checked here exactly as before (trackerArgs). The tracker is always
// identified by its own registered id and secret (decision 237); a bus_id in
// the body is passed on only to be compared with the tracker's own bus.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SECRET = /^Tracker ([0-9a-f]{64})$/;
const HEX64 = /^[0-9a-f]{64}$/;

export const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Checks the body's shape and turns it into the database function's arguments, or null. */
export function trackerArgs(body: Record<string, unknown>, auth: string | null): Record<string, unknown> | null {
  const m = SECRET.exec(auth ?? '');
  const id = String(body.tracker_id ?? '');
  const lat = num(body.lat), lng = num(body.lng);
  if (!m || !UUID.test(id) || lat === null || lng === null) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  const heading = body.heading == null ? null : num(body.heading);
  const speed = body.speed == null ? null : num(body.speed);
  if ((body.heading != null && (heading === null || heading < 0 || heading > 360))
      || (body.speed != null && (speed === null || speed < 0 || speed > 150))) return null;
  let at: string | null = null;
  if (body.recorded_at != null) {
    const t = Date.parse(String(body.recorded_at));
    if (!Number.isFinite(t)) return null;
    at = new Date(t).toISOString();
  }
  return { p_tracker_id: id, p_secret: m[1], p_lat: lat, p_lng: lng, p_heading: heading, p_speed: speed, p_recorded_at: at };
}

/** The secret: "Authorization: Tracker <secret>", or "X-Tracker-Secret: <secret>" for trackers that can't set Authorization. */
export function trackerAuth(authorization: string | null, xSecret: string | null): string | null {
  if (authorization && SECRET.test(authorization)) return authorization;
  const x = (xSecret ?? '').trim().toLowerCase();
  return HEX64.test(x) ? `Tracker ${x}` : authorization;
}

const NUMBER = /^-?\d+(\.\d+)?$/;

/**
 * The body as an object: JSON (application/json, or no type) or a form
 * (application/x-www-form-urlencoded). Form values that are plain numbers
 * become numbers. Null when it is neither or not an object.
 */
export function parseTrackerBody(text: string, contentType: string | null): Record<string, unknown> | null {
  const type = (contentType ?? '').split(';')[0].trim().toLowerCase();
  if (type === 'application/x-www-form-urlencoded') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of new URLSearchParams(text)) {
      if (k in out) return null; // a field sent twice is refused, not guessed
      out[k] = NUMBER.test(v) ? Number(v) : v;
    }
    return out;
  }
  if (type !== '' && type !== 'application/json' && type !== 'text/plain') return null;
  try {
    const v = JSON.parse(text);
    return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

/** Field names other trackers use for the same thing (the first one present wins; two different spellings at once are refused). */
const ALIASES: Record<string, string[]> = {
  tracker_id: ['tracker_id', 'id', 'device_id'],
  lat: ['lat', 'latitude'],
  lng: ['lng', 'lon', 'long', 'longitude'],
  heading: ['heading', 'course', 'bearing'],
  recorded_at: ['recorded_at', 'timestamp', 'time', 'fix_time'],
};

/** Speed units a tracker may name in speed_unit (or units). Everything is stored in km/h. */
const TO_KMH: Record<string, number> = {
  kmh: 1, 'km/h': 1, kph: 1, knots: 1.852, knot: 1.852, kn: 1.852, kt: 1.852, mph: 1.609344, ms: 3.6, 'm/s': 3.6, mps: 3.6,
};

/**
 * Maps the common field names onto ours: latitude/longitude, lon, course or
 * bearing, a speed in km/h (speed_kmh, or speed with speed_unit: kmh, knots,
 * mph or m/s; plain speed is km/h), speed_knots, and a time as an ISO date
 * or Unix seconds or milliseconds. Returns the body trackerArgs reads, or
 * null when it is contradictory (for example lat and latitude both sent).
 */
export function normaliseReport(body: Record<string, unknown>): Record<string, unknown> | null {
  const out: Record<string, unknown> = {};
  for (const [key, names] of Object.entries(ALIASES)) {
    const present = names.filter((n) => body[n] != null);
    if (present.length > 1) return null;
    if (present.length === 1) out[key] = body[present[0]];
  }
  // Speed.
  const speeds = ['speed', 'speed_kmh', 'speed_knots'].filter((n) => body[n] != null);
  if (speeds.length > 1) return null;
  if (speeds.length === 1) {
    const raw = body[speeds[0]];
    if (typeof raw !== 'number') return null;
    const unitName = String(body.speed_unit ?? body.units ?? '').trim().toLowerCase();
    let factor = 1;
    if (speeds[0] === 'speed_knots') factor = TO_KMH.knots;
    else if (speeds[0] === 'speed' && unitName) {
      if (!(unitName in TO_KMH)) return null;
      factor = TO_KMH[unitName];
    }
    out.speed = Math.round(raw * factor * 10) / 10;
  }
  // A Unix time (seconds or milliseconds) becomes an ISO date.
  if (typeof out.recorded_at === 'number') {
    const n = out.recorded_at as number;
    if (!Number.isFinite(n) || n <= 0) return null;
    out.recorded_at = new Date(n < 1e12 ? n * 1000 : n).toISOString();
  }
  return out;
}

/**
 * The optional extras: the tracker's accuracy in metres, and whether a bus_id
 * was sent (and, if it is a proper id, which). The database only compares
 * that bus_id with the tracker's own bus and ignores it when they differ.
 */
export function trackerExtras(body: Record<string, unknown>): { p_bus_id: string | null; p_bus_id_sent: boolean; p_accuracy: number | null } | null {
  const sent = body.bus_id != null && body.bus_id !== '';
  const bus = sent ? String(body.bus_id).toLowerCase() : '';
  const acc = body.accuracy == null ? null : num(body.accuracy);
  if (body.accuracy != null && (acc === null || acc < 0 || acc > 5000)) return null;
  return { p_bus_id: UUID.test(bus) ? bus : null, p_bus_id_sent: sent, p_accuracy: acc };
}
