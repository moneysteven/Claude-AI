// QR parent linking (28 December 2026): the client helpers. The database makes
// and checks the codes (pgTAP test 32); these check that the phone reads what
// a parent types or scans the same way, draws a QR that reads back, and that
// nothing on a student's screens can open the camera.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LINK_ALPHABET, LINK_CODE_PATTERN, codeFromScan, dobForServer, formatAsTyped, normaliseLinkCode } from './linkCode';
import { qrMatrix, qrPath } from './qrMake';
import { cameraProblem, decodePixels } from './qrScan';

describe('linking › the code', () => {
  it('uses Crockford base32: 32 symbols, no I, L, O or U', () => {
    expect(LINK_ALPHABET).toHaveLength(32);
    expect(new Set(LINK_ALPHABET).size).toBe(32);
    expect(LINK_ALPHABET).not.toMatch(/[ILOU]/);
  });

  it('reads the code however it is typed', () => {
    expect(normaliseLinkCode('SH-8K4M-92QX-7P')).toBe('SH-8K4M-92QX-7P');
    expect(normaliseLinkCode('sh 8k4m 92qx 7p')).toBe('SH-8K4M-92QX-7P');
    expect(normaliseLinkCode('8K4M92QX7P')).toBe('SH-8K4M-92QX-7P');
    expect(normaliseLinkCode(' sh-8k4m-92qx-7p ')).toBe('SH-8K4M-92QX-7P');
  });

  it('reads I and L as 1 and O as 0, like the database', () => {
    expect(normaliseLinkCode('SH-8K4M-92QX-IO')).toBe('SH-8K4M-92QX-10');
    expect(normaliseLinkCode('SH-8K4M-92QX-L0')).toBe('SH-8K4M-92QX-10');
  });

  it('refuses what cannot be a code', () => {
    expect(normaliseLinkCode('SH-8K4M-92QX-7U')).toBeNull(); // U is not used
    expect(normaliseLinkCode('SH-8K4M-92QX')).toBeNull(); // too short
    expect(normaliseLinkCode('SH-8K4M-92QX-7PP')).toBeNull(); // too long
    expect(normaliseLinkCode('')).toBeNull();
    expect(normaliseLinkCode(null)).toBeNull();
  });

  it('every normalised code has the stored format', () => {
    for (let i = 0; i < 500; i++) {
      const raw = Array.from({ length: 10 }, () => LINK_ALPHABET[Math.floor(Math.random() * 32)]).join('');
      expect(normaliseLinkCode(raw)).toMatch(LINK_CODE_PATTERN);
    }
  });

  it('puts the capitals and dashes in while a parent types', () => {
    expect(formatAsTyped('8k4m')).toBe('SH-8K4M');
    expect(formatAsTyped('8k4m9')).toBe('SH-8K4M-9');
    expect(formatAsTyped('sh8k4m92qx7p')).toBe('SH-8K4M-92QX-7P');
    expect(formatAsTyped('SH-8K4M-92QX-7P-EXTRA')).toBe('SH-8K4M-92QX-7P');
    expect(formatAsTyped('s')).toBe('S');
    expect(formatAsTyped('')).toBe('');
  });
});

describe('linking › what the camera reads', () => {
  it('takes the code from the student\'s QR, or from a link or words holding one', () => {
    expect(codeFromScan('SH-8K4M-92QX-7P')).toBe('SH-8K4M-92QX-7P');
    expect(codeFromScan('https://example.com/link?c=SH-8K4M-92QX-7P')).toBe('SH-8K4M-92QX-7P');
    expect(codeFromScan('My parent code: SH8K4M92QX7P')).toBe('SH-8K4M-92QX-7P');
  });

  it('ignores any other QR (a shop, a website, a payment)', () => {
    expect(codeFromScan('https://example.com/menu')).toBeNull();
    expect(codeFromScan('WIFI:S:Home;T:WPA;P:secret;;')).toBeNull();
    expect(codeFromScan('')).toBeNull();
  });

  it('turns camera errors into plain cases', () => {
    expect(cameraProblem({ name: 'NotAllowedError' })).toBe('denied');
    expect(cameraProblem({ name: 'NotFoundError' })).toBe('none');
    expect(cameraProblem({ name: 'NotReadableError' })).toBe('busy');
    expect(cameraProblem({ name: 'Insecure' })).toBe('insecure');
    expect(cameraProblem(new Error('x'))).toBe('unsupported');
  });
});

describe('linking › the date of birth', () => {
  const today = new Date('2026-12-28T12:00:00Z');
  it('accepts a real past date', () => {
    expect(dobForServer('2013-02-02', today)).toBe('2013-02-02');
  });
  it('refuses a future date, an impossible date or an empty box', () => {
    expect(dobForServer('2027-01-01', today)).toBeNull();
    expect(dobForServer('2013-02-30', today)).toBeNull();
    expect(dobForServer('', today)).toBeNull();
    expect(dobForServer('1980-01-01', today)).toBeNull();
  });
});

/** Draws a QR matrix into pixels like a camera picture: black squares on white, `scale` pixels each. */
async function pixelsOf(text: string, scale = 6) {
  const m = await qrMatrix(text);
  const quiet = 4;
  const side = (m.size + quiet * 2) * scale;
  const data = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let r = 0; r < m.size; r++) {
    for (let c = 0; c < m.size; c++) {
      if (!m.dark(r, c)) continue;
      for (let y = 0; y < scale; y++) {
        for (let x = 0; x < scale; x++) {
          const i = (((r + quiet) * scale + y) * side + (c + quiet) * scale + x) * 4;
          data[i] = 0; data[i + 1] = 0; data[i + 2] = 0;
        }
      }
    }
  }
  return { data, width: side, height: side, size: m.size };
}

describe('linking › the QR', () => {
  it('a code makes the smallest QR (21 by 21 squares), easy to read across a room', async () => {
    expect((await qrMatrix('SH-8K4M-92QX-7P')).size).toBe(21);
  });

  it('the QR drawn for a code reads back as that code (the scanner\'s decode path, with a picture)', async () => {
    for (const code of ['SH-8K4M-92QX-7P', 'SH-7KQM-4XR2-9D', 'SH-0000-ZZZZ-10']) {
      const px = await pixelsOf(code);
      const text = await decodePixels(px);
      expect(text).toBe(code);
      expect(codeFromScan(text)).toBe(code);
    }
  });

  it('the SVG has the quiet edge QR readers need', async () => {
    const p = qrPath(await qrMatrix('SH-8K4M-92QX-7P'));
    expect(p.viewBox).toBe('0 0 29 29');
    expect(p.d.startsWith('M4 4')).toBe(true);
  });

  it('a picture with no QR reads as nothing', async () => {
    const data = new Uint8ClampedArray(120 * 120 * 4).fill(255);
    expect(await decodePixels({ data, width: 120, height: 120 })).toBeNull();
  });
});

describe('linking › the student side has no camera and no scanner', () => {
  const SRC = path.resolve(import.meta.dirname, '..');
  const read = (p: string) => readFileSync(path.join(SRC, p), 'utf8');
  it('the student\'s card and Me screen never touch the camera or the scanner', () => {
    for (const f of ['screens/children/ParentCodeCard.tsx', 'screens/account/More.tsx', 'screens/home/StudentHome.tsx']) {
      const text = read(f);
      expect(text, f).not.toMatch(/getUserMedia|qrScan|AddChild|BarcodeDetector|jsqr/i);
    }
  });
  it('only the parent screen imports the scanner', () => {
    const users: string[] = [];
    const walk = (dir: string) => {
      for (const n of readdirSync(dir)) {
        const p = path.join(dir, n);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) && /from '[./]*\/?(lib\/)?qrScan'|from '\.\/qrScan'/.test(readFileSync(p, 'utf8'))) users.push(path.relative(SRC, p));
      }
    };
    walk(SRC);
    expect(users).toEqual(['screens/children/AddChild.tsx']);
  });
  it('the scanner routes are for parents only', async () => {
    const { allowedPaths } = await import('./nav');
    expect(allowedPaths('parent')).toEqual(expect.arrayContaining(['/children', '/children/add']));
    for (const role of ['student', 'teacher', 'school_admin', 'ministry_viewer'] as const) {
      expect(allowedPaths(role)).not.toContain('/children/add');
      expect(allowedPaths(role)).not.toContain('/children');
    }
  });
});
