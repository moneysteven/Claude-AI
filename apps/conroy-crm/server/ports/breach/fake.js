// An in-process breach check for tests (BREACH_CHECK=fake, refused outside NODE_ENV=test). A few well-known
// passwords count as breached; "down" makes it behave like an unreachable service (fails open).
const DEFAULT_BREACHED = ['password123', 'qwerty12345', 'iloveyou2024', 'correct horse battery staple'];

export function createFakeBreach({ breached = DEFAULT_BREACHED, down = false } = {}) {
  const set = new Set(breached);
  const state = { down, calls: 0 };
  return {
    name: 'fake',
    state,
    async check(password) {
      state.calls++;
      if (state.down) return { ok: false, reason: 'unreachable' };
      const hit = set.has(String(password));
      return { ok: true, breached: hit, count: hit ? 1000 : 0 };
    },
  };
}
