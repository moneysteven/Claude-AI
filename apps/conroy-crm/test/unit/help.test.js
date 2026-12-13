// The written guide (PHASE-1-BRIEF.md §1.7, §8 step 8; UI.md §16): help/guide.md has the phase-1 sections, reads as
// plain blocks (never HTML), every link inside it leads somewhere, every button it names exists on a screen, and the
// search finds things without the assistant.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseGuide, inline, loadGuide, search } from '../../server/services/help.js';
import { WORDS } from '../../shared/plain-words.js';

test('help.guide_has_phase1_sections', () => {
  const { sections } = loadGuide();
  assert.deepEqual(sections.map((s) => [s.id, s.title]), [
    ['getting-started', 'Getting started'],
    ['signing-in', 'Signing in'],
    ['your-sign-in-link', 'Your sign-in link'],
    ['changing-your-name-logo-and-colour', 'Changing your name, logo and colour'],
    ['your-account-and-password', 'Your account and password'],
    ['opening-another-account', 'Opening another account'],
  ]);
  // Every link goes to a section or a small heading, and every id is unique.
  const ids = new Set();
  for (const s of sections) {
    assert.ok(!ids.has(s.id)); ids.add(s.id);
    for (const b of s.blocks) if (b.type === 'h3') { assert.ok(!ids.has(b.id), b.id); ids.add(b.id); }
  }
  const parts = sections.flatMap((s) => s.blocks.flatMap((b) => b.parts || (b.items ? b.items.flat() : [])));
  const links = parts.filter((p) => p.t === 'link');
  assert.ok(links.length >= 1);
  for (const l of links) assert.ok(ids.has(l.to), `a link to #${l.to}`);
  // No HTML or Markdown left over in what the page draws.
  for (const p of parts) assert.ok(!/[<>*]|\]\(/.test(p.v), `plain text: ${p.v}`);
});

test('help.guide_names_real_buttons', () => {
  // Each **bold** name in the guide is a word the screens really show.
  const shown = new Set();
  const collect = (o) => {
    for (const v of Object.values(o)) {
      if (typeof v === 'string') shown.add(v.replace(/[.…]+$/, ''));
      else if (typeof v === 'function') shown.add(String(v('X')).replace(/[.…]+$/, ''));
      else if (v && typeof v === 'object') collect(v);
    }
  };
  collect(WORDS);
  const { sections } = loadGuide();
  const bold = sections.flatMap((s) => s.blocks.flatMap((b) => b.parts || (b.items ? b.items.flat() : []))).filter((p) => p.t === 'bold');
  assert.ok(bold.length > 20);
  const unknown = [...new Set(bold.map((p) => p.v.replace(/[.…?]+$/, '')))].filter((v) => ![...shown].some((w) => w === v || w.replace(/\?$/, '') === v));
  assert.deepEqual(unknown, []);
});

test('help.parse_blocks', () => {
  const src = [
    '# Title (dropped)',
    '<!-- a comment -->',
    '## First part {#first}',
    'A paragraph that goes',
    'on to a second line, with **Bold** and a [link](#second).',
    '',
    '1. Step one',
    '   carries on here.',
    '2. Step two',
    '- A point',
    '> A tip',
    '> over two lines.',
    '### Small heading',
    '## Second part',
    'Text.',
  ].join('\n');
  const s = parseGuide(src);
  assert.deepEqual(s.map((x) => x.id), ['first', 'second-part']);
  assert.deepEqual(s[0].blocks.map((b) => b.type), ['p', 'steps', 'list', 'tip', 'h3']);
  assert.deepEqual(s[0].blocks[0].parts, [
    { t: 'text', v: 'A paragraph that goes on to a second line, with ' }, { t: 'bold', v: 'Bold' },
    { t: 'text', v: ' and a ' }, { t: 'link', v: 'link', to: 'second' }, { t: 'text', v: '.' },
  ]);
  assert.deepEqual(s[0].blocks[1].items, [[{ t: 'text', v: 'Step one carries on here.' }], [{ t: 'text', v: 'Step two' }]]);
  assert.deepEqual(s[0].blocks[3].parts, [{ t: 'text', v: 'A tip over two lines.' }]);
  assert.deepEqual(s[0].blocks[4], { type: 'h3', id: 'small-heading', text: 'Small heading' });
  // HTML in the source stays text.
  assert.deepEqual(inline('<img src=x onerror=alert(1)>'), [{ t: 'text', v: '<img src=x onerror=alert(1)>' }]);
});

test('help.plain_search', () => {
  const { units } = loadGuide();
  const top = (q) => search(units, q)[0]?.id;
  assert.equal(top('change my logo'), 'your-logo');
  assert.equal(top('How do I change my LOGO?'), 'your-logo');
  assert.equal(top('forgot password'), 'if-you-forgot-your-password');
  assert.equal(top('color'), 'your-colour', 'everyday spellings find the guide’s words');
  assert.equal(top('login'), 'signing-in');
  assert.equal(top('time zone'), 'country-currency-and-time-zone');
  assert.equal(top('switch account'), 'switching-between-your-accounts');
  assert.equal(top('sign out other devices'), 'signed-in-devices');
  assert.equal(top('new link'), 'making-a-new-link');
  assert.equal(top('pass'), 'if-you-forgot-your-password', 'the start of a word is enough');
  assert.deepEqual(search(units, ''), []);
  assert.deepEqual(search(units, '   '), []);
  assert.deepEqual(search(units, 'zzzz qqqq'), []);
  assert.deepEqual(search(units, 'logo zzzz'), [], 'every word must match');
  const r = search(units, 'logo');
  assert.ok(r.length <= 10 && r.every((x) => x.snippet.length <= 200 && x.title.length <= 120));
  assert.ok(r.every((x) => !/[*<>]/.test(x.snippet)));
  // The guide file is read once; the search does not touch the disk.
  assert.ok(readFileSync(new URL('../../help/guide.md', import.meta.url), 'utf8').includes('## Getting started'));
});
