// bus-tracker › the request checks that need no server (shared so Deno tests can import them).
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SECRET = /^Tracker ([0-9a-f]{64})$/;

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

