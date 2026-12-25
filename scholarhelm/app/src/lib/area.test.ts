import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { areaOf } from './area';

describe('areaOf (V16 colour layer)', () => {
  it('gives each part of the app one area', () => {
    expect(areaOf('/marks')).toBe('marks');
    expect(areaOf('/classes/abc/def')).toBe('marks');
    expect(areaOf('/attendance')).toBe('attendance');
    expect(areaOf('/register/11B')).toBe('attendance');
    expect(areaOf('/ministry/attendance')).toBe('attendance');
    expect(areaOf('/homework')).toBe('learning');
    expect(areaOf('/timetable?day=2')).toBe('learning');
    expect(areaOf('/messages/123')).toBe('messages');
    expect(areaOf('/notices')).toBe('messages');
    expect(areaOf('/calendar')).toBe('calendar');
    expect(areaOf('/slips#sign')).toBe('calendar');
  });

  it('leaves Today, settings, people, fees and the bus neutral', () => {
    for (const p of ['/today', '/settings', '/people', '/fees', '/bus', '/more', '/ministry/schools', '', undefined, null]) {
      expect(areaOf(p)).toBeUndefined();
    }
  });

  it('every area has a Day and a Night token, deeper shade and whisper tint', () => {
    const css = readFileSync(path.resolve(__dirname, '../styles.css'), 'utf8');
    for (const a of ['marks', 'attendance', 'learning', 'messages', 'calendar']) {
      const ink = css.match(new RegExp(`--color-area-${a}: #`, 'g')) ?? [];
      const tint = css.match(new RegExp(`--color-area-${a}-50: #`, 'g')) ?? [];
      expect(ink.length, `${a} deeper shade, Day and Night`).toBe(2);
      expect(tint.length, `${a} whisper tint, Day and Night`).toBe(2);
      expect(css).toContain(`[data-area="${a}"] { --area-ink: var(--color-area-${a}); --area-tint: var(--color-area-${a}-50); }`);
    }
  });

  it('V17: every area has a visible chip tint, a solid fill and a card wash, Day and Night', () => {
    const css = readFileSync(path.resolve(__dirname, '../styles.css'), 'utf8');
    for (const a of ['marks', 'attendance', 'learning', 'messages', 'calendar']) {
      for (const k of ['100', 'solid', 'wash']) {
        const found = css.match(new RegExp(`--color-area-${a}-${k}: #`, 'g')) ?? [];
        expect(found.length, `${a} ${k}, Day and Night`).toBe(2);
      }
      expect(css).toContain(`[data-area="${a}"] { --area-chip: var(--color-area-${a}-100); --area-solid: var(--color-area-${a}-solid); --area-wash: var(--color-area-${a}-wash); }`);
    }
    for (const tok of ['--color-solid-neutral', '--color-on-solid', '--color-wash-header', '--color-accent-pill']) {
      expect((css.match(new RegExp(`${tok}: `, 'g')) ?? []).length, `${tok}: Day, high contrast and Night`).toBe(3);
    }
  });

  // Stage 2 (master prompt, 25 December 2026): one flat, slightly warm neutral page, Day #f5f5f3 and Night #0f1412.
  it('the canvas is never pure black or pure white', () => {
    const css = readFileSync(path.resolve(__dirname, '../styles.css'), 'utf8');
    const pages = [...css.matchAll(/--color-page: (#[0-9a-f]{6});/g)].map((m) => m[1]);
    // Day and Night; high contrast is the one place a pure white page is allowed.
    const [day, , night] = pages;
    expect(day).toBe('#f5f5f3');
    expect(night).toBe('#0f1412');
  });
});
