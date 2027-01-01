// Stage 4 (Customise): the nickname filter, checking a saved look, the 6 built-in characters and the ics file.
import { describe, expect, it } from 'vitest';
import { cleanLook, DEFAULT_LOOK, initialsOf, NICKNAME_MAX, nicknameProblem, PRESETS, STYLES } from './look';
import { buildIcs } from '../ics';
import { readDocument, SAMPLE_NOTICE } from '../reading';

describe('helm customise › nickname', () => {
  it('up to 16 characters, letters, numbers and spaces, and never a bad word (even spelt with numbers)', () => {
    expect(NICKNAME_MAX).toBe(16);
    expect(nicknameProblem('Skipper')).toBeNull();
    expect(nicknameProblem('Miss Brown 2')).toBeNull();
    expect(nicknameProblem('')).toBeNull();
    expect(nicknameProblem('A'.repeat(17))).toBe('long');
    expect(nicknameProblem('Helm<script>')).toBe('chars');
    expect(nicknameProblem('sh1t head')).toBe('word');
    expect(nicknameProblem('B0mbo Bumbo')).toBe('word');
    expect(nicknameProblem('raasclaat')).toBe('word');
    expect(nicknameProblem('F.U.C.K')).toBe('word');
  });
  it('a saved look with a bad nickname or an unknown choice falls back to the default', () => {
    expect(cleanLook({ nickname: 'shit', colour: 'neon', style: 'photo', rate: 9 })).toEqual({ ...DEFAULT_LOOK, rate: 1.5 });
    expect(cleanLook(null)).toEqual(DEFAULT_LOOK);
  });
  it('seven styles (the living Helm first) and six built-in characters; no photo style', () => {
    expect(STYLES[0]).toBe('helm');
    expect(STYLES).toHaveLength(7);
    expect(STYLES).not.toContain('photo' as never);
    expect(PRESETS).toHaveLength(6);
    expect(initialsOf('Demo High School')).toBe('DS');
    expect(initialsOf('Skipper')).toBe('SK');
  });
});

describe('helm › calendar file (.ics)', () => {
  it('an all-day date and a timed event in UTC, escaped, with CRLF line ends', () => {
    const ics = buildIcs([{ title: 'Science Fair; bring board', start: '2027-01-29', allDay: true },
      { title: 'PTA meeting', start: '2027-01-07T17:00:00-05:00', end: '2027-01-07T18:00:00-05:00' }], new Date('2027-01-01T13:02:00Z'), 't');
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics).toContain('DTSTART;VALUE=DATE:20270129\r\nDTEND;VALUE=DATE:20270130');
    expect(ics).toContain('DTSTART:20270107T220000Z\r\nDTEND:20270107T230000Z');
    expect(ics).toContain('SUMMARY:Science Fair\\; bring board');
    expect(ics.trim().endsWith('END:VCALENDAR')).toBe(true);
  });
});

describe('helm › reading a notice (never stored)', () => {
  const file = (name: string, type: string, text = 'x') => new File([text], name, { type });
  it('a text file is read on the phone; a photo or PDF needs the AI service; students cannot add photos', async () => {
    const ok = await readDocument(file('notice.txt', 'text/plain', 'Trip on Friday 8 January 2027\n- lunch'), 'parent');
    expect(ok).toMatchObject({ ok: true, doc: { name: 'notice.txt' } });
    expect(await readDocument(file('n.jpg', 'image/jpeg'), 'parent')).toEqual({ ok: false, reason: 'needs_service' });
    expect(await readDocument(file('n.pdf', 'application/pdf'), 'teacher')).toEqual({ ok: false, reason: 'needs_service' });
    expect(await readDocument(file('me.jpg', 'image/jpeg'), 'student')).toEqual({ ok: false, reason: 'photo_student' });
    expect(await readDocument(file('e.txt', 'text/plain', ' '), 'parent')).toEqual({ ok: false, reason: 'empty' });
  });
  it('the sample is clearly labelled DEMO and not a real notice', () => {
    expect(SAMPLE_NOTICE.sample).toBe(true);
    expect(SAMPLE_NOTICE.name).toMatch(/DEMO/);
    expect(SAMPLE_NOTICE.text).toMatch(/^Sample notice \(DEMO\)\. Not a real notice\./);
  });
});
