// What the school admin's Buses screens read from the server
// (admin_school_bus_list, admin_route), and the plain-word helpers they share.
// No secret, secret hash or child's name ever comes back from these.
import type { LL } from '../../../lib/busMath';
import { distanceM, liveMs } from '../../../lib/busMath';
import { supabaseBase } from '../../../lib/supabase';
import { t, tn } from '../../../lib/i18n';
import { cleanStopName } from '../../../lib/stopName';

export interface AdminTracker { id: string; label: string; created_at: string; last_report_at: string | null; locked: boolean }
export interface AdminRouteRow {
  id: string; name: string; direction: 'to_school' | 'from_school'; run_starts: string | null; run_ends: string | null;
  stop_count: number; has_path: boolean;
}
export interface AdminBus {
  id: string; name: string; plate_number: string | null; capacity: number | null; active: boolean;
  tracker: AdminTracker | null; position_at: string | null; routes: AdminRouteRow[];
}
export interface AdminBusList {
  school: { id: string; name: string; parish: string; lat: number | null; lng: number | null };
  tracking_on: boolean;
  live_minutes: number;
  buses: AdminBus[];
}
export interface RouteProblem { rule: string; message: string }
export interface AdminStop { id?: string; seq?: number; name: string; lat: number; lng: number; planned_time: string | null; in_use?: boolean }
export interface AdminRoute {
  id: string; bus_id: string; name: string; direction: 'to_school' | 'from_school'; run_starts: string | null; run_ends: string | null;
  active: boolean; path: LL[] | null; cross_parish: boolean; stops: AdminStop[];
  readiness: { ready: boolean; status: string; problems: RouteProblem[] };
}
/** A one-time secret, straight after Add tracker or Replace secret. Kept in memory only, never saved. */
export interface OneTimeSecret { tracker_id: string; secret: string; bus_id: string; label: string }

export type BusStatus = 'live' | 'seen' | 'waiting' | 'none' | 'locked' | 'retired' | 'off';

/** Live / Last seen N min ago / No tracker / Locked, from the bus row, the school's Live minutes and its switch. */
export function busStatus(bus: AdminBus, liveMinutes: number, trackingOn: boolean, now = Date.now()): { status: BusStatus; text: string } {
  if (!bus.active) return { status: 'retired', text: t('ba.statusRetired') };
  if (!bus.tracker) return { status: 'none', text: t('ba.statusNoTracker') };
  if (bus.tracker.locked) return { status: 'locked', text: t('ba.statusLocked') };
  if (!trackingOn) return { status: 'off', text: t('ba.statusOff') };
  const at = bus.position_at ?? bus.tracker.last_report_at;
  const ts = at ? Date.parse(at) : NaN;
  if (!Number.isFinite(ts)) return { status: 'waiting', text: t('ba.statusNoReport') };
  const age = Math.max(0, now - ts);
  if (age < liveMs(liveMinutes)) return { status: 'live', text: t('ba.statusLive') };
  const min = Math.floor(age / 60_000);
  if (min < 60) return { status: 'seen', text: t('ba.statusSeen', { n: min }) };
  if (min < 24 * 60) return { status: 'seen', text: t('ba.statusSeenHr', { n: Math.floor(min / 60) }) };
  return { status: 'seen', text: t('ba.statusSeenOld') };
}

/** "Route 9 (morning) · 4 stops" style lines for a bus row. */
export function routeSummary(routes: AdminRouteRow[]): string {
  if (routes.length === 0) return t('ba.noRoute');
  return routes.map((r) => r.name).join(' · ');
}

export function stopsLabel(n: number): string {
  return tn('ba.stops', n);
}

/** The web address every tracker sends to. */
export function trackerAddress(base = supabaseBase): string {
  return `${base.replace(/\/$/, '')}/functions/v1/bus-tracker`;
}

/**
 * The road line as saved: the school end joined to the school pin (the
 * server refuses a line that does not end within 300 m of the school).
 * to_school: the line ends at school; from_school: it starts there.
 */
export function withSchoolEnd(path: LL[], school: LL, direction: 'to_school' | 'from_school'): LL[] {
  if (path.length === 0) return [];
  const near = (p: LL | undefined) => p != null && distanceM(p, school) <= 30;
  if (direction === 'to_school') return near(path[path.length - 1]) ? path : [...path, school];
  return near(path[0]) ? path : [school, ...path];
}

/** "07:30:00" to "07:30" for a time box; "" when none. */
export function timeBox(v: string | null | undefined): string {
  const m = /^(\d{2}):(\d{2})/.exec(v ?? '');
  return m ? `${m[1]}:${m[2]}` : '';
}

/** Problems with the route form before it is sent, or null when it can be saved. */
export function routeFormProblem(f: { name: string; stops: { name: string }[]; run_starts: string; run_ends: string }): string | null {
  if (!f.name.trim()) return t('ba.needsName');
  if (f.stops.length === 0) return t('ba.needsStops');
  // Checkpoint 6: every stop needs a readable name once it is tidied (cleanStopName).
  const unnamed = f.stops.findIndex((s) => !cleanStopName(s.name));
  if (unnamed >= 0) return t('ba.stopNeedsName', { n: unnamed + 1 });
  if (Boolean(f.run_starts) !== Boolean(f.run_ends) || (f.run_starts && f.run_ends && f.run_ends <= f.run_starts)) return t('ba.needsTimes');
  return null;
}
