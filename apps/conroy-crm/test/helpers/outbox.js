// Reads the emails the outbox mailer wrote (server/ports/mailer/outbox.js): codes, links, everything a test needs.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function readOutbox(dir) {
  let names = [];
  try { names = (await readdir(dir)).filter((n) => n.endsWith('.json')).sort(); } catch { return []; }
  return Promise.all(names.map(async (n) => JSON.parse(await readFile(join(dir, n), 'utf8'))));
}

export async function emailsTo(dir, address) {
  const a = address.toLowerCase();
  return (await readOutbox(dir)).filter((m) => m.to.toLowerCase().includes(a));
}

export async function latestTo(dir, address) {
  const all = await emailsTo(dir, address);
  return all.at(-1) || null;
}

export function codeFrom(msg) {
  const m = /\b(\d{6})\b/.exec(msg?.text || '');
  return m ? m[1] : null;
}

export function linksFrom(msg) {
  return [...(msg?.text || '').matchAll(/https?:\/\/[^\s<>"]+/g)].map((m) => m[0]);
}

// Polls until an email to that address arrives (the mail sender runs on a timer).
export async function waitForEmail(dir, address, { after = 0, timeout = 5000 } = {}) {
  const until = Date.now() + timeout;
  for (;;) {
    const all = await emailsTo(dir, address);
    if (all.length > after) return all.at(-1);
    if (Date.now() > until) throw new Error(`no email to ${address} within ${timeout} ms`);
    await new Promise((r) => setTimeout(r, 50));
  }
}
