// Slugs and sign-in links match the database CHECKs (PHASE-1-BRIEF.md §9.1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { slugify, newSigninLink, SLUG, SIGNIN_LINK } from '../../server/services/slug.js';
import { PARAMS } from '../../server/http/router.js';
import { CROCKFORD } from '../../server/ports/ids.js';

const schema = readFileSync(new URL('../../server/db/migrations/0001_phase1.sql', import.meta.url), 'utf8');
const dbSlug = new RegExp(/slug\s+text NOT NULL CHECK \(slug ~ '([^']+)'/.exec(schema)[1]);
const dbLink = new RegExp(/signin_link\s+text[^\n]*CHECK \(signin_link ~ '([^']+)'/.exec(schema)[1]);

test('slug.signin_link_format', () => {
  const names = ['Ocean Grill', 'Bay Bakery & Café', "Mum's Kitchen!!", '  --Spaces--  ', 'Ünïcödé Ltd.', '漢字', '',
    'A'.repeat(100), 'The Very Long Business Name That Goes On And On Limited', '<img src=x onerror=alert(1)>', 'a--b'];
  for (const name of names) {
    const slug = slugify(name);
    assert.match(slug, SLUG, name);
    assert.match(slug, dbSlug, `database slug CHECK: ${name}`);
    assert.ok(slug.length <= 40);
    const link = newSigninLink(slug);
    assert.match(link, SIGNIN_LINK);
    assert.match(link, dbLink, `database link CHECK: ${link}`);
    assert.match(link, new RegExp(`^${PARAMS.link}$`), 'the router accepts it');
    assert.equal(link.slice(0, -11), slug);
  }
  assert.equal(slugify('Ocean Grill'), 'ocean-grill');
  assert.equal(slugify('Bay Bakery & Café'), 'bay-bakery-and-cafe');
  assert.equal(slugify('漢字'), 'business');
  // The random part: 10 Crockford base32 characters (no i, l, o, u), different every time.
  assert.equal(CROCKFORD.length, 32);
  assert.doesNotMatch(CROCKFORD, /[ilou]/);
  const links = new Set(Array.from({ length: 2000 }, () => newSigninLink('ocean-grill').slice(-10)));
  assert.equal(links.size, 2000);
  const seen = new Set([...links].join(''));
  assert.equal(seen.size, 32, 'every character of the alphabet appears');
  assert.throws(() => newSigninLink('Bad Slug'));
});

// Findings N2 and N6: a name needs a letter or a number (zero-width characters alone are refused; joiners inside a
// real name stay allowed), and Arabic initials pass over the article "ال".
test('names.letters_and_initials', async () => {
  const { validate, s, hasLetters } = await import('../../shared/validate.js');
  const { initialsOf } = await import('../../shared/initials.js');
  for (const bad of ['​​​', '‍', '﻿‌', '...', '- -']) {
    assert.equal(hasLetters(bad), false, JSON.stringify(bad));
    assert.deepEqual(validate(s.obj({ n: s.name() }), { n: bad }).fields, { n: 'no_letters' }, JSON.stringify(bad));
  }
  for (const good of ['Ocean Grill', 'می‌خانه', 'مطعم البحر', '7-Eleven', '漢字', 'A']) {
    assert.ok(hasLetters(good), good);
    assert.equal(validate(s.obj({ n: s.name() }), { n: good }).ok, true, good);
  }
  assert.deepEqual(validate(s.obj({ n: s.name() }), { n: 'x'.repeat(81) }).fields, { n: 'too_long' });
  assert.equal(initialsOf('Ocean Grill'), 'OG');
  assert.equal(initialsOf('Bakery'), 'BA');
  assert.equal(initialsOf('مطعم البحر الأزرق'), 'مب');
  assert.equal(initialsOf('البحر'), 'بح');
  assert.equal(initialsOf('ال'), 'ال', 'a word that is only the article stays');
  assert.equal(initialsOf(''), '?');
  // The browser shows the same initials as the server.
  const { initialsOf: serverInitials } = await import('../../server/services/brand.js');
  assert.equal(serverInitials('مطعم البحر'), 'مب');
});
