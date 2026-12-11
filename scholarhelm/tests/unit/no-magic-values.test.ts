/**
 * One tokens file: no colour or pixel value may be written anywhere else.
 * CSS may use literal values only inside @media / @supports conditions, as 0px,
 * and as percentages or angles. TS and TSX may not contain hex colours.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p, ext) : ext.test(f) ? [p] : [];
  });
}

describe('no values outside the tokens file', () => {
  for (const file of files(join(root, 'src'), /\.css$/)) {
    it(`${relative(root, file)} uses only tokens`, () => {
      const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      const problems: string[] = [];
      css.split('\n').forEach((line, i) => {
        if (/^\s*@(media|supports)/.test(line)) return;
        const hex = line.match(/#[0-9a-fA-F]{3,8}\b/g);
        const rgb = line.match(/\b(rgb|rgba|hsl|hsla)\(/g);
        const px = (line.match(/(?<![\w-])\d*\.?\d+px\b/g) ?? []).filter((v) => v !== '0px');
        if (hex || rgb || px.length) problems.push(`line ${i + 1}: ${line.trim()}`);
      });
      expect(problems).toEqual([]);
    });
  }

  for (const file of files(join(root, 'src'), /\.(ts|tsx)$/)) {
    if (file.endsWith(join('design', 'tokens.ts'))) continue;
    it(`${relative(root, file)} has no hex colours`, () => {
      const src = readFileSync(file, 'utf8');
      expect(src.match(/['"`]#[0-9a-fA-F]{3,8}['"`]/g) ?? []).toEqual([]);
    });
  }
});
