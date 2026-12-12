// Holds chosen Whop answers so two requests can interleave the way concurrent edge invocations do.
// The fake Whop answers at once (its state at that instant); the answer reaches our server only when the
// test releases it. Use with createHarness(t, { fetchWrap: g.wrap }).

export function gates() {
  const list = [];
  const wrap = (fakeFetch) => async (input, init = {}) => {
    const url = typeof input === "string" ? input : input.url;
    const i = list.findIndex((g) => g.match(url, init));
    if (i < 0) return fakeFetch(input, init);
    const g = list.splice(i, 1)[0];
    let res = null;
    let text = "";
    let failure = null;
    try {
      res = await fakeFetch(input, init);
      text = await res.text();
    } catch (err) {
      failure = err; // a network fault is held back too, then thrown
    }
    g.reachedFn();
    await g.released;
    if (failure) throw failure;
    return new Response(text, { status: res.status, headers: res.headers });
  };
  /** @param {(url: string, init: RequestInit) => boolean} match  applies to the next matching call only */
  function gate(match) {
    let reachedFn, releaseFn;
    const reached = new Promise((r) => (reachedFn = r));
    const released = new Promise((r) => (releaseFn = r));
    list.push({ match, reachedFn, released });
    return { reached, release: () => releaseFn() };
  }
  return { wrap, gate };
}

export const isGet = (init) => (init.method || "GET") === "GET";
