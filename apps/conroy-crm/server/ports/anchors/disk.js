// The local anchor store (development and tests): an append-only directory standing in for the write-once bucket
// (PHASE-1-BRIEF.md §11). Each anchor is a new read-only file; an existing name is never overwritten (flag "wx").
// config.js refuses it in production.
import { mkdir, writeFile, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function createDiskAnchors({ dir }) {
  if (!dir) throw new Error('the disk anchor store needs a directory');
  return {
    name: 'disk',
    // anchor: { tenantId, seq, hash (Buffer), at (ISO time) } → external reference (≤ 200 characters)
    async put({ tenantId, seq, hash, at }) {
      if (!UUID.test(tenantId)) throw new Error('anchor: bad business id');
      if (!/^\d{1,19}$/.test(String(seq))) throw new Error('anchor: bad seq');
      if (!Buffer.isBuffer(hash) || hash.length !== 32) throw new Error('anchor: bad hash');
      const d = join(dir, tenantId);
      await mkdir(d, { recursive: true, mode: 0o700 });
      const name = `${String(seq).padStart(19, '0')}-${at.replace(/[^0-9TZ]/g, '')}.json`;
      await writeFile(join(d, name), JSON.stringify({ tenantId, seq: String(seq), hash: hash.toString('hex'), at }), { mode: 0o444, flag: 'wx' });
      return `disk:${tenantId}/${name}`;
    },
    async list(tenantId) {
      if (!UUID.test(tenantId)) throw new Error('anchor: bad business id');
      let names;
      try { names = (await readdir(join(dir, tenantId))).filter((n) => n.endsWith('.json')).sort(); } catch { return []; }
      return Promise.all(names.map(async (n) => JSON.parse(await readFile(join(dir, tenantId, n), 'utf8'))));
    },
    async latest(tenantId) {
      const all = await this.list(tenantId);
      return all.at(-1) || null;
    },
  };
}
