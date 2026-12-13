// wording.* (PHASE-1-BRIEF.md §9.1; SPEC.md part A "Wording"; UI.md §19): everything a person reads — the screen
// words (shared/plain-words.js and the other shared modules), the views and the rest of the page code, the HTML,
// the email templates, the messages the server sends and the guide — is scanned.
//   wording.no_free_word                               never the word for "no charge", in any form or language
//   wording.product_name_only_signup_and_email_footer  the product name only on the sign-up page's small print and
//                                                      in email footers
//   wording.quickbooks_only_names_qbo                  "QuickBooks" only as Intuit's real "QuickBooks Online"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEMPLATES, composeEmail } from '../../server/mail/templates.js';
import { loadStatic } from '../../server/http/static.js';
import { MESSAGES } from '../../server/http/errors.js';
import { WORDS, PASSWORD_HINT, PASSWORD_PROBLEMS } from '../../shared/plain-words.js';
import { loadGuide } from '../../server/services/help.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const rel = (p) => relative(ROOT, p);

function walk(dir, exts) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p, exts));
    else if (exts.some((e) => name.endsWith(e))) out.push(p);
  }
  return out;
}

// Files read whole: what they hold is shown to people (comments included, so a word cannot hide in one and be
// copied out later). Object.freeze is the only exception, and it is code.
const WHOLE = [
  ...walk(join(ROOT, 'public'), ['.js', '.html', '.css', '.json', '.webmanifest']),
  ...walk(join(ROOT, 'shared'), ['.js']),
  ...walk(join(ROOT, 'server', 'mail'), ['.js']),
  join(ROOT, 'help', 'guide.md'),
];
// Server code whose string literals can reach a person (messages in errors, auth, services, the page shell). Only
// the literals are read: identifiers such as FREE_TRIES are code. server/auth/common-passwords.txt is data (a list of
// passwords to refuse) and is never shown, so it is not scanned.
const LITERALS = [
  ...walk(join(ROOT, 'server', 'auth'), ['.js']),
  ...walk(join(ROOT, 'server', 'services'), ['.js']),
  join(ROOT, 'server', 'http', 'errors.js'),
  join(ROOT, 'server', 'http', 'static.js'),
  join(ROOT, 'server', 'http', 'handlers.js'),
  join(ROOT, 'server', 'events', 'sse.js'),
];

// The string literals of a JavaScript file ('…', "…", `…`), skipping comments and regular expressions.
export function literals(src) {
  const out = [];
  let i = 0;
  let prev = '';   // the last significant character, to tell a regular expression from a division
  while (i < src.length) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2) + 2; if (i < 2) break; continue; }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      let s = '';
      while (j < src.length && src[j] !== c) {
        if (src[j] === '\\') { s += src[j + 1]; j += 2; continue; }
        s += src[j++];
      }
      out.push(s);
      i = j + 1;
      prev = 'a';
      continue;
    }
    if (c === '/' && (prev === '' || '(,=:[!&|?{};+-*%<>~^'.includes(prev))) {
      let j = i + 1;
      let inClass = false;
      while (j < src.length && (src[j] !== '/' || inClass)) {
        if (src[j] === '\\') j++;
        else if (src[j] === '[') inClass = true;
        else if (src[j] === ']') inClass = false;
        else if (src[j] === '\n') break;
        j++;
      }
      i = j + 1;
      prev = 'a';
      continue;
    }
    if (!/\s/.test(c)) prev = c;
    i++;
  }
  return out;
}

// Every text a person can read, as [where, text].
function texts() {
  const all = [];
  for (const f of WHOLE) all.push([rel(f), readFileSync(f, 'utf8').replace(/\bObject\.freeze\b|\.freeze\(/g, '')]);
  for (const f of LITERALS) for (const s of literals(readFileSync(f, 'utf8'))) all.push([rel(f), s]);
  // The words as the code builds them (functions called with sample values).
  const flat = (o, where) => {
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'string') all.push([`${where}.${k}`, v]);
      else if (typeof v === 'function') all.push([`${where}.${k}()`, String(v('Ocean Grill', 'Ann Lee'))]);
      else if (v && typeof v === 'object') flat(v, `${where}.${k}`);
    }
  };
  flat(WORDS, 'WORDS');
  flat(PASSWORD_PROBLEMS, 'PASSWORD_PROBLEMS');
  all.push(['PASSWORD_HINT', PASSWORD_HINT]);
  flat(MESSAGES, 'MESSAGES');
  for (const m of emails('Sample CRM')) all.push([`email ${m.kind}`, `${m.from}\n${m.subject}\n${m.text}\n${m.html}`]);
  for (const s of loadGuide().sections) all.push([`guide #${s.id}`, JSON.stringify(s)]);
  return all;
}

const SAMPLE_PARAMS = {
  code: '482913', token: 'tok_sample_only_not_real_0123456789abcdef', at: '2026-12-01T15:30:00Z', device: 'Chrome on a Mac',
  newEmailMasked: 'n•••@harbour.test', personName: 'Sam Brown', purpose: 'settings',
};
function emails(appName, brandName = 'Ocean Grill') {
  return Object.keys(TEMPLATES).map((k) => ({
    key: k,
    ...composeEmail(k, {
      brand: { name: brandName, accentColor: '#0e7490' }, person: { fullName: 'Ann Lee' }, params: SAMPLE_PARAMS, timeZone: 'America/Jamaica',
    }, { appName, origin: 'https://crm.example.test', mailFromDomain: 'mail.example.test' }),
  }));
}

test('wording.no_free_word', () => {
  const all = texts();
  assert.ok(all.length > 400, `${all.length} texts scanned`);
  assert.ok(all.some(([w]) => w === 'help/guide.md') && all.some(([w]) => w.startsWith('public/js/views/')) && all.some(([w]) => w.startsWith('email ')));
  // English in every form (free, frees, freed, freely, freedom, free-of-charge, "FREE"), and the same in the languages
  // the business's customers may use.
  const banned = /\bfree(?:s|d|ly|dom|bie|bies|r|st)?\b|\bfree[-_]|gratis|gratuit|gratuita|gratuito|grátis|kostenlos|umsonst|gratuitement/i;
  const hits = all.filter(([, s]) => banned.test(s)).map(([w, s]) => `${w}: ${s.match(banned)[0]}`);
  assert.deepEqual(hits, []);
  // The test itself catches the word.
  assert.ok(banned.test('Start for FREE') && banned.test('free-trial') && banned.test('Gratis') && !banned.test('Object freezer'));
});

test('wording.product_name_only_signup_and_email_footer', () => {
  // The default product name is written nowhere a person reads (the setting lives in server/config.js only).
  const hits = texts().filter(([w, s]) => /conroy/i.test(s) && !w.startsWith('email ')).map(([w]) => w);
  assert.deepEqual(hits, []);

  // Only the sign-up screens read it, from the meta tag that only the sign-up page's shell carries.
  const readers = walk(join(ROOT, 'public', 'js'), ['.js']).filter((f) => /crm-product|appName|productName/.test(readFileSync(f, 'utf8'))).map(rel).sort();
  assert.deepEqual(readers, ['public/js/views/signup-brand.js', 'public/js/views/signup.js']);
  const statics = loadStatic();
  const name = 'Zephyrine Ledger';
  assert.ok(!statics.shell('n0nce').includes(name));
  assert.ok(statics.shell('n0nce', { productName: name }).includes(`<meta name="crm-product" content="${name}">`));
  for (const f of ['index.html', '404.html']) assert.ok(!/Zephyrine|conroy/i.test(readFileSync(join(ROOT, 'public', f), 'utf8')), f);

  // Every email: the product name once in the text and once in the HTML, both in the footer (the last thing), never in
  // the sender, the subject or the body.
  for (const m of emails(name)) {
    assert.ok(!m.from.includes(name) && !m.subject.includes(name), `${m.key}: sender and subject`);
    const lines = m.text.trimEnd().split('\n');
    assert.equal(m.text.split(name).length - 1, 1, `${m.key}: once in the text`);
    assert.ok(lines.at(-1).includes(name), `${m.key}: the text's last line is the footer`);
    assert.equal(m.html.split(name).length - 1, 1, `${m.key}: once in the HTML`);
    const at = m.html.indexOf(name);
    const footer = m.html.lastIndexOf('<p', at);
    assert.ok(/font-size:12px/.test(m.html.slice(footer, at)), `${m.key}: in the small footer paragraph`);
    assert.equal(m.html.indexOf('<p', at), -1, `${m.key}: nothing after the footer`);
    assert.ok(m.text.includes('Ocean Grill') && m.subject.length > 0, `${m.key}: the business's own name`);
  }
});

test('wording.quickbooks_only_names_qbo', () => {
  const all = texts();
  // "QuickBooks" only as "QuickBooks Online" (phase 1 has no QuickBooks screens, where the short form may appear).
  const bad = [];
  for (const [w, s] of all) {
    for (const m of s.matchAll(/quick\s*books/gi)) {
      if (m[0] !== 'QuickBooks' || !s.slice(m.index + m[0].length).startsWith(' Online')) bad.push(`${w}: …${s.slice(Math.max(0, m.index - 20), m.index + 30)}…`);
    }
    if (/\bQBO\b|\bIntuit\b(?! QuickBooks Online)/.test(s) && !w.startsWith('email ')) bad.push(`${w}: an abbreviation or the company alone`);
  }
  assert.deepEqual(bad, []);
  // The rule itself.
  const rule = (s) => [...s.matchAll(/quick\s*books/gi)].every((m) => m[0] === 'QuickBooks' && s.slice(m.index + 10).startsWith(' Online'));
  assert.ok(rule('Sent to QuickBooks Online') && !rule('Open QuickBooks') && !rule('quickbooks online'));
});

// Finding N5: "Open another account" sends the same business to its owner, not to a second copy of the business.
test('wording.open_another_account', () => {
  const text = WORDS.account.anotherText;
  assert.equal(text, 'For another business you own or work for. To work in the same business, ask its owner to add you.');
  assert.doesNotMatch(text, /same business with another email/);
  // The guide says the same as the screen: another account is a separate business, never a way into the same one
  // (release check: the guide still offered "the same business under a different email").
  const section = loadGuide().sections.find((s) => s.id === 'opening-another-account');
  assert.ok(section, 'the guide has "Opening another account"');
  const words = JSON.stringify(section.blocks);
  assert.doesNotMatch(words, /same business (under|with) (a|another) (different )?email/i);
  assert.match(words, /To work in the same business as someone else, ask its owner to add you\./);
});
