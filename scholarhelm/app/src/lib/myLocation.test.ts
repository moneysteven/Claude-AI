// "Use my location" on the gate pin screen (decision 338): one reading, high accuracy, a 15 second
// limit, and every failure becomes a plain answer.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LOCATE_TIMEOUT_MS, readMyLocationOnce } from './myLocation';

type Geo = Pick<Geolocation, 'getCurrentPosition'>;
const real = Object.getOwnPropertyDescriptor(navigator, 'geolocation');
function setGeo(geo: Geo | undefined) {
  Object.defineProperty(navigator, 'geolocation', { value: geo, configurable: true });
}
afterEach(() => {
  if (real) Object.defineProperty(navigator, 'geolocation', real);
  else delete (navigator as { geolocation?: unknown }).geolocation;
  vi.useRealTimers();
});

describe('gate pin › use my location', () => {
  it('reads the position once, with high accuracy and a 15 second limit', async () => {
    const get = vi.fn<Geo['getCurrentPosition']>((ok) => ok({ coords: { latitude: 18.0179, longitude: -76.8099 } } as GeolocationPosition));
    setGeo({ getCurrentPosition: get });
    await expect(readMyLocationOnce()).resolves.toEqual({ ok: true, lat: 18.0179, lng: -76.8099 });
    expect(get).toHaveBeenCalledTimes(1);
    expect(get.mock.calls[0]![2]).toEqual({ enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 });
    expect(LOCATE_TIMEOUT_MS).toBe(15_000);
  });

  it('turns a refusal, no position and a slow phone into plain answers', async () => {
    for (const [code, why] of [[1, 'refused'], [2, 'unavailable'], [3, 'timeout']] as const) {
      setGeo({ getCurrentPosition: (_ok, bad) => bad?.({ code, message: '' } as GeolocationPositionError) });
      await expect(readMyLocationOnce()).resolves.toEqual({ ok: false, why });
    }
  });

  it('says unavailable when the phone has no location service or it throws', async () => {
    setGeo(undefined);
    await expect(readMyLocationOnce()).resolves.toEqual({ ok: false, why: 'unavailable' });
    setGeo({ getCurrentPosition: () => { throw new Error('no'); } });
    await expect(readMyLocationOnce()).resolves.toEqual({ ok: false, why: 'unavailable' });
  });

  it('stops waiting when the phone never answers', async () => {
    vi.useFakeTimers();
    setGeo({ getCurrentPosition: () => { /* never answers */ } });
    const answer = readMyLocationOnce();
    await vi.advanceTimersByTimeAsync(LOCATE_TIMEOUT_MS + 5_000);
    await expect(answer).resolves.toEqual({ ok: false, why: 'timeout' });
  });
});
