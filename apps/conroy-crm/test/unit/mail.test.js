// Email safety and the product-name rule (PHASE-1-BRIEF.md §7.11, §9.1): no header injection, every value
// HTML-escaped, the product name only in the footer, links only to the app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanHeader, encodeHeader, fromAddress, escapeHtml, renderEmail } from '../../server/mail/render.js';
import { TEMPLATES, composeEmail, maskEmail } from '../../server/mail/templates.js';
import { checkMessage } from '../../server/ports/mailer/outbox.js';

const SITE = { appName: 'Conroy CRM', origin: 'https://crm.example.test', mailFromDomain: 'mail.example.test' };
const PARAMS = {
  email_code: { code: '482913', purpose: 'verify_email' },
  password_reset: { token: 'A'.repeat(86) },
  signup_attempt: {},
  new_device: { device: 'Chrome on Android', at: '2026-06-15T12:00:00Z' },
  password_changed: { at: '2026-06-15T12:00:00Z' },
  email_change_requested: { newEmailMasked: 'a•••@harbour.test' },
  email_change_link: { token: 'B'.repeat(43) },
  signin_stopped: {},
  owner_signin_stopped: { personName: 'Sam Brown' },
};
const ctxFor = (template, brand = { name: 'Ocean Grill', accentColor: '#0e7490', signinLink: 'ocean-grill-abcdefghjk' }, person = { fullName: 'Ann Lee' }) => ({
  brand, person, params: PARAMS[template], timeZone: 'America/Jamaica',
});

test('mail.header_injection', () => {
  const evil = 'Ocean Grill\r\nBcc: everyone@elsewhere.test\r\n\r\n<html>';
  assert.doesNotMatch(cleanHeader(evil), /[\r\n]/);
  assert.equal(cleanHeader('a\u0000b c\td'), 'a b c d');
  assert.equal([...cleanHeader('x'.repeat(300), 200)].length, 200);
  assert.doesNotMatch(encodeHeader(evil), /[\r\n]/);
  assert.match(encodeHeader('Café Ocean'), /^=\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=$/, 'non-ASCII is encoded (RFC 2047)');
  assert.equal(Buffer.from(encodeHeader('Café Ocean').slice(10, -2), 'base64').toString('utf8'), 'Café Ocean');
  assert.match(encodeHeader('=?UTF-8?B?x?='), /^=\?UTF-8\?B\?/, 'a value that looks encoded is encoded again');
  for (const w of encodeHeader('Ñ'.repeat(80)).split(' ')) assert.ok(w.length <= 75, 'each encoded word stays short');
  const from = fromAddress('Ocean "Grill"\r\nBcc: x@y.test', 'mail.example.test');
  assert.doesNotMatch(from, /[\r\n]/);
  assert.equal(from, '"Ocean Grill Bcc: x@y.test" <no-reply@mail.example.test>');
  // Every template, with a business name and person name built to break headers.
  for (const name of Object.keys(TEMPLATES)) {
    const m = composeEmail(name, ctxFor(name, { name: evil, accentColor: '#0e7490' }, { fullName: 'Ann\r\nX-Evil: 1' }), SITE);
    assert.doesNotMatch(m.subject, /[\r\n]/, name);
    assert.doesNotMatch(m.from, /[\r\n]/, name);
    checkMessage({ ...m, to: 'ann@ocean.test' });
  }
  // The mail port refuses a header with a line break even if one got this far.
  assert.throws(() => checkMessage({ from: 'a@b.test', to: 'c@d.test', subject: 'x\r\nBcc: e@f.test', text: 'x' }), /line break/);
  assert.throws(() => checkMessage({ from: 'a@b.test', to: 'c@d.test\nBcc: e@f.test', subject: 'x', text: 'x' }), /line break/);
});

test('mail.html_escaped', () => {
  const payloads = ['<img src=x onerror=alert(1)>', '"><script>alert(1)</script>', "' onmouseover='alert(1)", '`${x}`'];
  assert.equal(escapeHtml('<a href="x">&\'`=</a>'), '&#60;a href&#61;&#34;x&#34;&#62;&#38;&#39;&#96;&#61;&#60;/a&#62;');
  for (const p of payloads) {
    for (const name of Object.keys(TEMPLATES)) {
      const m = composeEmail(name, { ...ctxFor(name, { name: `Grill ${p}`, accentColor: '#0e7490' }, { fullName: `Ann ${p}` }), params: { ...PARAMS[name], personName: p, device: p } }, SITE);
      assert.ok(!m.html.includes(p), `${name}: the payload appears unescaped`);
      assert.doesNotMatch(m.html, /<script|onerror=|onmouseover=/i, name);
      assert.ok(m.text.includes('Grill'), 'the plain-text part has the name as typed');
    }
  }
  // Accent colours that are not a plain hex colour never reach a style attribute.
  const { html } = renderEmail({ brand: { name: 'X', accentColor: 'red;background:url(https://evil.test/x)' }, appName: 'Conroy CRM', origin: SITE.origin, heading: 'Hi', blocks: [] });
  assert.ok(!html.includes('evil.test'));
  assert.ok(html.includes('#334155'), 'the default accent instead');
  // Links go only to the app; anything else is shown as plain words, never as a link.
  const out = renderEmail({ brand: { name: 'X' }, appName: 'Conroy CRM', origin: SITE.origin, heading: 'Hi', blocks: [
    { button: { text: 'Open', url: 'https://evil.test/steal' } },
    { button: { text: 'Js', url: 'javascript:alert(1)' } },
    { button: { text: 'Reset', url: `${SITE.origin}/reset#t=abc` } },
  ] });
  assert.ok(!out.html.includes('evil.test') && !out.text.includes('evil.test'));
  assert.ok(!/javascript:/i.test(out.html));
  assert.ok(out.html.includes('href="https://crm.example.test/reset#t&#61;abc"'));
  // No outside images, no tracking.
  assert.doesNotMatch(out.html, /<img[^>]+src="https?:/i);
});

test('mail.footer_has_app_name', () => {
  for (const name of Object.keys(TEMPLATES)) {
    const m = composeEmail(name, ctxFor(name), SITE);
    assert.ok(m.text.trimEnd().endsWith('Sent by Conroy CRM for Ocean Grill.'), `${name}: text footer`);
    assert.ok(m.html.includes('Sent by Conroy CRM for Ocean Grill.'), `${name}: HTML footer`);
    // The product name appears nowhere else: not in the subject, the sender, or the body above the footer.
    assert.ok(!m.subject.includes('Conroy'), `${name}: subject`);
    assert.ok(!m.from.includes('Conroy'), `${name}: sender`);
    assert.equal(m.text.split('Conroy').length - 1, 1, `${name}: once in the text`);
    assert.equal(m.html.split('Conroy').length - 1, 1, `${name}: once in the HTML`);
    // Each business's own name and colour carry the email.
    assert.ok(m.html.includes('Ocean Grill') && m.html.includes('#0e7490'), name);
    assert.equal(m.from, '"Ocean Grill" <no-reply@mail.example.test>');
    assert.doesNotMatch(`${m.subject} ${m.text}`, /\bfree\b/i, `${name}: plain words`);
  }
  // APP_NAME is whatever the platform is called.
  const other = composeEmail('email_code', ctxFor('email_code'), { ...SITE, appName: 'Harbour Desk' });
  assert.ok(other.text.includes('Sent by Harbour Desk for Ocean Grill.'));
  assert.throws(() => renderEmail({ brand: { name: 'X' }, origin: SITE.origin, heading: 'Hi', blocks: [] }), /product name/);
  assert.equal(maskEmail('ann.lee@ocean.test'), 'a•••@ocean.test');
});

// Finding WEB-09: the subject and the sender's name go on the wire RFC 2047 encoded when they are not plain ASCII
// (PHASE-1-BRIEF.md §7.11); before the fix encodeHeader was never used and composeEmail gave only the raw values.
test('mail.wire_headers_encoded', () => {
  const site = { appName: 'Conroy CRM', origin: 'https://crm.example', mailFromDomain: 'mail.example' };
  const decode = (v) => v.replace(/^"|"$/g, '').split(' ').map((w) => {
    const m = /^=\?UTF-8\?B\?([A-Za-z0-9+/=]+)\?=$/.exec(w);
    return m ? Buffer.from(m[1], 'base64').toString('utf8') : ` ${w} `;
  }).join('').replace(/\s+/g, ' ').trim();
  const fancy = composeEmail('password_reset', { brand: { name: 'Café Ñandú 東京 مطعم' }, person: { fullName: 'Zoë' }, params: { token: 'x' } }, site);
  for (const k of ['from', 'subject']) {
    assert.match(fancy.wire[k], /^[\x20-\x7e]+$/, `${k} is plain ASCII on the wire`);
    assert.match(fancy.wire[k], /=\?UTF-8\?B\?/, k);
  }
  assert.equal(decode(fancy.wire.subject), fancy.subject);
  assert.match(fancy.wire.from, / <no-reply@mail\.example>$/);
  assert.equal(decode(fancy.wire.from.replace(/ <no-reply@mail\.example>$/, '')), 'Café Ñandú 東京 مطعم');
  assert.doesNotThrow(() => checkMessage({ ...fancy, to: 'zoe@ocean.test' }));
  // Plain ASCII stays as it is.
  const plain = composeEmail('password_reset', { brand: { name: 'Ocean Grill' }, person: null, params: { token: 'x' } }, site);
  assert.equal(plain.wire.subject, plain.subject);
  assert.equal(plain.wire.from, '"Ocean Grill" <no-reply@mail.example>');
  assert.throws(() => checkMessage({ ...plain, to: 'a@b.test', wire: { from: plain.wire.from, subject: 'Café' } }), /plain ASCII/);
});
