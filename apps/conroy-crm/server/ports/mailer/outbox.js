// The development and test mail adapter (ARCHITECTURE.md §6.1): instead of sending, it writes each message as a JSON
// file in MAIL_OUTBOX_DIR, which test/helpers/outbox.js reads. config.js refuses it in production.
import { mkdir, writeFile, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

const HEADER_UNSAFE = /[\r\n\0]/;

export function checkMessage(msg) {
  for (const k of ['from', 'to', 'subject']) {
    if (typeof msg[k] !== 'string' || !msg[k]) throw new Error(`mail: ${k} is missing`);
    if (HEADER_UNSAFE.test(msg[k])) throw new Error(`mail: ${k} contains a line break`);
  }
  for (const k of ['from', 'subject']) {
    const v = msg.wire?.[k];
    if (v !== undefined && (typeof v !== 'string' || !/^[\x20-\x7e]+$/.test(v))) throw new Error(`mail: the wire ${k} must be plain ASCII on one line`);
  }
  if (typeof msg.text !== 'string' || !msg.text) throw new Error('mail: every message needs a plain-text part');
}

export function createOutboxMailer({ dir }) {
  if (!dir) throw new Error('the outbox mailer needs a directory');
  let ready = null;
  return {
    name: 'outbox',
    // msg: { from, to, subject, text, html?, inline?: [{ cid, contentType, content (Buffer) }], tag? }
    async deliver(msg) {
      checkMessage(msg);
      ready ??= mkdir(dir, { recursive: true, mode: 0o700 });
      await ready;
      const id = `${Date.now().toString().padStart(15, '0')}-${randomBytes(6).toString('hex')}`;
      const record = {
        id,
        at: new Date().toISOString(),
        from: msg.from,
        to: msg.to,
        subject: msg.subject,
        wire: msg.wire ?? null,
        text: msg.text,
        html: msg.html ?? null,
        tag: msg.tag ?? null,
        inline: (msg.inline || []).map((a) => ({ cid: a.cid, contentType: a.contentType, base64: Buffer.from(a.content).toString('base64') })),
      };
      await writeFile(join(dir, `${id}.json`), JSON.stringify(record, null, 1), { mode: 0o600, flag: 'wx' });
      return { providerMsgId: `outbox-${id}` };
    },
    // Development only: the newest messages first.
    async list(limit = 50) {
      let names = [];
      try { names = (await readdir(dir)).filter((n) => n.endsWith('.json')).sort().reverse().slice(0, limit); } catch { return []; }
      return Promise.all(names.map(async (n) => JSON.parse(await readFile(join(dir, n), 'utf8'))));
    },
  };
}
