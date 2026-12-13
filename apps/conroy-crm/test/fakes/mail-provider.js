// A fake mail provider HTTP API (the shape of Postmark's /email endpoint) for the provider adapter's tests: it records
// every message and can be told to fail, so retries and suppressions can be tested without a real provider.
import http from 'node:http';

export async function startFakeMailProvider({ token = 'test-server-token-not-real' } = {}) {
  const state = { messages: [], failNext: 0, status: 500 };
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      if (req.method !== 'POST' || req.url !== '/email') { res.writeHead(404); res.end(); return; }
      if (req.headers['x-postmark-server-token'] !== token) { res.writeHead(401, { 'Content-Type': 'application/json' }); res.end('{"ErrorCode":10}'); return; }
      if (state.failNext > 0) { state.failNext--; res.writeHead(state.status, { 'Content-Type': 'application/json' }); res.end('{"ErrorCode":500}'); return; }
      let msg;
      try { msg = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { res.writeHead(422); res.end(); return; }
      const id = `fake-${state.messages.length + 1}`;
      state.messages.push({ id, ...msg });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ MessageID: id, ErrorCode: 0 }));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return {
    base: `http://127.0.0.1:${server.address().port}`, token, state,
    close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(() => r()); }),
  };
}
