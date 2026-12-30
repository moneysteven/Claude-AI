// "Use my location" on the school gate pin screen (owner, Wednesday 30 December 2026: "Add
// location button"; decision 338, the one exception to decision 287). This is the only place in
// the app that reads the phone's location, and only GatePin.tsx uses it, only when the school admin
// taps the button (src/lib/native.test.ts fails otherwise). It reads the position once: never on
// load, never in the background, never watched, and nothing here stores it. The admin then drags
// the map if needed and saves the pin as before; only the saved pin is kept.
// The browser's own location service is used, which also works inside the iPhone and Android app
// (the permission words are in ios/App/App/Info.plist and android/app/src/main/AndroidManifest.xml).

export type MyLocation =
  | { ok: true; lat: number; lng: number }
  | { ok: false; why: 'refused' | 'unavailable' | 'timeout' };

/** How long the phone may take to find the position. */
export const LOCATE_TIMEOUT_MS = 15_000;

/** Reads the phone's position once, with high accuracy. Never rejects: a refusal or failure is an answer. */
export function readMyLocationOnce(): Promise<MyLocation> {
  const geo = typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
  if (!geo || typeof geo.getCurrentPosition !== 'function') return Promise.resolve({ ok: false, why: 'unavailable' });
  return new Promise((resolve) => {
    let done = false;
    const finish = (r: MyLocation) => { if (!done) { done = true; clearTimeout(guard); resolve(r); } };
    // Some phones never answer at all; stop waiting a little after the phone's own time limit.
    const guard = setTimeout(() => finish({ ok: false, why: 'timeout' }), LOCATE_TIMEOUT_MS + 5_000);
    try {
      geo.getCurrentPosition(
        (p) => {
          const { latitude: lat, longitude: lng } = p.coords;
          finish(Number.isFinite(lat) && Number.isFinite(lng) ? { ok: true, lat, lng } : { ok: false, why: 'unavailable' });
        },
        (e) => finish({ ok: false, why: e.code === 1 ? 'refused' : e.code === 3 ? 'timeout' : 'unavailable' }),
        { enableHighAccuracy: true, timeout: LOCATE_TIMEOUT_MS, maximumAge: 0 },
      );
    } catch {
      finish({ ok: false, why: 'unavailable' });
    }
  });
}
