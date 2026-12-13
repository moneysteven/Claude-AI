// The clock port. Everything that reads the time goes through a clock, so tests can move time (idle limits, code
// expiry, the 10-minute settings window as the app sees it). The database keeps its own clock for what it enforces.
export const systemClock = Object.freeze({
  now: () => Date.now(),
  date: () => new Date(),
});

// A clock that only moves when told to (tests).
export function fakeClock(start = Date.parse('2026-06-15T12:00:00Z')) {
  let t = start;
  return {
    now: () => t,
    date: () => new Date(t),
    advance(ms) { t += ms; return t; },
    set(ms) { t = ms; return t; },
  };
}
