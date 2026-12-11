/**
 * Stage 0 security checks (Part A2 of the prompt and the demo-data rules).
 * These are code searches and render tests. They do not replace a security review.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { h } from 'preact';
import { renderToString } from 'preact-render-to-string';
import { Row } from '../../src/components/ui';
import { forms, guardians, schools, students } from '../../src/lib/demo/data';
import { demoSchoolTotals } from '../../src/lib/demo/ministry';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return walk(p);
    return /\.(ts|tsx|js|mjs|cjs|css|html|json|webmanifest|svg)$/.test(name) ? [p] : [];
  });
}

const shipped = [...walk(join(root, 'src')), ...walk(join(root, 'scripts')), ...walk(join(root, 'public')), join(root, 'index.html')];

describe('No hard-coded PINs or secrets (A2)', () => {
  // Built from parts so this test file does not itself contain the strings.
  const banned = [['12', '34'], ['24', '68'], ['13', '57'], ['14', '70'], ['97', '53']].map((p) => p.join(''));
  const pinKey = ['pi', 'n:'].join('');

  it('searches a real set of files', () => {
    expect(shipped.length).toBeGreaterThan(20);
  });
  for (const file of shipped) {
    const rel = relative(root, file);
    it(`${rel} holds no demo PIN, PIN key or browser storage of secrets`, () => {
      const text = readFileSync(file, 'utf8');
      for (const b of banned) expect(text.includes(b), `"${b}" found in ${rel}`).toBe(false);
      expect(text.toLowerCase().includes(pinKey), `"${pinKey}" found in ${rel}`).toBe(false);
      expect(/localStorage|sessionStorage/.test(text), `browser storage used in ${rel}`).toBe(false);
      expect(/dangerouslySetInnerHTML|\.innerHTML\s*=/.test(text), `raw HTML injection in ${rel}`).toBe(false);
      expect(/\beval\(|new Function\(/.test(text), `eval in ${rel}`).toBe(false);
    });
  }
});

describe('Text is escaped, never run', () => {
  it('renders a hostile name as text', () => {
    const html = renderToString(h(Row, { title: '<img src=x onerror=alert(1)>', sub: '<script>alert(2)</script>' }));
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;img src=x onerror=alert(1)>');
    expect(html).toContain('&lt;script>');
  });
});

describe('Fake demo data only', () => {
  it('uses only invented school names', () => {
    for (const s of schools) expect(s.name.startsWith('Demo '), s.name).toBe(true);
    for (const s of demoSchoolTotals()) expect(s.name.startsWith('Demo '), s.name).toBe(true);
  });
  it('gives every student a unique id', () => {
    const ids = students.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('places every student in a demo form and school', () => {
    const formIds = new Set(forms.map((f) => f.id));
    const schoolIds = new Set(schools.map((s) => s.id));
    for (const s of students) {
      expect(schoolIds.has(s.schoolId), s.id).toBe(true);
      if (s.formId) expect(formIds.has(s.formId), s.id).toBe(true);
    }
  });
  it('holds no phone numbers, emails or addresses for demo people', () => {
    const text = JSON.stringify({ students, guardians });
    expect(/\+?1?\s?\(?876\)?[\s-]?\d{3}[\s-]?\d{4}/.test(text)).toBe(false);
    expect(/@[a-z0-9-]+\.[a-z]/i.test(text)).toBe(false);
  });
});

describe('No claims of use or endorsement (Part 0, rule 5)', () => {
  const screens = walk(join(root, 'src', 'screens'));
  for (const file of screens) {
    const rel = relative(root, file);
    it(`${rel} says no school, official or Ministry uses, approves or recommends ScholarHelm`, () => {
      const text = readFileSync(file, 'utf8')
        .split('\n')
        .filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l)) // comments may describe the rule itself
        .join('\n');
      expect(/\b(using|uses|use|used by|approved by|recommended by|endorsed by)\s+ScholarHelm/i.test(text), rel).toBe(false);
      expect(/ScholarHelm\s+is\s+(approved|recommended|endorsed|used)/i.test(text), rel).toBe(false);
    });
  }
});
