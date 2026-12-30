// Checkpoint 2 of the owner's final locked design prompt (26 December 2026):
// the solid grading colours, the Apple-only fonts, no gradients on rings or
// bars, and the locked tokens, Day and Night.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BAND_FILL, BAND_INK, bandFor, cutoffError, cutoffsFromRow, DEFAULT_CUTOFFS, gradeColour, legend, registrationColour } from './gradeColour';

const SRC = path.resolve(__dirname, '..');
const css = readFileSync(path.join(SRC, 'styles.css'), 'utf8');
const darkCss = css.slice(css.indexOf('@media (prefers-color-scheme: dark)'));
const token = (name: string, from = css) => from.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1]?.toLowerCase();

function* files(dir: string): Generator<string> {
  for (const n of readdirSync(dir)) {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.(tsx?|css)$/.test(n) && !/\.test\.tsx?$/.test(n)) yield p;
  }
}

describe('grade colour › the owner\'s default bands', () => {
  it('75 and over is Good, 55 to 74 is Watch, under 55 is Support', () => {
    expect(bandFor(100)).toBe('good');
    expect(bandFor(75)).toBe('good');
    expect(bandFor(74.9)).toBe('watch');
    expect(bandFor(55)).toBe('watch');
    expect(bandFor(54.9)).toBe('support');
    expect(bandFor(0)).toBe('support');
  });
  it('gives one solid colour token, the word, and a text shade', () => {
    expect(gradeColour(82)).toEqual({ band: 'good', word: 'Good', colour: 'var(--color-grade-good)', ink: 'var(--color-grade-good-ink)' });
    expect(gradeColour(68)?.word).toBe('Watch');
    expect(gradeColour(48)?.colour).toBe('var(--color-grade-support)');
    expect(gradeColour(null)).toBeNull();
    expect(gradeColour(undefined)).toBeNull();
    expect(gradeColour(Number.NaN)).toBeNull();
  });
  it('the reference screen: Mathematics 89 green, English 68 orange, Chemistry 48 red, term 82 green', () => {
    expect([89, 68, 48, 82].map((p) => gradeColour(p)!.band)).toEqual(['good', 'watch', 'support', 'good']);
  });
});

describe('grade colour › school cut-offs', () => {
  const school = cutoffsFromRow({ grade_good_from: '80.00', grade_watch_from: '60.00', attendance_good_from: 90, attendance_watch_from: 85 });
  it('a school\'s own cut-offs move the bands', () => {
    expect(gradeColour(79.9, 'grade', school)!.band).toBe('watch');
    expect(gradeColour(80, 'grade', school)!.band).toBe('good');
    expect(gradeColour(59.9, 'grade', school)!.band).toBe('support');
  });
  it('attendance has its own cut-offs', () => {
    expect(gradeColour(88, 'attendance', school)!.band).toBe('watch');
    expect(gradeColour(88, 'grade', school)!.band).toBe('good');
    expect(gradeColour(84.9, 'attendance', school)!.band).toBe('support');
    expect(gradeColour(90, 'attendance', school)!.band).toBe('good');
  });
  it('no row means the defaults', () => {
    expect(cutoffsFromRow(null)).toEqual(DEFAULT_CUTOFFS);
    expect(DEFAULT_CUTOFFS).toEqual({ grade: { good: 75, watch: 55 }, attendance: { good: 75, watch: 55 } });
  });
  it('checks cut-offs like the server: Good above Watch, 0 to 100', () => {
    expect(cutoffError('75', '55', 'marks')).toBeNull();
    expect(cutoffError('55', '75', 'marks')).toMatch(/higher than Watch/);
    expect(cutoffError('60', '60', 'attendance')).toMatch(/higher than Watch/);
    expect(cutoffError('101', '55', 'marks')).toMatch(/0 to 100/);
    expect(cutoffError('75', '-1', 'marks')).toMatch(/0 to 100/);
    expect(cutoffError('', '55', 'marks')).toMatch(/Give both/);
  });
  it('the legend reads as the owner wrote it', () => {
    expect(legend().map((l) => l.text)).toEqual(['Good · 75%+', 'Watch · 55–74%', 'Support · under 55%']);
  });
});

describe('grade colour › registration', () => {
  it('Present and On time green, Late orange, Absent red, each with its word', () => {
    expect(registrationColour('present')).toMatchObject({ band: 'good', word: 'Present' });
    expect(registrationColour('on_time')).toMatchObject({ band: 'good', word: 'On time' });
    expect(registrationColour('late')).toMatchObject({ band: 'watch', word: 'Late', colour: 'var(--color-grade-watch)' });
    expect(registrationColour('absent')).toMatchObject({ band: 'support', word: 'Absent' });
  });
});

describe('grade colour › the owner\'s exact hex, Day and Night', () => {
  it('Day: #168A5F, #E07A16, #D6362B', () => {
    expect(token('--color-grade-good')).toBe('#168a5f');
    expect(token('--color-grade-watch')).toBe('#e07a16');
    expect(token('--color-grade-support')).toBe('#d6362b');
  });
  it('Night: #30D158, #FF9F0A, #FF453A', () => {
    expect(token('--color-grade-good', darkCss)).toBe('#30d158');
    expect(token('--color-grade-watch', darkCss)).toBe('#ff9f0a');
    expect(token('--color-grade-support', darkCss)).toBe('#ff453a');
  });
  // Immersive Checkpoint 1 (owner prompt, 30 December 2026; decision 341) replaced the 26 December canvas,
  // ink and surfaces with the owner's warm tinted neutrals, set once in the token layer (--canvas, --ink ...);
  // the Tailwind names point at them.
  it('the locked tokens: warm ivory canvas, ink, emerald, champagne, secondary; Night obsidian canvas, surface, ink, emerald', () => {
    expect(token('--canvas')).toBe('#f7f3ea');
    expect(token('--canvas-2')).toBe('#f1e8d6');
    expect(token('--ink')).toBe('#1b1916');
    expect(token('--ink-2')).toBe('#5c5549');
    expect(token('--ink-3')).toBe('#8a8172');
    expect(token('--emerald')).toBe('#0f5c43');
    expect(token('--emerald-deep')).toBe('#0e3b2c');
    expect(token('--champagne')).toBe('#c8a45d');
    expect(css).toContain('--surface: rgba(255, 253, 248, 0.78);');
    expect(css).toMatch(/--surface-blur: saturate\(180%\) blur\(24px\);/);
    expect(css).toContain('--rim: rgba(255, 255, 255, 0.88);');
    expect(css).toContain('--line: rgba(94, 78, 56, 0.11);');
    for (const [tw, own] of [['page', 'canvas'], ['ink', 'ink'], ['ink-600', 'ink-2'], ['ink-500', 'ink-3'], ['line', 'line'], ['accent', 'emerald'], ['gold-accent', 'champagne']]) {
      expect(css, `--color-${tw} follows --${own}`).toMatch(new RegExp(`--color-${tw}: var\\(--${own}\\);`));
    }
    expect(token('--color-sage')).toBe('#e7f0ec');
    expect(token('--color-gold-soft')).toBe('#d9b25a');
    expect([token('--color-sun-1'), token('--color-sun-2')]).toEqual(['#f6dfb0', '#fbf4e4']);
    expect(css).toContain('--color-sun-3: var(--canvas);');
    expect(token('--canvas', darkCss)).toBe('#0e1210');
    expect(darkCss).toContain('--surface: rgba(24, 30, 27, 0.78);');
    expect(darkCss).toContain('--rim: rgba(255, 248, 232, 0.10);');
    expect(token('--ink', darkCss)).toBe('#f6f3ec');
    expect(darkCss).toContain('--ink-2: rgba(240, 235, 224, 0.68);');
    expect(darkCss).toContain('--ink-3: rgba(240, 235, 224, 0.42);');
    expect(token('--color-white', darkCss)).toBe('#181e1b');
    expect(token('--color-accent', darkCss)).toBe('#34d399');
  });
  it('the owner\'s card shadow and Liquid Glass recipe, exactly', () => {
    expect(css).toContain('--ck2-card-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 22px 46px rgba(90, 66, 20, 0.14), 0 4px 10px rgba(70, 56, 24, 0.06);');
    expect(css).toContain('--ck2-glass-bg: linear-gradient(180deg, rgba(255, 255, 255, 0.62), rgba(255, 252, 244, 0.40));');
    expect(css).toContain(['back', 'drop-filter: ', 'bl', 'ur(26px) saturate(1.7);'].join('')); // split so the design spec's source scan only finds the real rule
    expect(css).toContain('--ck2-glass-edge: rgba(255, 255, 255, 0.75);');
    expect(css).toContain('--ck2-glass-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.95), inset 0 -1px 0 rgba(255, 255, 255, 0.45), inset 0 0 18px rgba(255, 255, 255, 0.35), 0 18px 40px rgba(60, 44, 14, 0.18), 0 3px 8px rgba(60, 44, 14, 0.08);');
    expect(css).toMatch(/--radius-card: 2[4-6]px/);
    expect(css).toMatch(/--radius-sheet: 3[2-4]px/);
  });
});

describe('fonts › only the Apple system stack', () => {
  const APPLE = new Set(['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', '"SF Pro Text"', 'sans-serif']);
  it('every font stack in the app is the Apple stack, display led by SF Pro Display, text by SF Pro Text', () => {
    expect(css).toContain('--font-display: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", sans-serif;');
    expect(css).toContain('--font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", sans-serif;');
    const bad: string[] = [];
    for (const f of files(SRC)) {
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(/(?:--font-(?!weight)[\w-]+|font-family|fontFamily)\s*:\s*([^;}\n]+)/g)) {
        const value = m[1]!.trim().replace(/['"]?\s*$/, '');
        if (/^var\(--font-(sans|display|mono)\)$/.test(value) || /^inherit$/.test(value)) continue;
        for (const fam of value.split(',').map((x) => x.trim().replace(/'/g, '"'))) if (!APPLE.has(fam)) bad.push(`${path.relative(SRC, f)}: ${fam}`);
      }
    }
    expect(bad).toEqual([]);
  });
  it('no serif or other named font anywhere in the source', () => {
    const bad: string[] = [];
    for (const f of files(SRC)) {
      readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
        if (/\b(Fraunces|Newsreader|Georgia|Inter|Roboto|Segoe UI|Helvetica Neue|Arial|Times New Roman|system-ui|ui-serif|ui-monospace|ui-rounded|serif)\b/.test(line.replace(/sans-serif/g, ''))
          && !/BaseFont \/Helvetica/.test(line)) bad.push(`${path.relative(SRC, f)}:${i + 1}`);
      });
    }
    expect(bad).toEqual([]);
  });
  // Design pass (30 December 2026, decision 339): the 27 December addendum's four roles. The Hero is
  // bold with tight tracking (-1.5 px to -2.2 px); a screen header is a Title (semibold, -0.4 px).
  it('the Hero is bold with tight tracking; a screen header is a semibold Title', () => {
    expect(css).toContain('--ck2-headline-tracking: clamp(-2.6px, -0.042em, -1.2px);');
    expect(css).toContain('--type-hero-track: -2px;');
    expect(css).toContain('--type-title-track: -0.4px;');
    expect(css).toMatch(/\.sh-hero-num \{[^}]*font-weight: 700;[^}]*letter-spacing: var\(--type-hero-track\)/);
    expect(css).toMatch(/\.sh-large-title \{[^}]*font-size: var\(--type-title\);[^}]*font-weight: 600;[^}]*letter-spacing: var\(--type-title-track\)/);
  });
});

describe('rings and bars › one solid colour, no gradient', () => {
  it('no ring, arc or bar is drawn with a gradient', () => {
    const bad: string[] = [];
    for (const f of files(SRC)) {
      const text = readFileSync(f, 'utf8');
      if (/<(linearGradient|radialGradient)/.test(text)) bad.push(`${path.relative(SRC, f)}: SVG gradient`);
      text.split('\n').forEach((line, i) => {
        if (/gradient\(/.test(line) && /(ring|bar|arc|meter|progress|grade|track|fill)/i.test(line) && !/sh-chips|shimmer|sh-auth|sh-sunlight|--ck2-glass-bg|--color-sun/.test(line)) bad.push(`${path.relative(SRC, f)}:${i + 1}`);
      });
    }
    expect(bad).toEqual([]);
  });
  it('no screen picks its own ring or bar colour any more', () => {
    const bad: string[] = [];
    for (const f of files(path.join(SRC, 'screens'))) {
      readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
        if (/<(Ring|HeroBar)\b[^>]*\btone=/.test(line) || /sh-ring-(red|orange|green)|sh-hero-fill-(red|green)/.test(line)) bad.push(`${path.relative(SRC, f)}:${i + 1}`);
      });
    }
    expect(bad).toEqual([]);
    expect(css).not.toMatch(/\.sh-ring-(red|orange|green)/);
  });
});

// 29 December 2026: the Day red "Support" word showed in black because a token name was built from
// pieces, so Tailwind never saw it and left it out of the built CSS (e2e/grade-ink.spec.ts checks the
// built colours themselves).
describe('grade colour › every band\'s token is written out in full', () => {
  it('the fill and ink for Good, Watch and Support are literal names', () => {
    expect(BAND_FILL).toEqual({ good: 'var(--color-grade-good)', watch: 'var(--color-grade-watch)', support: 'var(--color-grade-support)' });
    expect(BAND_INK).toEqual({ good: 'var(--color-grade-good-ink)', watch: 'var(--color-grade-watch-ink)', support: 'var(--color-grade-support-ink)' });
    for (const band of ['good', 'watch', 'support'] as const) expect(gradeColour(band === 'good' ? 90 : band === 'watch' ? 60 : 30)!.ink).toBe(BAND_INK[band]);
  });
  it('no colour token name is built from pieces anywhere in the app', () => {
    const built: string[] = [];
    for (const f of files(SRC)) {
      readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
        if (/--color-[a-z0-9-]*\$\{/.test(line)) built.push(`${path.relative(SRC, f)}:${i + 1}`);
      });
    }
    expect(built).toEqual([]);
  });
  it('the six grade tokens are kept with @theme static, Day ink included', () => {
    const block = css.slice(css.indexOf('@theme static {'));
    const body = block.slice(0, block.indexOf('}'));
    for (const name of ['good', 'watch', 'support', 'good-ink', 'watch-ink', 'support-ink']) expect(body).toMatch(new RegExp(`--color-grade-${name}:\\s*#`));
    expect(token('--color-grade-support-ink', body)).toBe('#c42f25');
  });
});
