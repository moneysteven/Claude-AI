// The local file store (development and tests). Keys are t/<business id>/<purpose>/<name>, the same rule as the
// crm.files CHECK; a key outside the caller's business is refused before the disk is touched (THREAT-MODEL §4.10).
import { mkdir, writeFile, readFile, rm, rename } from 'node:fs/promises';
import { resolve, sep, dirname } from 'node:path';
import { randomBytes } from 'node:crypto';

export const KEY = /^t\/[0-9a-f-]{36}\/[a-z_]+\/[A-Za-z0-9_.-]{1,80}$/;
export const CONTENT_TYPES = Object.freeze({ png: 'image/png', jpg: 'image/jpeg', csv: 'text/csv', pdf: 'application/pdf' });

export class StoreError extends Error {
  constructor(message) { super(message); this.name = 'StoreError'; this.code = 'store_refused'; }
}

export function checkKey(ctx, key) {
  if (!ctx || typeof ctx.tenantId !== 'string') throw new StoreError('the store needs a business');
  if (typeof key !== 'string' || !KEY.test(key) || key.includes('..')) throw new StoreError('bad file key');
  if (!key.startsWith(`t/${ctx.tenantId}/`)) throw new StoreError('file key outside this business');
  return key;
}

export function createDiskStore({ dir }) {
  if (!dir) throw new Error('the disk store needs a directory');
  const root = resolve(dir);
  const pathOf = (ctx, key) => {
    checkKey(ctx, key);
    const p = resolve(root, ...key.split('/'));
    if (!p.startsWith(root + sep)) throw new StoreError('file key outside the store');
    return p;
  };
  return {
    name: 'disk',
    async put(ctx, key, bytes, { contentType } = {}) {
      const p = pathOf(ctx, key);
      await mkdir(dirname(p), { recursive: true, mode: 0o700 });
      // Side files use "#", which no key may contain, so they can never collide with another key.
      const tmp = `${p}#tmp-${randomBytes(6).toString('hex')}`;
      await writeFile(tmp, bytes, { mode: 0o600 });
      await rename(tmp, p);
      if (contentType) await writeFile(`${p}#type`, contentType, { mode: 0o600 });
      return { key, bytes: bytes.length };
    },
    async get(ctx, key) {
      const p = pathOf(ctx, key);
      try {
        const bytes = await readFile(p);
        let contentType = null;
        try { contentType = await readFile(`${p}#type`, 'utf8'); } catch { contentType = CONTENT_TYPES[key.split('.').pop()] || 'application/octet-stream'; }
        return { bytes, contentType };
      } catch (e) {
        if (e.code === 'ENOENT') return null;
        throw e;
      }
    },
    async remove(ctx, key) {
      const p = pathOf(ctx, key);
      await rm(p, { force: true });
      await rm(`${p}#type`, { force: true });
    },
  };
}

