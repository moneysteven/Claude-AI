// A fake Have I Been Pwned "range" server (k-anonymity API) for auth.breach_check_* tests. It knows a few breached
// passwords, pads every answer like the real one, and can be told to hang (for the 2-second timeout test).
import http from 'node:http';
import { createHash } from 'node:crypto';

export async function startFakeHibp({ breached = ['password123', 'correct horse battery staple'], hang = false } = {}) {
  const table = new Map();
  for (const p of breached) {
    const h = createHash('sha1').update(p, 'utf8').digest('hex').toUpperCase();
    const list = table.get(h.slice(0, 5)) || [];
    list.push(`${h.slice(5)}:${1000 + list.length}`);
    table.set(h.slice(0, 5), list);
  }
  const state = { hang, requests: [] };
  const server = http.createServer((req, res) => {
    state.requests.push(req.url);
    if (state.hang) return;   // never answers
    const m = /^\/range\/([0-9A-F]{5})$/.exec(req.url || '');
    if (!m) { res.writeHead(404); res.end(); return; }
    const lines = [...(table.get(m[1]) || [])];
    for (let i = 0; i < 20; i++) lines.push(`${createHash('sha1').update(`pad${i}${m[1]}`).digest('hex').toUpperCase().slice(5)}:0`);
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end(lines.join('\r\n'));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base, state,
    close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(() => r()); }),
  };
}
