// Every string file adds keys to one table, so a key used in two files silently replaces the
// other (1 January 2027: School setup's 'setup.title' replaced "Set up your account").
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('string keys', () => {
  it('no key is defined in more than one string file, or twice in one', () => {
    const dir = join(__dirname);
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const f of readdirSync(dir).filter((n) => /^strings\.[a-z0-9]+\.ts$/.test(n))) {
      const src = readFileSync(join(dir, f), 'utf8');
      for (const m of src.matchAll(/^\s+'([A-Za-z0-9_.]+)':/gm)) {
        const k = m[1]!;
        if (seen.has(k)) clashes.push(`${k} in ${seen.get(k)} and ${f}`);
        else seen.set(k, f);
      }
    }
    expect(clashes).toEqual([]);
  });
});
