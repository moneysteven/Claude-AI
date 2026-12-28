// bus-tracker › the request checks that need no server (Deno). The secret,
// rate limit and Jamaica bounds are checked in the database (pgTAP test 29).
import { assertEquals } from 'jsr:@std/assert@1.0.13';
import { normaliseReport, parseTrackerBody, trackerArgs, trackerAuth, trackerExtras } from '../_shared/trackerargs.ts';

const ID = '00000000-0000-4000-8000-000000000001';
const KEY = 'Tracker ' + 'ab'.repeat(32); // throwaway test value

Deno.test('bus-tracker › a well-formed report becomes the database arguments', () => {
  const a = trackerArgs({ tracker_id: ID, lat: 18.0127, lng: -76.7969, heading: 90, speed: 25, recorded_at: '2026-12-27T15:20:05Z' }, KEY);
  assertEquals(a, { p_tracker_id: ID, p_secret: 'ab'.repeat(32), p_lat: 18.0127, p_lng: -76.7969, p_heading: 90, p_speed: 25,
                    p_recorded_at: '2026-12-27T15:20:05.000Z' });
  assertEquals(trackerArgs({ tracker_id: ID, lat: 18, lng: -76.8 }, KEY)?.p_heading, null);
});

Deno.test('bus-tracker › bad reports are refused before the database', () => {
  const ok = { tracker_id: ID, lat: 18, lng: -76.8 };
  assertEquals(trackerArgs(ok, null), null, 'no secret');
  assertEquals(trackerArgs(ok, 'Bearer ' + 'ab'.repeat(32)), null, 'wrong scheme');
  assertEquals(trackerArgs(ok, 'Tracker short'), null, 'short secret');
  assertEquals(trackerArgs({ ...ok, tracker_id: 'x' }, KEY), null, 'bad id');
  assertEquals(trackerArgs({ ...ok, lat: '18' }, KEY), null, 'text latitude');
  assertEquals(trackerArgs({ ...ok, lat: 91 }, KEY), null, 'impossible latitude');
  assertEquals(trackerArgs({ ...ok, speed: 400 }, KEY), null, 'impossible speed');
  assertEquals(trackerArgs({ ...ok, heading: -5 }, KEY), null, 'impossible heading');
  assertEquals(trackerArgs({ ...ok, recorded_at: 'soon' }, KEY), null, 'bad time');
});

// Brand-neutral reports (owner's answer 3, 28 December 2026).
const read = (text: string, type: string | null, auth: string | null = KEY) => {
  const b = parseTrackerBody(text, type);
  const n = b ? normaliseReport(b) : null;
  return n ? trackerArgs(n, auth) : null;
};

Deno.test('bus-tracker › a form body works like JSON', () => {
  const a = read(`tracker_id=${ID}&lat=18.0127&lng=-76.7969&heading=90&speed=25`, 'application/x-www-form-urlencoded; charset=utf-8');
  assertEquals(a?.p_lat, 18.0127);
  assertEquals(a?.p_speed, 25);
  assertEquals(parseTrackerBody(`lat=1&lat=2`, 'application/x-www-form-urlencoded'), null, 'a field sent twice');
  assertEquals(parseTrackerBody('<xml/>', 'application/xml'), null, 'other body types');
  assertEquals(parseTrackerBody('[1,2]', 'application/json'), null, 'not an object');
});

Deno.test('bus-tracker › other trackers\' field names are understood', () => {
  const a = read(JSON.stringify({ id: ID, latitude: 18.0127, longitude: -76.7969, course: 45, speed_kmh: 30, timestamp: 1798385000 }), 'application/json');
  assertEquals([a?.p_lat, a?.p_lng, a?.p_heading, a?.p_speed], [18.0127, -76.7969, 45, 30]);
  assertEquals(a?.p_recorded_at, new Date(1798385000 * 1000).toISOString(), 'Unix seconds');
  assertEquals(read(JSON.stringify({ tracker_id: ID, lat: 18, lon: -76.8, bearing: 10, timestamp: 1798385000123 }), null)?.p_recorded_at,
    new Date(1798385000123).toISOString(), 'Unix milliseconds');
});

Deno.test('bus-tracker › speeds in knots, mph and m/s become km/h', () => {
  const base = { tracker_id: ID, lat: 18, lng: -76.8 };
  assertEquals(read(JSON.stringify({ ...base, speed: 10, speed_unit: 'knots' }), null)?.p_speed, 18.5);
  assertEquals(read(JSON.stringify({ ...base, speed_knots: 10 }), null)?.p_speed, 18.5);
  assertEquals(read(JSON.stringify({ ...base, speed: 10, speed_unit: 'mph' }), null)?.p_speed, 16.1);
  assertEquals(read(JSON.stringify({ ...base, speed: 10, speed_unit: 'm/s' }), null)?.p_speed, 36);
  assertEquals(read(JSON.stringify({ ...base, speed: 10 }), null)?.p_speed, 10, 'plain speed is km/h');
  assertEquals(read(JSON.stringify({ ...base, speed: 10, speed_unit: 'furlongs' }), null), null, 'an unknown unit is refused');
  assertEquals(read(JSON.stringify({ ...base, speed: 100, speed_unit: 'knots' }), null), null, '185 km/h is impossible for a school bus');
});

Deno.test('bus-tracker › contradictory names are refused, not guessed', () => {
  assertEquals(read(JSON.stringify({ tracker_id: ID, lat: 18, latitude: 18.1, lng: -76.8 }), null), null);
  assertEquals(read(JSON.stringify({ tracker_id: ID, lat: 18, lng: -76.8, speed: 5, speed_kmh: 6 }), null), null);
});

Deno.test('bus-tracker › the secret header and its X-Tracker-Secret fallback', () => {
  assertEquals(trackerAuth(KEY, null), KEY);
  assertEquals(trackerAuth(null, 'AB'.repeat(32)), 'Tracker ' + 'ab'.repeat(32));
  assertEquals(trackerAuth(null, 'short'), null);
  assertEquals(read(JSON.stringify({ tracker_id: ID, lat: 18, lng: -76.8, secret: 'ab'.repeat(32) }), null, null), null, 'a secret in the body is not read');
});

Deno.test('bus-tracker › a bus_id is passed on only to be compared, and accuracy is checked', () => {
  const bus = '00000000-0000-4000-8000-0000000000b1';
  assertEquals(trackerExtras({ bus_id: bus }), { p_bus_id: bus, p_bus_id_sent: true, p_accuracy: null });
  assertEquals(trackerExtras({ bus_id: 'Bus 9' }), { p_bus_id: null, p_bus_id_sent: true, p_accuracy: null }, 'not an id: flagged, never used');
  assertEquals(trackerExtras({ accuracy: 12.5 }), { p_bus_id: null, p_bus_id_sent: false, p_accuracy: 12.5 });
  assertEquals(trackerExtras({ accuracy: -1 }), null);
  assertEquals(trackerExtras({ accuracy: 'good' }), null);
});
