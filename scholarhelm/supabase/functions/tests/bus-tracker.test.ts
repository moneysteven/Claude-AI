// bus-tracker › the request checks that need no server (Deno). The secret,
// rate limit and Jamaica bounds are checked in the database (pgTAP test 29).
import { assertEquals } from 'jsr:@std/assert@1.0.13';
import { trackerArgs } from '../_shared/trackerargs.ts';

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
