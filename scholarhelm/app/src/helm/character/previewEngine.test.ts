// @vitest-environment node
// Stage 4 (Friday 1 January 2027): the preview (docs/design/ScholarHelm-JA-demo.html, layer V53) moves Helm with
// scripts/demo-parts/v53-engine.js, generated from this folder's engine.ts. This checks the copy is up to date,
// so the preview and the app always behave the same (rebuild it with: npm run preview:engine).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { buildSync } from 'esbuild';
import { describe, expect, it } from 'vitest';

describe('the preview engine', () => {
  it('is the same code as engine.ts', () => {
    const here = import.meta.dirname;
    const built = buildSync({ entryPoints: [path.join(here, 'engine.ts')], bundle: true, format: 'iife', globalName: 'V53E', target: 'es2019', write: false }).outputFiles[0]!.text;
    const copy = readFileSync(path.resolve(here, '../../../../scripts/demo-parts/v53-engine.js'), 'utf8');
    expect(copy.endsWith(built)).toBe(true);
  });
});
