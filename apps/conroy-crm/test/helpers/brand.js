// Branding helpers for the API tests: the logo upload as the page sends it, and a Server-Sent Events reader.
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cookieHeader, nextIp, fromIp } from './flows.js';

export const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures');
export const fixtureFile = (name) => readFileSync(join(fixturesDir, name));

// POST /api/brand/logo with a PNG body. meta: { originalType, originalBytes, kind, initials, initialsColor, headers }
export function uploadLogo(t, s, png, meta = {}) {
  const headers = {
    'Content-Type': 'image/png',
    'X-CRM-Original-Type': meta.originalType ?? 'image/png',
    'X-CRM-Original-Bytes': String(meta.originalBytes ?? png.length),
    ...fromIp(nextIp()),
    ...(meta.headers || {}),
  };
  if (meta.kind) headers['X-CRM-Logo-Kind'] = meta.kind;
  if (meta.initials !== undefined) headers['X-CRM-Initials'] = encodeURIComponent(meta.initials);
  if (meta.initialsColor !== undefined) headers['X-CRM-Initials-Color'] = meta.initialsColor;
  for (const [k, v] of Object.entries(headers)) if (v === null) delete headers[k];
  return t.request('POST', '/api/brand/logo', { body: png, headers, cookie: cookieHeader(s.token), csrf: s.csrf });
}

export function putBrand(t, s, json) {
  return t.request('PUT', '/api/brand', { json, cookie: cookieHeader(s.token), csrf: s.csrf, headers: fromIp(nextIp()) });
}

// An open GET /api/events stream. → { status, headers, events: [{ event, data }], next(event, ms), closed, close() }
export function openStream(t, token, { headers = {} } = {}) {
  const u = new URL(t.url);
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1', port: u.port, method: 'GET', path: '/api/events',
      headers: { Accept: 'text/event-stream', 'Sec-Fetch-Site': 'same-origin', ...(token ? { Cookie: cookieHeader(token) } : {}), ...fromIp(nextIp()), ...headers },
    }, (res) => {
      const events = [];
      const waiters = [];
      let buf = '';
      let raw = '';
      let closedResolve;
      const closed = new Promise((r) => { closedResolve = r; });
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        raw += chunk;
        buf += chunk;
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const block = buf.slice(0, i);
          buf = buf.slice(i + 2);
          let event = 'message', data = '';
          for (const line of block.split('\n')) {
            if (line.startsWith('event: ')) event = line.slice(7);
            else if (line.startsWith('data: ')) data += line.slice(6);
          }
          if (!block.split('\n').some((l) => l.startsWith('event: ') || l.startsWith('data: '))) continue;
          let parsed = data;
          try { parsed = JSON.parse(data); } catch { /* text */ }
          const ev = { event, data: parsed, at: Date.now() };
          events.push(ev);
          for (const w of [...waiters]) if (w.event === ev.event) { waiters.splice(waiters.indexOf(w), 1); w.resolve(ev); }
        }
      });
      const done = () => { closedResolve(Date.now()); for (const w of waiters.splice(0)) w.reject(new Error(`stream closed before ${w.event}`)); };
      res.on('end', done);
      res.on('close', done);
      res.on('error', done);
      resolve({
        status: res.statusCode, headers: res.headers, events, closed, raw: () => raw,
        next(event, ms = 5000) {
          const have = events.find((e) => e.event === event && !e.taken);
          if (have) { have.taken = true; return Promise.resolve(have); }
          return new Promise((res2, rej) => {
            const w = { event, resolve: (e) => { clearTimeout(timer); e.taken = true; res2(e); }, reject: (e) => { clearTimeout(timer); rej(e); } };
            const timer = setTimeout(() => { waiters.splice(waiters.indexOf(w), 1); rej(new Error(`no ${event} event within ${ms} ms`)); }, ms);
            waiters.push(w);
          });
        },
        close() { req.destroy(); },
      });
    });
    req.on('error', reject);
    req.end();
  });
}
