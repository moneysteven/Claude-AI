// packages › every import pinned to an exact version (Deno).
// Every outside package used by an Edge Function names one exact version,
// so a new release can never slip in unnoticed.
import { assert } from 'jsr:@std/assert@1.0.13';

const root = new URL('../', import.meta.url);

async function* files(dir: URL): AsyncGenerator<URL> {
  for await (const e of Deno.readDir(dir)) {
    const u = new URL(e.name + (e.isDirectory ? '/' : ''), dir);
    if (e.isDirectory) yield* files(u);
    else if (/\.(ts|js|mjs|tsx|json)$/.test(e.name)) yield u;
  }
}

Deno.test('packages › every import pinned to an exact version', async () => {
  const bad: string[] = [];
  let seen = 0;
  for await (const f of files(root)) {
    const text = await Deno.readTextFile(f);
    for (const m of text.matchAll(/['"]((?:npm|jsr):(@?[^@'"/]+(?:\/[^@'"]+)?)(?:@([^'"/]+))?[^'"]*|https?:\/\/[^'"]+)['"]/g)) {
      const spec = m[1];
      if (spec.startsWith('http')) {
        if (/\/\/(esm\.sh|deno\.land|cdn\.|unpkg)/.test(spec)) bad.push(`${f.pathname}: ${spec} (remote URL import)`);
        continue;
      }
      seen++;
      const version = m[3];
      if (!version || !/^\d+\.\d+\.\d+$/.test(version)) bad.push(`${f.pathname}: ${spec}`);
    }
  }
  assert(seen > 0, 'found the imports');
  assert(bad.length === 0, `not pinned to an exact version:\n${bad.join('\n')}`);
});
